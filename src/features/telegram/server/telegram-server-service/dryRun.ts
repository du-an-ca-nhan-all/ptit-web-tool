const TRUTHY_ENV_VALUES = new Set(['1', 'true', 'yes', 'on']);
const FALSY_ENV_VALUES = new Set(['0', 'false', 'no', 'off']);

let dryRunMessageSeq = 900_000_000;

/**
 * Determine whether Telegram sending should run in dry-run (log-only) mode.
 *
 * Resolution order:
 * 1. Explicit `TELEGRAM_DRY_RUN` env flag (`true`/`1`/`yes`/`on` => true, `false`/`0`/`no`/`off` => false)
 * 2. Fallback when unset/empty: enabled automatically in local dev (`NODE_ENV === 'development'`), disabled otherwise.
 */
export function isTelegramDryRunEnabled(
  env: Readonly<Record<string, string | undefined>> = process.env
): boolean {
  const rawFlag = env.TELEGRAM_DRY_RUN?.trim().toLowerCase();

  if (rawFlag) {
    if (TRUTHY_ENV_VALUES.has(rawFlag)) {
      return true;
    }
    if (FALSY_ENV_VALUES.has(rawFlag)) {
      return false;
    }
  }

  return env.NODE_ENV === 'development';
}

/**
 * Mask a Telegram bot token so secrets are never written in full to server logs.
 */
export function maskTelegramBotToken(token: string): string {
  const trimmed = token.trim();
  if (trimmed.length <= 10) {
    return '***';
  }
  return `${trimmed.slice(0, 6)}...${trimmed.slice(-4)}`;
}

/**
 * Generate a synthetic positive message_id for dry-run responses.
 */
export function nextDryRunMessageId(): number {
  dryRunMessageSeq += 1;
  return dryRunMessageSeq;
}

export interface LogDryRunTelegramMessageParams {
  source: 'rawApi' | 'chatbot';
  botToken: string;
  chatId: string;
  text: string;
  threadId?: string | number | null;
  parseMode?: string;
  disableWebPagePreview?: boolean;
  chunkIndex?: number;
  chunkTotal?: number;
  replyMarkup?: unknown;
}

export function logDryRunTelegramMessage(
  params: LogDryRunTelegramMessageParams
): void {
  const lines = [
    '============================================================',
    `[TELEGRAM DRY-RUN] sendMessage (source=${params.source}, skipped real API call)`,
    `  chatId     : ${params.chatId}`,
  ];

  if (params.threadId !== undefined && params.threadId !== null && String(params.threadId).trim() !== '') {
    lines.push(`  threadId   : ${params.threadId}`);
  }
  if (params.chunkIndex !== undefined && params.chunkTotal !== undefined && params.chunkTotal > 1) {
    lines.push(`  chunk      : ${params.chunkIndex + 1}/${params.chunkTotal}`);
  }
  if (params.parseMode) {
    lines.push(`  parseMode  : ${params.parseMode}`);
  }
  if (params.disableWebPagePreview !== undefined) {
    lines.push(`  noPreview  : ${params.disableWebPagePreview}`);
  }
  lines.push(`  botToken   : ${maskTelegramBotToken(params.botToken)}`);
  lines.push(`  timestamp  : ${new Date().toISOString()}`);

  if (params.replyMarkup) {
    lines.push(`  replyMarkup: ${JSON.stringify(params.replyMarkup)}`);
  }

  lines.push('--- MESSAGE ---');
  lines.push(params.text);
  lines.push('============================================================');

  console.info(lines.join('\n'));
}

export interface LogDryRunTelegramDocumentParams {
  botToken: string;
  chatId: string;
  filename: string;
  sizeBytes: number;
  threadId?: string | number | null;
  caption?: string;
  parseMode?: string;
}

export function logDryRunTelegramDocument(
  params: LogDryRunTelegramDocumentParams
): void {
  const lines = [
    '============================================================',
    '[TELEGRAM DRY-RUN] sendDocument (skipped real API call)',
    `  chatId     : ${params.chatId}`,
  ];

  if (params.threadId !== undefined && params.threadId !== null && String(params.threadId).trim() !== '') {
    lines.push(`  threadId   : ${params.threadId}`);
  }
  lines.push(`  filename   : ${params.filename}`);
  lines.push(`  sizeBytes  : ${params.sizeBytes}`);
  if (params.caption) {
    lines.push(`  parseMode  : ${params.parseMode || 'HTML'}`);
  }
  lines.push(`  botToken   : ${maskTelegramBotToken(params.botToken)}`);
  lines.push(`  timestamp  : ${new Date().toISOString()}`);

  if (params.caption) {
    lines.push('--- CAPTION ---');
    lines.push(params.caption);
  }

  lines.push('============================================================');

  console.info(lines.join('\n'));
}

export interface LogDryRunTelegramCallbackAnswerParams {
  botToken: string;
  callbackQueryId: string;
  text?: string;
}

export function logDryRunTelegramCallbackAnswer(
  params: LogDryRunTelegramCallbackAnswerParams
): void {
  console.info('[TELEGRAM DRY-RUN] answerCallbackQuery (skipped real API call)', {
    callbackQueryId: params.callbackQueryId,
    text: params.text ? params.text.slice(0, 180) : undefined,
    botToken: maskTelegramBotToken(params.botToken),
    timestamp: new Date().toISOString(),
  });
}
