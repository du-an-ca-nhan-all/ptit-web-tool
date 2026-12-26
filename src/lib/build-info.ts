/**
 * Build metadata and viewer-timezone formatting helpers.
 * Build timestamp is stored as UTC ISO-8601 at build time and converted
 * on the client using the viewer's exact browser timezone.
 */

export interface BuildMetadata {
  buildTimeIso: string | null;
  commitSha: string | null;
  appVersion: string | null;
}

export interface FormattedBuildTime {
  iso: string;
  weekday: string;
  dateText: string;
  timeText: string;
  fullDateTime: string;
  shortDateTime: string;
  timeZone: string;
  timeZoneOffset: string;
  relativeTime: string;
}

export interface FormatBuildTimeOptions {
  timeZone?: string;
  locale?: string;
  now?: Date;
}

const DEFAULT_LOCALE = 'vi-VN';

function normalizeEnvValue(value: string | undefined): string | null {
  const trimmed = value?.trim();
  return trimmed ? trimmed : null;
}

export function getBuildMetadata(): BuildMetadata {
  return {
    buildTimeIso: normalizeEnvValue(process.env.NEXT_PUBLIC_BUILD_TIME),
    commitSha: normalizeEnvValue(process.env.NEXT_PUBLIC_BUILD_COMMIT),
    appVersion: normalizeEnvValue(process.env.NEXT_PUBLIC_APP_VERSION),
  };
}

export function formatRelativeBuildAge(buildDate: Date, now: Date = new Date()): string {
  const diffMs = now.getTime() - buildDate.getTime();
  if (diffMs < 0) {
    return 'vừa xong';
  }

  const diffSeconds = Math.floor(diffMs / 1000);
  if (diffSeconds < 60) {
    return 'vừa xong';
  }

  const diffMinutes = Math.floor(diffSeconds / 60);
  if (diffMinutes < 60) {
    return `${diffMinutes} phút trước`;
  }

  const diffHours = Math.floor(diffMinutes / 60);
  if (diffHours < 24) {
    return `${diffHours} giờ trước`;
  }

  const diffDays = Math.floor(diffHours / 24);
  if (diffDays === 1) {
    return 'hôm qua';
  }

  if (diffDays < 30) {
    return `${diffDays} ngày trước`;
  }

  const diffMonths = Math.floor(diffDays / 30);
  if (diffMonths < 12) {
    return `${diffMonths} tháng trước`;
  }

  const diffYears = Math.floor(diffDays / 365);
  return `${diffYears} năm trước`;
}

function resolveViewerTimeZone(explicitTimeZone?: string): string {
  if (explicitTimeZone?.trim()) {
    return explicitTimeZone.trim();
  }

  try {
    return Intl.DateTimeFormat().resolvedOptions().timeZone || 'UTC';
  } catch {
    return 'UTC';
  }
}

function resolveTimeZoneOffsetLabel(date: Date, timeZone: string): string {
  try {
    const parts = new Intl.DateTimeFormat('en-US', {
      timeZone,
      timeZoneName: 'shortOffset',
    }).formatToParts(date);

    const rawOffset = parts.find((part) => part.type === 'timeZoneName')?.value;
    if (!rawOffset) {
      return 'UTC';
    }

    return rawOffset === 'GMT' ? 'GMT+0' : rawOffset;
  } catch {
    return 'UTC';
  }
}

export function formatBuildTimeForViewer(
  buildTimeIso: string | null | undefined,
  options: FormatBuildTimeOptions = {}
): FormattedBuildTime | null {
  if (!buildTimeIso) {
    return null;
  }

  const buildDate = new Date(buildTimeIso);
  if (Number.isNaN(buildDate.getTime())) {
    return null;
  }

  const locale = options.locale ?? DEFAULT_LOCALE;
  const timeZone = resolveViewerTimeZone(options.timeZone);
  const now = options.now ?? new Date();

  const formatter = new Intl.DateTimeFormat(locale, {
    timeZone,
    weekday: 'long',
    day: '2-digit',
    month: '2-digit',
    year: 'numeric',
    hour: '2-digit',
    minute: '2-digit',
    second: '2-digit',
    hourCycle: 'h23',
  });

  const parts = formatter.formatToParts(buildDate);
  const getPart = (type: Intl.DateTimeFormatPartTypes) =>
    parts.find((part) => part.type === type)?.value ?? '';

  const weekday = getPart('weekday');
  const day = getPart('day');
  const month = getPart('month');
  const year = getPart('year');
  const hour = getPart('hour');
  const minute = getPart('minute');
  const second = getPart('second');

  const dateText = `${day}/${month}/${year}`;
  const timeText = `${hour}:${minute}:${second}`;
  const shortTimeText = `${hour}:${minute}`;
  const fullDateTime = weekday
    ? `${weekday}, ${dateText} lúc ${timeText}`
    : `${dateText} lúc ${timeText}`;
  const shortDateTime = `${shortTimeText} • ${dateText}`;
  const timeZoneOffset = resolveTimeZoneOffsetLabel(buildDate, timeZone);
  const relativeTime = formatRelativeBuildAge(buildDate, now);

  return {
    iso: buildDate.toISOString(),
    weekday,
    dateText,
    timeText,
    fullDateTime,
    shortDateTime,
    timeZone,
    timeZoneOffset,
    relativeTime,
  };
}
