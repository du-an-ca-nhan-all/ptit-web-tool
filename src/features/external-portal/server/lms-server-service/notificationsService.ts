import { LMS_BASE_URL, LMS_USER_AGENT } from './constants';
import { CookieJar } from './cookieJar';
import { getValidLmsTokenOrRefresh, loginLMS } from './authService';
import type { FetchLmsNotificationsResult, LmsPopupNotification } from './types';

function extractSesskeyFromHtml(html: string): string {
  const match = html.match(/"sesskey":"([^"]+)"/i) || html.match(/sesskey=([a-zA-Z0-9]+)/i);
  return match ? match[1] : '';
}

export async function resolveLmsSession(account: {
  username: string;
  password?: string;
  token?: string | null;
}): Promise<{ cookieHeader: string; sesskey: string; newToken?: string }> {
  let validToken = account.token || '';
  let sesskey = '';
  let newToken: string | undefined;

  if (account.password) {
    const authResult = await getValidLmsTokenOrRefresh({
      username: account.username,
      password: account.password,
      existingToken: account.token,
    });
    validToken = authResult.token;
    if (authResult.isNew) {
      newToken = authResult.token;
    }
    if (authResult.sesskey) {
      sesskey = authResult.sesskey;
    }
  }

  if (!validToken) {
    throw new Error('Chưa có Session Token hoặc Mật khẩu kết nối LMS');
  }

  if (sesskey) {
    return { cookieHeader: validToken, sesskey, newToken };
  }

  const jar = new CookieJar(validToken);
  const pageRes = await fetch(`${LMS_BASE_URL}/message/output/popup/notifications.php`, {
    headers: {
      Cookie: jar.getCookieHeader(),
      'User-Agent': LMS_USER_AGENT,
    },
  });
  jar.updateFromResponse(pageRes);
  const html = await pageRes.text();

  const isLogged = html.includes('logout.php');
  sesskey = extractSesskeyFromHtml(html);

  if ((!isLogged || !sesskey) && account.password) {
    const fresh = await loginLMS({
      username: account.username,
      password: account.password,
    });
    return {
      cookieHeader: fresh.cookieHeader,
      sesskey: fresh.sesskey,
      newToken: fresh.token,
    };
  }

  if (!isLogged || !sesskey) {
    throw new Error('Phiên đăng nhập LMS đã hết hạn hoặc không thể lấy sesskey');
  }

  return {
    cookieHeader: jar.getCookieHeader(),
    sesskey,
    newToken,
  };
}

/**
 * Lấy danh sách thông báo trên LMS (message_popup_get_popup_notifications)
 */
export async function fetchLmsNotifications(params: {
  username: string;
  password?: string;
  token?: string | null;
  limit?: number;
  offset?: number;
}): Promise<FetchLmsNotificationsResult> {
  const { cookieHeader, sesskey, newToken } = await resolveLmsSession({
    username: params.username,
    password: params.password,
    token: params.token,
  });

  const ajaxUrl = `${LMS_BASE_URL}/lib/ajax/service.php?sesskey=${encodeURIComponent(sesskey)}&info=message_popup_get_popup_notifications`;
  const res = await fetch(ajaxUrl, {
    method: 'POST',
    headers: {
      'Content-Type': 'application/json',
      Cookie: cookieHeader,
      'User-Agent': LMS_USER_AGENT,
      Origin: LMS_BASE_URL,
      Referer: `${LMS_BASE_URL}/message/output/popup/notifications.php`,
    },
    body: JSON.stringify([
      {
        index: 0,
        methodname: 'message_popup_get_popup_notifications',
        args: {
          limit: params.limit ?? 20,
          offset: params.offset ?? 0,
          useridto: 0,
        },
      },
    ]),
  });

  if (!res.ok) {
    throw new Error(`LMS AJAX thông báo trả về HTTP ${res.status}`);
  }

  const payload = await res.json();
  const first = Array.isArray(payload) ? payload[0] : null;
  if (!first || first.error) {
    const msg = first?.exception?.message || 'Lỗi khi gọi API thông báo LMS';
    throw new Error(msg);
  }

  const rawNotifications = Array.isArray(first.data?.notifications) ? first.data.notifications : [];
  const notifications: LmsPopupNotification[] = rawNotifications.filter(
    (item: any) => item && !item.deleted
  );
  const unreadCount = typeof first.data?.unreadcount === 'number'
    ? first.data.unreadcount
    : notifications.filter((n) => !n.read).length;

  return {
    notifications,
    unreadCount,
    sesskey,
    cookieHeader,
    newToken,
  };
}

/**
 * Đánh dấu 1 thông báo LMS là đã đọc (core_message_mark_notification_read)
 */
export async function markLmsNotificationAsRead(params: {
  cookieHeader: string;
  sesskey: string;
  notificationId: number;
}): Promise<{ success: boolean; error?: string }> {
  const ajaxUrl = `${LMS_BASE_URL}/lib/ajax/service.php?sesskey=${encodeURIComponent(params.sesskey)}&info=core_message_mark_notification_read`;
  const res = await fetch(ajaxUrl, {
    method: 'POST',
    headers: {
      'Content-Type': 'application/json',
      Cookie: params.cookieHeader,
      'User-Agent': LMS_USER_AGENT,
      Origin: LMS_BASE_URL,
      Referer: `${LMS_BASE_URL}/message/output/popup/notifications.php`,
    },
    body: JSON.stringify([
      {
        index: 0,
        methodname: 'core_message_mark_notification_read',
        args: {
          notificationid: params.notificationId,
        },
      },
    ]),
  });

  if (!res.ok) {
    return { success: false, error: `HTTP ${res.status}` };
  }

  const payload = await res.json();
  const first = Array.isArray(payload) ? payload[0] : null;
  if (!first || first.error) {
    return {
      success: false,
      error: first?.exception?.message || 'Không thể đánh dấu đã đọc thông báo LMS',
    };
  }

  return { success: true };
}

function decodeHtmlEntities(input: string): string {
  return input
    .replace(/&nbsp;/gi, ' ')
    .replace(/&amp;/gi, '&')
    .replace(/&lt;/gi, '<')
    .replace(/&gt;/gi, '>')
    .replace(/&quot;/gi, '"')
    .replace(/&#0?39;/gi, "'");
}

/**
 * Trích xuất nội dung tóm tắt dễ đọc từ HTML thông báo LMS (loại bỏ CSS, feedback block)
 */
export function extractLmsNotificationSummary(notif: LmsPopupNotification, maxLen = 450): string {
  const sourceHtml = notif.fullmessagehtml || notif.text || notif.smallmessage || notif.fullmessage || '';
  if (!sourceHtml) return '';

  let cleaned = sourceHtml
    .replace(/<head[\s\S]*?<\/head>/gi, ' ')
    .replace(/<style[\s\S]*?<\/style>/gi, ' ')
    .replace(/<script[\s\S]*?<\/script>/gi, ' ')
    // Loại bỏ khối đánh giá "Thông tin này có ích không? Có / Không" của Moodle Insights
    .replace(/<div>\s*<strong>\s*Thông tin này có ích không\?[\s\S]*?<\/div>/gi, ' ')
    .replace(/<br\s*\/?>/gi, '\n')
    .replace(/<\/(p|div|tr|li|h[1-6])>/gi, '\n')
    .replace(/<[^>]+>/g, ' ');

  cleaned = decodeHtmlEntities(cleaned)
    .replace(/<[^>]+>/g, ' ')
    .replace(/[ \t]+/g, ' ')
    .replace(/\n[ \t]+/g, '\n')
    .replace(/\n{3,}/g, '\n\n')
    .trim();

  if (cleaned.length > maxLen) {
    return cleaned.slice(0, maxLen).trim() + '...';
  }
  return cleaned;
}

/**
 * Rút trích URL đích trực tiếp nếu contexturl bọc qua forwardurl của Moodle Insights
 */
export function resolveLmsNotificationUrl(notif: LmsPopupNotification): string {
  const fallback = `${LMS_BASE_URL}/message/output/popup/notifications.php`;
  if (!notif.contexturl) return fallback;

  try {
    const parsed = new URL(notif.contexturl);
    const forwardUrl = parsed.searchParams.get('forwardurl');
    if (forwardUrl && /^https?:\/\//i.test(forwardUrl)) {
      return forwardUrl;
    }
    return notif.contexturl;
  } catch {
    return fallback;
  }
}
