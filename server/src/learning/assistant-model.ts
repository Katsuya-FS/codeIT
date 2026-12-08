import type { ServerEnvironment } from '../config/environment';
import { ServiceUnavailableException } from '../http/errors';

const defaultModel = 'gemini-3.5-flash-lite';

export async function generateAssistantReply<T>(
  config: ServerEnvironment,
  instruction: string,
  input: object,
  schema: object,
  validate: (value: unknown) => T | undefined,
  unavailable: string,
): Promise<T> {
  if (!config.GEMINI_API_KEY) throw new ServiceUnavailableException(unavailable);

  for (const model of new Set([config.GEMINI_MODEL || defaultModel, defaultModel])) {
    try {
      const response = await fetch(`https://generativelanguage.googleapis.com/v1beta/models/${encodeURIComponent(model)}:generateContent`, {
        method: 'POST',
        headers: { 'x-goog-api-key': config.GEMINI_API_KEY, 'Content-Type': 'application/json' },
        body: JSON.stringify({
          systemInstruction: { parts: [{ text: instruction }] },
          contents: [{ role: 'user', parts: [{ text: JSON.stringify(input) }] }],
          generationConfig: {
            responseMimeType: 'application/json',
            responseJsonSchema: schema,
            temperature: 0.1,
            maxOutputTokens: 1600,
          },
        }),
        signal: AbortSignal.timeout(20_000),
      });
      if (!response.ok) {
        if ([400, 404, 429, 500, 502, 503, 504].includes(response.status)) continue;
        break;
      }
      const payload = await response.json() as {
        candidates?: Array<{ finishReason?: string; content?: { parts?: Array<{ text?: string; thought?: boolean; functionCall?: unknown }> } }>;
      };
      const candidate = payload.candidates?.[0];
      if (candidate?.finishReason && candidate.finishReason !== 'STOP') continue;
      const parts = candidate?.content?.parts;
      if (!parts?.length || parts.some(part => part.functionCall || typeof part.text !== 'string')) continue;
      const text = parts.filter(part => !part.thought).map(part => part.text).join('');
      if (!text || text.length > 12_000) continue;
      const result = validate(JSON.parse(text));
      if (result !== undefined) return result;
    } catch { /* Invalid replies and provider failures can use the configured fallback. */ }
  }
  throw new ServiceUnavailableException(unavailable);
}
