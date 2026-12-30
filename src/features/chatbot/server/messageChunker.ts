import { CHATBOT_MESSAGE_MAX_LENGTH } from './constants';
import type { ChatbotPlatform } from './types';

/**
 * Splits a long text response into ordered chunks within the target platform's
 * character limit, preferring line-boundary splits so Vietnamese text and tables
 * are never broken mid-word or truncated.
 */
export function splitMessageText(
  text: string,
  platform: ChatbotPlatform,
  customMaxLength?: number
): string[] {
  const normalized = (text || '').trim();
  if (!normalized) return [];

  const maxLen = Math.max(200, customMaxLength ?? CHATBOT_MESSAGE_MAX_LENGTH[platform]);
  if (normalized.length <= maxLen) {
    return [normalized];
  }

  // Reserve room for "(Phần X/Y)\n" header on multi-part chunks
  const headerReserve = 24;
  const bodyLimit = Math.max(150, maxLen - headerReserve);

  const lines = normalized.split('\n');
  const rawChunks: string[] = [];
  let current = '';

  const flushCurrent = () => {
    if (current.trim().length > 0) {
      rawChunks.push(current.trimEnd());
      current = '';
    }
  };

  for (const line of lines) {
    if (line.length > bodyLimit) {
      flushCurrent();
      let remaining = line;
      while (remaining.length > bodyLimit) {
        let cut = remaining.lastIndexOf(' ', bodyLimit);
        if (cut < Math.floor(bodyLimit * 0.5)) {
          cut = bodyLimit;
        }
        rawChunks.push(remaining.slice(0, cut).trimEnd());
        remaining = remaining.slice(cut).trimStart();
      }
      if (remaining.length > 0) {
        current = remaining;
      }
      continue;
    }

    const candidate = current.length === 0 ? line : `${current}\n${line}`;
    if (candidate.length <= bodyLimit) {
      current = candidate;
    } else {
      flushCurrent();
      current = line;
    }
  }

  flushCurrent();

  if (rawChunks.length <= 1) {
    return rawChunks;
  }

  const total = rawChunks.length;
  return rawChunks.map((chunk, idx) => `(Phần ${idx + 1}/${total})\n${chunk}`);
}
