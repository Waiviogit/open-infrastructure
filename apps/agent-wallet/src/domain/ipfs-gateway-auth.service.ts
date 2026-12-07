import { Injectable } from '@nestjs/common';
import { ConfigService } from '@nestjs/config';

import type { AgentWalletConfig } from '../config/agent-wallet.config';
import { IPFS_API_KEY_HEADER } from '../constants/ipfs-upload';
import { normalizeHiveAccount } from '../utils/hive-account';
import { WaivioAuthSessionService } from './waivio-auth-session.service';

/** How an account authenticates to ipfs-gateway: its API key, else its Waivio JWT session. */
export type IpfsAuthMode = 'api_key' | 'jwt' | 'none';

export type IpfsGatewayCredentials = {
  via: 'api_key' | 'jwt';
  account: string;
  headers: Record<string, string>;
};

/**
 * Picks ipfs-gateway credentials per account: the `apiKey` from the accounts registry
 * (`X-API-Key`) when set, otherwise the Waivio access JWT. The key never leaves this
 * service except as a request header.
 */
@Injectable()
export class IpfsGatewayAuthService {
  constructor(
    private readonly config: ConfigService<AgentWalletConfig, true>,
    private readonly waivioAuth: WaivioAuthSessionService,
  ) {}

  mode(account?: string): IpfsAuthMode {
    const name = this.resolveAccountName(account);
    if (!name) {
      return 'none';
    }
    if (this.apiKeyOf(name)) {
      return 'api_key';
    }
    return this.waivioAuth.getStatus(name).active ? 'jwt' : 'none';
  }

  /** @param refreshJwt force a new access token (after the gateway rejected the cached one) */
  async credentials(
    account?: string,
    refreshJwt = false,
  ): Promise<IpfsGatewayCredentials> {
    const name = this.resolveAccountName(account);
    if (!name) {
      throw new Error('Account is required for IPFS upload');
    }
    const apiKey = this.apiKeyOf(name);
    if (apiKey) {
      return {
        via: 'api_key',
        account: name,
        headers: { [IPFS_API_KEY_HEADER]: apiKey },
      };
    }
    if (!this.waivioAuth.getStatus(name).active) {
      throw new Error(
        `No IPFS credentials for @${name}: add "apiKey" to its accounts.json entry or run waivio_auth_start`,
      );
    }
    const token = await this.waivioAuth.getAccessToken(name, refreshJwt);
    return {
      via: 'jwt',
      account: name,
      headers: { Authorization: `Bearer ${token}` },
    };
  }

  private apiKeyOf(account: string): string | undefined {
    return this.config
      .get('accounts', { infer: true })
      .find((entry) => entry.account === account)?.apiKey;
  }

  private resolveAccountName(account?: string): string | undefined {
    if (account?.trim()) {
      return normalizeHiveAccount(account);
    }
    return this.config.get('defaultAccount', { infer: true });
  }
}
