import OpenAI from 'openai';
import { zodResponseFormat } from 'openai/helpers/zod';
import { EXTRACTION_PROMPT, modelReceiptSchema, normalizeReceipt, type ExtractRequest } from '../schema.ts';
import { ProviderError, type ReceiptProvider } from './types.ts';

export const DEFAULT_OPENAI_MODEL = 'gpt-5-mini';

type ChatClient = Pick<OpenAI, 'chat'>;

export interface OpenAIProviderOptions {
  client: ChatClient;
  model?: string;
}

/** Second provider for clients already on OpenAI: same contract, vision input and a zod response format. */
export function createOpenAIProvider({ client, model = DEFAULT_OPENAI_MODEL }: OpenAIProviderOptions): ReceiptProvider {
  return {
    name: 'openai',
    async extract(request: ExtractRequest, signal?: AbortSignal) {
      let completion;
      try {
        completion = await client.chat.completions.parse(
          {
            model,
            messages: [
              { role: 'system', content: EXTRACTION_PROMPT },
              {
                role: 'user',
                content: [
                  { type: 'image_url', image_url: { url: `data:${request.mimeType};base64,${request.image.replace(/\s/g, '')}` } },
                  { type: 'text', text: request.currencyHint ? `If no currency is printed, assume ${request.currencyHint}.` : 'Read this receipt.' },
                ],
              },
            ],
            response_format: zodResponseFormat(modelReceiptSchema, 'receipt'),
          },
          { signal },
        );
      } catch (error) {
        if (error instanceof OpenAI.RateLimitError) throw new ProviderError('The model is rate limited, try again shortly', 503, true);
        if (error instanceof OpenAI.AuthenticationError) throw new ProviderError('The receipt service is misconfigured', 502);
        if (error instanceof OpenAI.BadRequestError) throw new ProviderError('The image could not be processed', 422);
        if (error instanceof OpenAI.APIError) throw new ProviderError(`Model error ${error.status ?? ''}`.trim(), 502, true);
        throw error;
      }

      const message = completion.choices[0]?.message;
      if (message?.refusal) throw new ProviderError('The model declined this image', 422);
      if (!message?.parsed) throw new ProviderError('The model returned an unreadable answer', 502, true);
      return normalizeReceipt(message.parsed, 'openai');
    },
  };
}
