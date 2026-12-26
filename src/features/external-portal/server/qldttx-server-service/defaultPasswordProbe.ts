/**
 * QLDTTX Default Password Login Probe (Job 8 & Single-Student Check).
 *
 * Strictly classifies portal responses into:
 * - `USING_DEFAULT`: HTTP 302 with valid `CurrUser.access_token` (ephemeral token returned in-memory only)
 * - `CHANGED`: Portal explicitly rejected credentials (no token on 302 or normal 200/400/401/403 rejection)
 * - `ERROR`: Transient network error, timeout, HTTP 429/5xx, or WAF/captcha/maintenance page
 *
 * SECURITY: Never log or include `password` or `access_token` in error messages.
 */

import { decodeCurrUserToken, encodeLoginCode } from './auth';
import { ORIGIN, STATIC_HEADERS } from './constants';

const PROBE_TIMEOUT_MS = 15_000;

const PORTAL_OUTAGE_PATTERNS = [
  'cloudflare',
  'just a moment',
  'captcha',
  'too many requests',
  'rate limit',
  'service unavailable',
  'bad gateway',
  'gateway timeout',
  'internal server error',
  'bảo trì',
  'bao tri',
  'quá tải',
  'qua tai',
  'temporarily unavailable',
];

export type QldttxDefaultPasswordProbeResult =
  | {
      outcome: 'USING_DEFAULT';
      ephemeralToken: string;
    }
  | {
      outcome: 'CHANGED';
    }
  | {
      outcome: 'ERROR';
      isPortalOutage: boolean;
      errorCode: 'PORTAL_OUTAGE' | 'TIMEOUT' | 'NETWORK' | 'UNKNOWN';
      errorMessage: string;
    };

function looksLikePortalOutageBody(bodyText: string): boolean {
  if (!bodyText) return false;
  const lower = bodyText.slice(0, 4000).toLowerCase();
  return PORTAL_OUTAGE_PATTERNS.some((pattern) => lower.includes(pattern));
}

export interface ProbeQldttxLoginOptions {
  username: string;
  password: string;
  fetchImpl?: typeof fetch;
  timeoutMs?: number;
}

/**
 * Thử đăng nhập cổng QLDTTX (pn-signin) để xác minh tài khoản có đang dùng mật khẩu mặc định hay không.
 * Tuyệt đối không ghi mật khẩu vào lỗi trả về.
 */
export async function probeQldttxDefaultPasswordLogin(
  options: ProbeQldttxLoginOptions
): Promise<QldttxDefaultPasswordProbeResult> {
  const fetchFn = options.fetchImpl ?? fetch;
  const timeoutMs = options.timeoutMs ?? PROBE_TIMEOUT_MS;
  const loginUrl = `${ORIGIN}/api/pn-signin?code=${encodeLoginCode({
    username: options.username,
    password: options.password,
  })}&gopage=&mgr=1`;

  let response: Response;
  try {
    response = await fetchFn(loginUrl, {
      method: 'GET',
      headers: {
        Accept:
          'text/html,application/xhtml+xml,application/xml;q=0.9,image/avif,image/webp,image/apng,*/*;q=0.8',
        'Accept-Language': STATIC_HEADERS['Accept-Language'],
        Referer: `${ORIGIN}/`,
        'User-Agent': STATIC_HEADERS['User-Agent'],
        'Upgrade-Insecure-Requests': '1',
      },
      redirect: 'manual',
      signal: AbortSignal.timeout(timeoutMs),
    });
  } catch (err: any) {
    if (err?.name === 'TimeoutError' || err?.name === 'AbortError') {
      return {
        outcome: 'ERROR',
        isPortalOutage: true,
        errorCode: 'TIMEOUT',
        errorMessage: 'Cổng QLDTTX phản hồi quá thời gian cho phép.',
      };
    }

    return {
      outcome: 'ERROR',
      isPortalOutage: true,
      errorCode: 'NETWORK',
      errorMessage: 'Không thể kết nối tới cổng QLDTTX (lỗi mạng tạm thời).',
    };
  }

  // 1. 429 Rate Limit hoặc 5xx Server Error -> luôn là lỗi cổng, tuyệt đối không gán CHANGED
  if (response.status === 429) {
    return {
      outcome: 'ERROR',
      isPortalOutage: true,
      errorCode: 'PORTAL_OUTAGE',
      errorMessage: 'Cổng QLDTTX đang giới hạn tốc độ truy cập (HTTP 429).',
    };
  }

  if (response.status >= 500) {
    return {
      outcome: 'ERROR',
      isPortalOutage: true,
      errorCode: 'PORTAL_OUTAGE',
      errorMessage: `Cổng QLDTTX tạm gián đoạn (HTTP ${response.status}).`,
    };
  }

  // 2. HTTP 302 -> Kiểm tra CurrUser.access_token trong header Location
  if (response.status === 302) {
    const locationHeader = response.headers.get('location') ?? '';
    const accessToken = decodeCurrUserToken(locationHeader);
    if (accessToken) {
      return {
        outcome: 'USING_DEFAULT',
        ephemeralToken: `Bearer ${accessToken}`,
      };
    }

    // Redirect 302 nhưng không có CurrUser token -> kiểm tra xem có phải trang bảo trì không
    if (looksLikePortalOutageBody(locationHeader)) {
      return {
        outcome: 'ERROR',
        isPortalOutage: true,
        errorCode: 'PORTAL_OUTAGE',
        errorMessage: 'Cổng QLDTTX đang bảo trì hoặc chuyển hướng bất thường.',
      };
    }

    return { outcome: 'CHANGED' };
  }

  // 3. HTTP 200 / 400 / 401 / 403 -> kiểm tra WAF/captcha/bảo trì trước khi kết luận CHANGED
  if (
    response.status === 200 ||
    response.status === 400 ||
    response.status === 401 ||
    response.status === 403
  ) {
    let bodyText = '';
    try {
      bodyText = await response.text();
    } catch {
      bodyText = '';
    }

    if (looksLikePortalOutageBody(bodyText)) {
      return {
        outcome: 'ERROR',
        isPortalOutage: true,
        errorCode: 'PORTAL_OUTAGE',
        errorMessage: `Cổng QLDTTX trả về trang bảo trì/chặn truy cập (HTTP ${response.status}).`,
      };
    }

    return { outcome: 'CHANGED' };
  }

  // 4. Các mã HTTP bất thường khác -> phân loại ERROR để thử lại sau
  return {
    outcome: 'ERROR',
    isPortalOutage: true,
    errorCode: 'UNKNOWN',
    errorMessage: `Cổng QLDTTX trả về phản hồi không xác định (HTTP ${response.status}).`,
  };
}
