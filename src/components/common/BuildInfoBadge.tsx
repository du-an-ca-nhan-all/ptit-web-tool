'use client';

import React, { useEffect, useState } from 'react';
import { Clock, GitCommitHorizontal, Globe } from 'lucide-react';
import {
  formatBuildTimeForViewer,
  getBuildMetadata,
  type FormattedBuildTime,
} from '../../lib/build-info';

interface BuildInfoBadgeProps {
  variant?: 'footer' | 'compact';
  className?: string;
}

const REFRESH_INTERVAL_MS = 60_000;

export default function BuildInfoBadge({
  variant = 'footer',
  className = '',
}: BuildInfoBadgeProps) {
  const metadata = getBuildMetadata();
  const [formatted, setFormatted] = useState<FormattedBuildTime | null>(null);

  useEffect(() => {
    if (!metadata.buildTimeIso) {
      return;
    }

    const updateBuildTime = () => {
      setFormatted(formatBuildTimeForViewer(metadata.buildTimeIso));
    };

    updateBuildTime();
    const timer = window.setInterval(updateBuildTime, REFRESH_INTERVAL_MS);

    return () => {
      window.clearInterval(timer);
    };
  }, [metadata.buildTimeIso]);

  if (!metadata.buildTimeIso) {
    return null;
  }

  const tooltip = formatted
    ? `Build UTC: ${formatted.iso} | Múi giờ của bạn: ${formatted.timeZone} (${formatted.timeZoneOffset})${
        metadata.commitSha ? ` | Commit: ${metadata.commitSha}` : ''
      }`
    : `Build UTC: ${metadata.buildTimeIso}`;

  if (variant === 'compact') {
    return (
      <div
        className={`mt-3 pt-2.5 border-t border-slate-200/70 flex flex-wrap items-center justify-center gap-x-2 gap-y-1 text-[10px] text-slate-500 ${className}`}
        title={tooltip}
      >
        <span className="inline-flex items-center gap-1 font-medium text-slate-600">
          <Clock className="w-3 h-3 text-indigo-500 shrink-0" />
          <span>Build lần cuối:</span>
        </span>
        {formatted ? (
          <>
            <span className="font-mono font-semibold text-slate-700">
              {formatted.fullDateTime}
            </span>
            <span className="inline-flex items-center gap-1 px-1.5 py-0.5 rounded-md bg-slate-200/70 text-slate-600 font-mono">
              <Globe className="w-2.5 h-2.5 shrink-0" />
              {formatted.timeZoneOffset} ({formatted.timeZone})
            </span>
            <span className="text-slate-400">• {formatted.relativeTime}</span>
          </>
        ) : (
          <span className="font-mono text-slate-400">Đang đồng bộ múi giờ...</span>
        )}
        {metadata.commitSha && (
          <span className="inline-flex items-center gap-0.5 font-mono text-slate-400">
            <GitCommitHorizontal className="w-3 h-3 shrink-0" />
            {metadata.commitSha}
          </span>
        )}
      </div>
    );
  }

  return (
    <div
      className={`flex flex-wrap items-center justify-between gap-2 px-3.5 py-2 rounded-2xl bg-white/80 border border-slate-200/80 text-[11px] text-slate-500 shadow-2xs ${className}`}
      title={tooltip}
    >
      <div className="flex flex-wrap items-center gap-x-2 gap-y-1">
        <span className="inline-flex items-center gap-1.5 font-semibold text-slate-600">
          <span className="w-1.5 h-1.5 rounded-full bg-indigo-500 shrink-0" />
          <Clock className="w-3.5 h-3.5 text-indigo-500 shrink-0" />
          <span>Build lần cuối:</span>
        </span>

        {formatted ? (
          <>
            <span className="font-mono font-semibold text-slate-700">
              {formatted.fullDateTime}
            </span>
            <span className="text-slate-400">({formatted.relativeTime})</span>
          </>
        ) : (
          <span className="font-mono text-slate-400">
            Đang đồng bộ theo múi giờ của bạn...
          </span>
        )}
      </div>

      <div className="flex flex-wrap items-center gap-2">
        {formatted && (
          <span className="inline-flex items-center gap-1 px-2 py-0.5 rounded-full bg-slate-100 border border-slate-200/80 font-mono text-[10px] text-slate-600">
            <Globe className="w-3 h-3 text-sky-600 shrink-0" />
            <span>
              {formatted.timeZoneOffset} • {formatted.timeZone}
            </span>
          </span>
        )}

        {metadata.commitSha && (
          <span className="inline-flex items-center gap-1 px-2 py-0.5 rounded-full bg-slate-100 border border-slate-200/80 font-mono text-[10px] text-slate-600">
            <GitCommitHorizontal className="w-3 h-3 text-slate-500 shrink-0" />
            <span>#{metadata.commitSha}</span>
          </span>
        )}

        {metadata.appVersion && (
          <span className="px-2 py-0.5 rounded-full bg-indigo-50 border border-indigo-200/70 font-mono text-[10px] font-semibold text-indigo-700">
            {metadata.appVersion.startsWith('v')
              ? metadata.appVersion
              : `v${metadata.appVersion}`}
          </span>
        )}
      </div>
    </div>
  );
}
