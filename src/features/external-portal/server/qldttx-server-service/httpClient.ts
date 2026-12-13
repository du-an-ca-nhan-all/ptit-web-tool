/**
 * Authenticated HTTP helper for QLDTTX POST requests with automatic 401/403
 * (both HTTP status and JSON soft-401/403) token refresh and request timeout.
 */

import { getValidTokenOrRefresh, loginAndGetToken } from './auth';
import { STATIC_HEADERS } from './constants';
import { isUsableQldttxToken } from './profileSanitizer';
import type { QldttxAccountInput } from './types';

const QLDTTX_REQUEST_TIMEOUT_MS = 20_000;

export function stripBearerPrefix(token: string): string {
  return token.replace(/^Bearer\s+/i, '').trim();
}

export function buildAuthHeaders(rawToken: string): Record<string, string> {
  return {
    ...STATIC_HEADERS,
    Authorization: `Bearer ${rawToken}`,
    Cookie: `access_token=${rawToken}`,
  };
}

function parseResponseText(text: string): any {
  try {
    return JSON.parse(text);
  } catch {
    return text;
  }
}

/**
 * Detects both standard HTTP 401/403 responses and QLDTTX "soft auth errors"
 * (HTTP 200 with JSON `{ result: false, code: 401 | 403 }`).
 */
export function isQldttxAuthError(response: Response, parsed: any): boolean {
  if (response.status === 401 || response.status === 403) {
    return true;
  }

  if (parsed && typeof parsed === 'object' && !Array.isArray(parsed)) {
    const codeNum = Number(parsed.code);
    if (parsed.result === false && (codeNum === 401 || codeNum === 403)) {
      return true;
    }
    if ((codeNum === 401 || codeNum === 403) && !parsed.data) {
      return true;
    }
  }

  return false;
}

export async function resolveInitialToken(
  account: QldttxAccountInput,
  missingTokenMessage = 'Chưa có token hoặc mật khẩu để kết nối cổng QLDTTX'
): Promise<{ validToken: string; accumulatedToken?: string }> {
  const usableExistingToken = isUsableQldttxToken(account.token) ? account.token!.trim() : null;
  let validToken: string | null | undefined = usableExistingToken;
  let accumulatedToken: string | undefined;

  if (!validToken && account.password) {
    const res = await getValidTokenOrRefresh({
      username: account.username,
      password: account.password,
      existingToken: usableExistingToken,
    });
    validToken = res.token;
    if (res.isNew) {
      accumulatedToken = validToken;
    }
  }

  if (!validToken) {
    throw new Error(missingTokenMessage);
  }

  return { validToken, accumulatedToken };
}

async function executePostFetch(
  url: string,
  rawToken: string,
  serializedBody: string
): Promise<{ response: Response; parsed: any }> {
  let response: Response;
  try {
    response = await fetch(url, {
      method: 'POST',
      headers: buildAuthHeaders(rawToken),
      body: serializedBody,
      signal: AbortSignal.timeout(QLDTTX_REQUEST_TIMEOUT_MS),
    });
  } catch (err: any) {
    if (err?.name === 'TimeoutError' || err?.name === 'AbortError') {
      throw new Error('Cổng QLHT phản hồi quá thời gian cho phép (20 giây). Vui lòng thử lại sau.');
    }
    throw err;
  }

  const text = await response.text();
  return {
    response,
    parsed: parseResponseText(text),
  };
}

export async function postQldttxWithAuth(options: {
  url: string;
  body: unknown;
  account: QldttxAccountInput;
  resolvedToken?: string;
  initialAccumulatedToken?: string;
  missingTokenMessage?: string;
}): Promise<{
  response: Response;
  parsed: any;
  effectiveToken: string;
  newToken?: string;
}> {
  let validToken = isUsableQldttxToken(options.resolvedToken)
    ? options.resolvedToken!.trim()
    : undefined;
  let accumulatedToken = options.initialAccumulatedToken;

  if (!validToken) {
    const resolved = await resolveInitialToken(options.account, options.missingTokenMessage);
    validToken = resolved.validToken;
    accumulatedToken = resolved.accumulatedToken;
  }

  const rawToken = stripBearerPrefix(validToken);
  const serializedBody = JSON.stringify(options.body);

  let { response, parsed } = await executePostFetch(options.url, rawToken, serializedBody);

  // If token expired (HTTP 401/403 or JSON soft 401/403) and password available, auto refresh & retry once
  if (isQldttxAuthError(response, parsed) && options.account.password) {
    const fresh = await loginAndGetToken({
      username: options.account.username,
      password: options.account.password,
    });
    accumulatedToken = fresh;
    const freshRaw = stripBearerPrefix(fresh);
    const retried = await executePostFetch(options.url, freshRaw, serializedBody);
    response = retried.response;
    parsed = retried.parsed;
  }

  return {
    response,
    parsed,
    effectiveToken: stripBearerPrefix(accumulatedToken || validToken),
    newToken: accumulatedToken,
  };
}
