export const AI_CONFIG = {
  model: 'gemini-3.5-flash-lite',
  // Interactions API Grounding with Google Search only — never combine with function calling
  tools: [{ type: 'google_search' as const }],
  maxRetries: 2,
  retryBaseDelayMs: 900,
} as const;
