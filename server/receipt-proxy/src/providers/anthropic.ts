import Anthropic from '@anthropic-ai/sdk';
import { betaZodOutputFormat } from '@anthropic-ai/sdk/helpers/beta/zod';
import { EXTRACTION_PROMPT, modelReceiptSchema, normalizeReceipt, type ExtractRequest } from '../schema.ts';
import { ProviderError, type ReceiptProvider } from './types.ts';

export const DEFAULT_ANTHROPIC_MODEL = 'claude-opus-5-5';

type MessagesClient = { beta: Pick<Anthropic['beta'], 'messages'> };

/** Server-side fallback: if the model declines on policy grounds, the API retries on its default substitute. */
const FALLBACK_BETA = 'server-side-fallback-2026-07-01';

export interface AnthropicProviderOptions {
  client: MessagesClient;
  model?: string;
}

/**
 * Claude vision with structured output: the response is constrained to the receipt schema
 * and parsed by the SDK, so the server never scrapes JSON out of free text. Reading a printed
 * receipt is routine work, so effort is "low"; raise it for handwritten or faded slips.
 */
export function createAnthropicProvider({ client, model = DEFAULT_ANTHROPIC_MODEL }: AnthropicProviderOptions): ReceiptProvider {
  return {
    name: 'anthropic',
    async extract(request: ExtractRequest, signal?: AbortSignal) {
      let response;
      try {
        response = await client.beta.messages.parse(
          {
            model,
            max_tokens: 4096,
            betas: [FALLBACK_BETA],
            fallbacks: 'default',
            output_config: { effort: 'low', format: betaZodOutputFormat(modelReceiptSchema) },
            messages: [
              {
                role: 'user',
                content: [
                  { type: 'image', source: { type: 'base64', media_type: request.mimeType, data: request.image.replace(/\s/g, '') } },
                  {
                    type: 'text',
                    text: `${EXTRACTION_PROMPT}${request.currencyHint ? `\nIf no currency is printed, the user's wallet currency is ${request.currencyHint}.` : ''}`,
                  },
                ],
              },
            ],
          },
          { signal },
        );
      } catch (error) {
        if (error instanceof Anthropic.RateLimitError) throw new ProviderError('The model is rate limited, try again shortly', 503, true);
        if (error instanceof Anthropic.AuthenticationError) throw new ProviderError('The receipt service is misconfigured', 502);
        if (error instanceof Anthropic.BadRequestError) throw new ProviderError('The image could not be processed', 422);
        if (error instanceof Anthropic.APIError) throw new ProviderError(`Model error ${error.status ?? ''}`.trim(), 502, true);
        throw error;
      }

      if (response.stop_reason === 'refusal') throw new ProviderError('The model declined this image', 422);
      if (response.stop_reason === 'max_tokens') throw new ProviderError('The receipt was too long to read', 422);
      if (!response.parsed_output) throw new ProviderError('The model returned an unreadable answer', 502, true);
      return normalizeReceipt(response.parsed_output, 'anthropic');
    },
  };
}
