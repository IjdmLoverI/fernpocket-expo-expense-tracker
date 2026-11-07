import Anthropic from '@anthropic-ai/sdk';
import OpenAI from 'openai';
import type { ProxyConfig } from '../config.ts';
import { createAnthropicProvider } from './anthropic.ts';
import { createDemoProvider } from './demo.ts';
import { createOpenAIProvider } from './openai.ts';
import type { ReceiptProvider } from './types.ts';

export function createProvider(config: ProxyConfig): ReceiptProvider {
  switch (config.provider) {
    case 'anthropic':
      return createAnthropicProvider({ client: new Anthropic({ apiKey: config.anthropicApiKey }), model: config.model });
    case 'openai':
      return createOpenAIProvider({ client: new OpenAI({ apiKey: config.openaiApiKey }), model: config.model });
    default:
      return createDemoProvider();
  }
}
