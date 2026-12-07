import { stat } from 'node:fs/promises';
import { basename, extname } from 'node:path';

import { Injectable } from '@nestjs/common';
import { ConfigService } from '@nestjs/config';

import type { AgentWalletConfig } from '../config/agent-wallet.config';
import {
  IPFS_API_KEY_CHECK_UNAVAILABLE_CODE,
  IPFS_UPLOAD_FIELD_NAME,
  IPFS_UPLOAD_FILE_MAX_BYTES,
  IPFS_UPLOAD_LIMITS_PATH,
  IPFS_UPLOAD_MAX_BYTES,
} from '../constants/ipfs-upload';
import { mimeFromImageExtension } from '../utils/image-mime';
import {
  buildWaivioIpfsGatewayBaseUrl,
  imageContentUrlForCid,
} from '../utils/waivio-api-urls';
import {
  IpfsGatewayAuthService,
  type IpfsGatewayCredentials,
} from './ipfs-gateway-auth.service';

const SUPPORTED_IMAGE_EXTENSIONS = new Set([
  '.jpg',
  '.jpeg',
  '.png',
  '.gif',
  '.webp',
  '.avif',
  '.tif',
  '.tiff',
]);

/** The account's upload budget after this upload (`RateLimit-*` headers; absent when not counted). */
export type IpfsUploadRateLimit = {
  limit: number;
  remaining: number;
  resetSec: number;
};

export type IpfsUploadResult = {
  cid: string;
  contentUrl: string;
  url?: string;
  rateLimit?: IpfsUploadRateLimit;
};

type GatewayErrorBody = { message: string | null; code: string | null };

type UploadKind = 'image' | 'file';

@Injectable()
export class IpfsUploadService {
  constructor(
    private readonly config: ConfigService<AgentWalletConfig, true>,
    private readonly gatewayAuth: IpfsGatewayAuthService,
  ) {}

  async uploadFile(input: {
    filePath?: string;
    content?: string;
    filename?: string;
    account?: string;
  }): Promise<IpfsUploadResult> {
    const hasPath = Boolean(input.filePath?.trim());
    const hasContent = input.content !== undefined;
    if (hasPath === hasContent) {
      throw new Error('Provide exactly one of filePath or content');
    }

    let body: Buffer;
    let filename: string;

    if (hasPath) {
      const resolvedPath = input.filePath!.trim();
      let fileStat;
      try {
        fileStat = await stat(resolvedPath);
      } catch {
        throw new Error(`File not found: ${resolvedPath}`);
      }
      if (!fileStat.isFile()) {
        throw new Error(`Path is not a file: ${resolvedPath}`);
      }
      if (fileStat.size > IPFS_UPLOAD_FILE_MAX_BYTES) {
        throw new Error(
          `File exceeds ${IPFS_UPLOAD_FILE_MAX_BYTES / (1024 * 1024)} MiB limit`,
        );
      }
      body = await import('node:fs/promises').then((fs) =>
        fs.readFile(resolvedPath),
      );
      filename = input.filename?.trim() || basename(resolvedPath);
    } else {
      body = Buffer.from(input.content!, 'utf8');
      if (body.length > IPFS_UPLOAD_FILE_MAX_BYTES) {
        throw new Error(
          `Content exceeds ${IPFS_UPLOAD_FILE_MAX_BYTES / (1024 * 1024)} MiB limit`,
        );
      }
      filename = input.filename?.trim() || 'upload.bin';
    }

    return this.uploadRawFile(body, filename, input.account);
  }

  async uploadImage(filePath: string, account?: string): Promise<IpfsUploadResult> {
    const resolvedPath = filePath.trim();
    if (!resolvedPath) {
      throw new Error('filePath is required');
    }

    let fileStat;
    try {
      fileStat = await stat(resolvedPath);
    } catch {
      throw new Error(`Image file not found: ${resolvedPath}`);
    }

    if (!fileStat.isFile()) {
      throw new Error(`Path is not a file: ${resolvedPath}`);
    }

    if (fileStat.size > IPFS_UPLOAD_MAX_BYTES) {
      throw new Error(
        `Image exceeds ${IPFS_UPLOAD_MAX_BYTES / (1024 * 1024)} MiB limit`,
      );
    }

    const extension = extname(resolvedPath).toLowerCase();
    if (!SUPPORTED_IMAGE_EXTENSIONS.has(extension)) {
      throw new Error(`Unsupported image type: ${extension || '(none)'}`);
    }

    const mime = mimeFromImageExtension(extension);
    if (!mime) {
      throw new Error(`Unsupported image type: ${extension || '(none)'}`);
    }

    const fileBuffer = await import('node:fs/promises').then((fs) =>
      fs.readFile(resolvedPath),
    );

    return this.uploadBuffer(fileBuffer, basename(resolvedPath), mime, account);
  }

  /** The account's upload limits and usage from ipfs-gateway (does not count an upload). */
  async uploadLimits(account?: string): Promise<unknown> {
    const url = `${this.gatewayBaseUrl()}${IPFS_UPLOAD_LIMITS_PATH}`;
    const { response, credentials } = await this.sendWithCredentials(
      account,
      (headers) => fetch(url, { method: 'GET', headers }),
    );
    if (!response.ok) {
      throw await this.gatewayError(response, credentials, 'IPFS upload limits');
    }
    try {
      return await response.json();
    } catch {
      throw new Error('IPFS upload limits returned invalid JSON');
    }
  }

  private gatewayBaseUrl(): string {
    return buildWaivioIpfsGatewayBaseUrl(
      this.config.get('waivioApiOrigin', { infer: true }),
    );
  }

  private async uploadRawFile(
    body: Buffer,
    filename: string,
    account?: string,
  ): Promise<IpfsUploadResult> {
    const safeName = filename.replace(/[^\w.-]/g, '_');
    const uploadUrl = `${this.gatewayBaseUrl()}/upload/file?filename=${encodeURIComponent(safeName)}`;
    const payload = new Uint8Array(body);

    const { response, credentials } = await this.sendWithCredentials(
      account,
      (headers) =>
        fetch(uploadUrl, {
          method: 'POST',
          headers: { ...headers, 'Content-Type': 'application/octet-stream' },
          body: payload,
        }),
    );

    if (!response.ok) {
      throw await this.uploadError(response, credentials, 'file');
    }
    const uploaded = await this.parseUploaded(response);
    return {
      ...uploaded,
      contentUrl: `${this.gatewayBaseUrl()}/files/${uploaded.cid}`,
    };
  }

  private async uploadBuffer(
    fileBuffer: Buffer,
    filename: string,
    mime: string,
    account?: string,
  ): Promise<IpfsUploadResult> {
    const uploadUrl = `${this.gatewayBaseUrl()}/upload/image`;
    const form = new FormData();
    form.append(
      IPFS_UPLOAD_FIELD_NAME,
      new Blob([new Uint8Array(fileBuffer)], { type: mime }),
      filename,
    );

    const { response, credentials } = await this.sendWithCredentials(
      account,
      (headers) => fetch(uploadUrl, { method: 'POST', headers, body: form }),
    );

    if (!response.ok) {
      throw await this.uploadError(response, credentials, 'image');
    }
    const uploaded = await this.parseUploaded(response);
    return {
      ...uploaded,
      contentUrl: imageContentUrlForCid(
        this.config.get('waivioApiOrigin', { infer: true }),
        uploaded.cid,
      ),
    };
  }

  /**
   * Sends with the account's API key or JWT. A rejected JWT is refreshed and the request
   * repeated once; a rejected API key is final.
   */
  private async sendWithCredentials(
    account: string | undefined,
    send: (headers: Record<string, string>) => Promise<Response>,
  ): Promise<{ response: Response; credentials: IpfsGatewayCredentials }> {
    const credentials = await this.gatewayAuth.credentials(account);
    const response = await send(credentials.headers);
    if (response.status !== 401 || credentials.via !== 'jwt') {
      return { response, credentials };
    }
    const refreshed = await this.gatewayAuth.credentials(account, true);
    return { response: await send(refreshed.headers), credentials: refreshed };
  }

  private async uploadError(
    response: Response,
    credentials: IpfsGatewayCredentials,
    kind: UploadKind,
  ): Promise<Error> {
    if (response.status === 413) {
      return new Error(kind === 'image' ? 'Image too large for gateway' : 'File too large for gateway');
    }
    if (response.status === 400 && kind === 'image') {
      const { message } = await this.readErrorBody(response);
      return new Error(message ? `Invalid image upload: ${message}` : 'Invalid image upload');
    }
    return this.gatewayError(
      response,
      credentials,
      kind === 'image' ? 'IPFS upload' : 'IPFS file upload',
    );
  }

  /** Error for a failed gateway call, with what the agent should do next. */
  private async gatewayError(
    response: Response,
    credentials: IpfsGatewayCredentials,
    what: string,
  ): Promise<Error> {
    const { message, code } = await this.readErrorBody(response);
    const who = `@${credentials.account}`;
    if (response.status === 429) {
      const retryAfter = response.headers.get('Retry-After');
      const wait = retryAfter ? `; retry in ${retryAfter}s` : '';
      return new Error(
        `IPFS upload limit reached for ${who} (${code ?? 'RATE_LIMIT_EXCEEDED'})${wait}. See ipfs_upload_limits.`,
      );
    }
    if (response.status === 401 && credentials.via === 'api_key') {
      const webOrigin = this.config.get('webOrigin', { infer: true });
      return new Error(
        `API key for ${who} was rejected (unknown or revoked); create a new one at ${webOrigin}/api-keys and update accounts.json`,
      );
    }
    if (response.status === 503 && code === IPFS_API_KEY_CHECK_UNAVAILABLE_CODE) {
      return new Error(`IPFS gateway cannot check the API key for ${who} right now; retry later`);
    }
    return new Error(
      message
        ? `${what} failed (${response.status}): ${message}`
        : `${what} failed (${response.status})`,
    );
  }

  private async parseUploaded(
    response: Response,
  ): Promise<Omit<IpfsUploadResult, 'contentUrl'>> {
    let parsed: unknown;
    try {
      parsed = await response.json();
    } catch {
      throw new Error('IPFS upload returned invalid JSON');
    }
    const body =
      typeof parsed === 'object' && parsed !== null
        ? (parsed as { cid?: unknown; url?: unknown })
        : {};
    const cid = typeof body.cid === 'string' ? body.cid.trim() : '';
    if (!cid) {
      throw new Error('IPFS upload response missing cid');
    }
    const rateLimit = this.readRateLimit(response);
    return {
      cid,
      ...(typeof body.url === 'string' ? { url: body.url } : {}),
      ...(rateLimit ? { rateLimit } : {}),
    };
  }

  private readRateLimit(response: Response): IpfsUploadRateLimit | undefined {
    const limit = Number(response.headers.get('RateLimit-Limit'));
    const remaining = Number(response.headers.get('RateLimit-Remaining'));
    const resetSec = Number(response.headers.get('RateLimit-Reset'));
    if (
      !response.headers.has('RateLimit-Limit') ||
      ![limit, remaining, resetSec].every(Number.isFinite)
    ) {
      return undefined;
    }
    return { limit, remaining, resetSec };
  }

  private async readErrorBody(response: Response): Promise<GatewayErrorBody> {
    try {
      const text = (await response.text()).trim();
      if (!text) {
        return { message: null, code: null };
      }
      try {
        const json = JSON.parse(text) as { message?: string | string[]; code?: unknown };
        const code = typeof json.code === 'string' ? json.code : null;
        if (typeof json.message === 'string') {
          return { message: json.message, code };
        }
        if (Array.isArray(json.message)) {
          return { message: json.message.join(', '), code };
        }
        return { message: null, code };
      } catch {
        // not JSON
      }
      return { message: text.length > 200 ? `${text.slice(0, 200)}…` : text, code: null };
    } catch {
      return { message: null, code: null };
    }
  }
}
