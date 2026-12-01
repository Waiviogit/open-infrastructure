import { Inject, Injectable, Logger, Optional } from '@nestjs/common';
import { ConfigService } from '@nestjs/config';
import OpenAI from 'openai';
import {
  EXTERNAL_API_ALERTS,
  EXTERNAL_API_DETAIL_MAX_CHARS,
  type ExternalApiAlerts,
  reportOwnCredentialStatus,
} from '@opden-data-layer/clients';
import { DEFAULT_OPENAI_MODEL } from './openai.constants';
import type { OpenAiJsonPromptInput, OpenAiJsonSchemaResult } from './openai.types';

@Injectable()
export class OpenAiJsonClient {
  private readonly logger = new Logger(OpenAiJsonClient.name);

  constructor(
    private readonly config: ConfigService,
    @Optional()
    @Inject(EXTERNAL_API_ALERTS)
    private readonly alerts?: ExternalApiAlerts,
  ) {}

  async promptWithJsonSchema<T = unknown>(
    input: OpenAiJsonPromptInput,
  ): Promise<OpenAiJsonSchemaResult<T>> {
    const apiKey = this.config.get<string>('openai.apiKey')?.trim();
    if (!apiKey) {
      return { error: 'OPENAI_API_KEY is not configured' };
    }

    const model = this.config.get<string>('openai.model')?.trim() || DEFAULT_OPENAI_MODEL;
    const timeout =
      input.timeoutMs ?? this.config.get<number>('openai.requestTimeoutMs') ?? 12_000;

    try {
      const client = new OpenAI({ apiKey, timeout });
      const response = await client.chat.completions.create({
        model,
        messages: [{ role: 'user', content: input.prompt }],
        ...(input.reasoningEffort ? { reasoning_effort: input.reasoningEffort } : {}),
        response_format: {
          type: 'json_schema',
          json_schema: {
            name: input.jsonSchema.name,
            schema: input.jsonSchema.schema,
            strict: input.jsonSchema.strict ?? false,
          },
        },
      });
      const content = response.choices[0]?.message?.content;
      if (!content) {
        return { error: 'OpenAI returned an empty completion' };
      }
      return { result: JSON.parse(content) as T };
    } catch (error) {
      const message = error instanceof Error ? error.message : 'OpenAI request failed';
      this.logger.warn(message);
      if (error instanceof OpenAI.APIError && typeof error.status === 'number') {
        reportOwnCredentialStatus(this.alerts, {
          api: 'openai',
          status: error.status,
          credential: 'OPENAI_API_KEY',
          operation: 'chat.completions',
          detail: message.slice(0, EXTERNAL_API_DETAIL_MAX_CHARS),
        });
      }
      return { error: message };
    }
  }
}
