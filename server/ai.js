import Anthropic from '@anthropic-ai/sdk';
// The writing assistant is on only when both the key and the model are set.
export const makeAi = e => e.ANTHROPIC_API_KEY && e.CLAUDE_MODEL ? { client: new Anthropic({ apiKey: e.ANTHROPIC_API_KEY, timeout: 90000, maxRetries: 1, ...(e.ANTHROPIC_BASE_URL ? { baseURL: e.ANTHROPIC_BASE_URL } : {}) }), model: e.CLAUDE_MODEL } : null;
