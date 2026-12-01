import { Inject, Injectable, Logger, Optional } from '@nestjs/common';
import { ConfigService } from '@nestjs/config';
import {
  EXTERNAL_API_ALERTS,
  EXTERNAL_API_DETAIL_MAX_CHARS,
  type ExternalApiAlerts,
  reportOwnCredentialStatus,
} from '@opden-data-layer/clients';
import type { InstacartRecipePayload } from './instacart-ingredients';

@Injectable()
export class InstacartIdpClient {
  private readonly logger = new Logger(InstacartIdpClient.name);

  constructor(
    private readonly config: ConfigService,
    @Optional()
    @Inject(EXTERNAL_API_ALERTS)
    private readonly alerts?: ExternalApiAlerts,
  ) {}

  async createRecipe(
    payload: InstacartRecipePayload,
  ): Promise<{ url: string } | { error: string }> {
    const apiKey = this.config.get<string>('instacart.apiKey')?.trim();
    const host = this.config.get<string>('instacart.host')?.trim();
    if (!apiKey || !host) {
      return { error: 'INSTACART_KEY is not configured' };
    }
    const timeoutMs = this.config.get<number>('instacart.requestTimeoutMs') ?? 12_000;
    const url = `https://${host}/idp/v1/products/recipe`;
    try {
      const response = await fetch(url, {
        method: 'POST',
        headers: {
          Accept: 'application/json',
          Authorization: `Bearer ${apiKey}`,
          'Content-Type': 'application/json',
        },
        body: JSON.stringify(payload),
        signal: AbortSignal.timeout(timeoutMs),
      });
      if (!response.ok) {
        let errorBody: unknown;
        try {
          errorBody = await response.json();
        } catch {
          errorBody = await response.text();
        }
        const error = `HTTP ${response.status}: ${JSON.stringify(errorBody)}`;
        this.logger.warn(`Instacart IDP ${error.slice(0, EXTERNAL_API_DETAIL_MAX_CHARS)}`);
        reportOwnCredentialStatus(this.alerts, {
          api: 'instacart',
          status: response.status,
          credential: 'INSTACART_KEY',
          operation: 'POST /idp/v1/products/recipe',
          detail: JSON.stringify(errorBody).slice(0, EXTERNAL_API_DETAIL_MAX_CHARS),
        });
        return { error };
      }
      const data = (await response.json()) as { products_link_url?: unknown };
      if (typeof data.products_link_url !== 'string' || !data.products_link_url.trim()) {
        return { error: 'Instacart IDP returned no products_link_url' };
      }
      return { url: data.products_link_url.trim() };
    } catch (error) {
      const message = error instanceof Error ? error.message : 'Instacart IDP request failed';
      this.logger.warn(message);
      return { error: message };
    }
  }
}
