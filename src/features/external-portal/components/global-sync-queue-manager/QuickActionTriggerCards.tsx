'use client';

import React, { useState } from 'react';
import {
  Clock,
  Layers,
  Sparkles,
  Zap,
  BookOpen,
  Calendar,
  GraduationCap,
  Award,
  UserCheck,
  PhoneCall,
  RotateCcw,
  ShieldAlert,
} from 'lucide-react';
import { GlobalNightlySyncConfigValue } from '@/src/lib/globalConfig';
import { GlobalJobType } from '../../types/globalSyncQueue.types';
import type { DefaultPasswordGlobalStats } from '../../hooks/useGlobalSyncQueue';
import { formatTodayExamsJobSummaryText } from '../../utils/todayExamScanWindow';

interface QuickActionTriggerCardsProps {
  config: GlobalNightlySyncConfigValue;
  scannedCourseGroupsCount?: number;
  linkedQldttxAccountsCount?: number;
  defaultPasswordStats?: DefaultPasswordGlobalStats;
  isSubmitting: boolean;
  onEnqueueJob: (options: { jobType: GlobalJobType; forceRescan?: boolean }) => void;
}

interface TriggerJobCardSpec {
  number: string;
  jobType: GlobalJobType;
  portalLabel: string;
  scheduleTime: string;
  title: string;
  description: React.ReactNode;
  buttonLabel: string;
  icon: React.ReactNode;
  cardClass: string;
  badgeClass: string;
  portalBadgeClass: string;
  timeBadgeClass: string;
  buttonClass: string;
}

export function QuickActionTriggerCards({
  config,
  scannedCourseGroupsCount = 0,
  linkedQldttxAccountsCount = 0,
  defaultPasswordStats,
  isSubmitting,
  onEnqueueJob,
}: QuickActionTriggerCardsProps) {
  const [forceRescanClassmates, setForceRescanClassmates] = useState<boolean>(false);
  const [forceRescanDefaultPwd, setForceRescanDefaultPwd] = useState<boolean>(false);
  const classmateIntervalDays = config?.classmateContactsJob?.intervalDays ?? 10;
  const classmateScheduleTime = config?.classmateContactsJob?.scheduleTime || '02:00';
  const defaultPwdIntervalDays = config?.defaultPasswordCheckJob?.intervalDays ?? 50;
  const defaultPwdScheduleTime = config?.defaultPasswordCheckJob?.scheduleTime || '03:00';
  const todayExamsSummaryText = formatTodayExamsJobSummaryText(config?.todayExamsJob);
  const jobCards: TriggerJobCardSpec[] = [
    {
      number: '1',
      jobType: 'SYNC_TIMETABLE',
      portalLabel: 'QLHT',
      scheduleTime: config?.timetableJob?.scheduleTime || '22:00',
      title: 'Job 1: Lịch Học & TKB',
      description: (
        <>
          Kéo TKB học kỳ cho các sinh viên <strong>đã liên kết Cổng QLDTTX (QLHT)</strong>.
        </>
      ),
      buttonLabel: 'Đồng Bộ Lịch Học',
      icon: <Calendar className="w-4 h-4 text-indigo-600 shrink-0" />,
      cardClass: 'bg-gradient-to-br from-indigo-50 to-blue-50/50 border-indigo-100',
      badgeClass: 'bg-indigo-600',
      portalBadgeClass: 'bg-indigo-100 text-indigo-700',
      timeBadgeClass: 'bg-amber-100 text-amber-800',
      buttonClass: 'bg-indigo-600 hover:bg-indigo-700 active:bg-indigo-800',
    },
    {
      number: '2',
      jobType: 'SYNC_GRADES',
      portalLabel: 'QLHT',
      scheduleTime: config?.gradesJob?.scheduleTime || '22:00',
      title: 'Job 2: Điểm QLDTTX',
      description: (
        <>
          Kéo bảng điểm &amp; GPA cho các sinh viên <strong>đã liên kết Cổng QLDTTX (QLHT)</strong>.
        </>
      ),
      buttonLabel: 'Đồng Bộ Điểm QLHT',
      icon: <GraduationCap className="w-4 h-4 text-emerald-600 shrink-0" />,
      cardClass: 'bg-gradient-to-br from-emerald-50 to-teal-50/50 border-emerald-100',
      badgeClass: 'bg-emerald-600',
      portalBadgeClass: 'bg-emerald-100 text-emerald-700',
      timeBadgeClass: 'bg-amber-100 text-amber-800',
      buttonClass: 'bg-emerald-600 hover:bg-emerald-700 active:bg-emerald-800',
    },
    {
      number: '3',
      jobType: 'SYNC_LMS',
      portalLabel: 'LMS',
      scheduleTime: config?.lmsJob?.scheduleTime || '22:00',
      title: 'Job 3: Khóa Học LMS',
      description: (
        <>
          Kéo tiến độ % môn học cho các sinh viên <strong>đã liên kết LMS PTTC1</strong>.
        </>
      ),
      buttonLabel: 'Đồng Bộ LMS',
      icon: <BookOpen className="w-4 h-4 text-purple-600 shrink-0" />,
      cardClass: 'bg-gradient-to-br from-purple-50 to-pink-50/50 border-purple-100',
      badgeClass: 'bg-purple-600',
      portalBadgeClass: 'bg-purple-100 text-purple-700',
      timeBadgeClass: 'bg-amber-100 text-amber-800',
      buttonClass: 'bg-purple-600 hover:bg-purple-700 active:bg-purple-800',
    },
    {
      number: '4',
      jobType: 'SYNC_EXAMS',
      portalLabel: 'QLHT',
      scheduleTime: config?.examsJob?.scheduleTime || '07:00',
      title: 'Job 4: Lịch Thi QLDTTX',
      description: `Đồng bộ lịch thi, phòng thi & báo biến động. ${todayExamsSummaryText}`,
      buttonLabel: 'Đồng Bộ Lịch Thi',
      icon: <Calendar className="w-4 h-4 text-amber-600 shrink-0" />,
      cardClass: 'bg-gradient-to-br from-amber-50 to-orange-50/50 border-amber-200',
      badgeClass: 'bg-amber-600',
      portalBadgeClass: 'bg-amber-100 text-amber-800',
      timeBadgeClass: 'bg-amber-200 text-amber-900',
      buttonClass: 'bg-amber-600 hover:bg-amber-700 active:bg-amber-800',
    },
    {
      number: '5',
      jobType: 'SYNC_SLINK_GRADES',
      portalLabel: 'S-Link',
      scheduleTime: config?.slinkGradesJob?.scheduleTime || '23:00',
      title: 'Job 5: Điểm S-Link',
      description: (
        <>
          Kéo kết quả học tập &amp; bảng điểm cho SV <strong>đã liên kết PTIT S-Link</strong>.
        </>
      ),
      buttonLabel: 'Đồng Bộ S-Link',
      icon: <Award className="w-4 h-4 text-violet-600 shrink-0" />,
      cardClass: 'bg-gradient-to-br from-violet-50 to-purple-50/50 border-violet-200',
      badgeClass: 'bg-violet-600',
      portalBadgeClass: 'bg-violet-100 text-violet-800',
      timeBadgeClass: 'bg-violet-200 text-violet-900',
      buttonClass: 'bg-violet-600 hover:bg-violet-700 active:bg-violet-800',
    },
    {
      number: '6',
      jobType: 'SYNC_PROFILE',
      portalLabel: 'QLHT',
      scheduleTime: config?.profileJob?.scheduleTime || '22:30',
      title: 'Job 6: Hồ Sơ SV QLHT',
      description:
        'Đồng bộ ngày sinh, giới tính, SĐT, CMND, Email 1/2, nơi sinh & quốc tịch từ QLHT.',
      buttonLabel: 'Đồng Bộ Hồ Sơ SV',
      icon: <UserCheck className="w-4 h-4 text-sky-600 shrink-0" />,
      cardClass: 'bg-gradient-to-br from-sky-50 to-cyan-50/50 border-sky-200',
      badgeClass: 'bg-sky-600',
      portalBadgeClass: 'bg-sky-100 text-sky-800',
      timeBadgeClass: 'bg-amber-100 text-amber-800',
      buttonClass: 'bg-sky-600 hover:bg-sky-700 active:bg-sky-800',
    },
  ];

  return (
    <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 xl:grid-cols-4 gap-3 sm:gap-4 mt-4 sm:mt-6 pt-4 sm:pt-6 border-t border-slate-100">
      {jobCards.map((card) => (
        <div
          key={card.jobType}
          className={`p-3.5 sm:p-4 ${card.cardClass} border rounded-2xl flex flex-col justify-between hover:shadow-xs transition-all`}
        >
          <div>
            <div className="flex items-center justify-between mb-2">
              <span
                className={`w-7 h-7 sm:w-8 sm:h-8 rounded-xl ${card.badgeClass} text-white flex items-center justify-center font-bold text-xs shadow-xs`}
              >
                {card.number}
              </span>
              <div className="flex items-center gap-1">
                <span className={`text-[10px] font-bold px-1.5 py-0.5 ${card.portalBadgeClass} rounded-md`}>
                  {card.portalLabel}
                </span>
                <span
                  className={`text-[10px] font-mono font-bold px-1.5 py-0.5 ${card.timeBadgeClass} rounded-md flex items-center gap-0.5`}
                >
                  <Clock className="w-2.5 h-2.5" />
                  {card.scheduleTime}
                </span>
              </div>
            </div>
            <h4 className="text-xs sm:text-sm font-bold text-slate-800 flex items-center gap-1.5">
              {card.icon}
              <span>{card.title}</span>
            </h4>
            <p className="text-[11px] sm:text-xs text-slate-500 mt-1 line-clamp-2">
              {card.description}
            </p>
          </div>
          <button
            type="button"
            onClick={() => onEnqueueJob({ jobType: card.jobType })}
            disabled={isSubmitting}
            className={`mt-3 sm:mt-4 w-full py-2 ${card.buttonClass} text-white text-xs font-bold rounded-xl transition-all flex items-center justify-center gap-1.5 shadow-xs cursor-pointer disabled:opacity-50 active:scale-98`}
          >
            <Zap className="w-3.5 h-3.5" /> {card.buttonLabel}
          </button>
        </div>
      ))}

      {/* JOB 7: STANDALONE CLASSMATE CONTACTS (10-DAY CYCLE, NOT IN SYNC_ALL) */}
      <div className="p-3.5 sm:p-4 bg-gradient-to-br from-teal-50 to-emerald-50/50 border border-teal-200 rounded-2xl flex flex-col justify-between hover:shadow-xs transition-all">
        <div>
          <div className="flex items-center justify-between mb-2 gap-1">
            <span className="w-7 h-7 sm:w-8 sm:h-8 rounded-xl bg-teal-600 text-white flex items-center justify-center font-bold text-xs shadow-xs shrink-0">
              7
            </span>
            <div className="flex items-center gap-1 flex-wrap justify-end">
              <span className="text-[10px] font-bold px-1.5 py-0.5 bg-teal-100 text-teal-800 rounded-md">
                {classmateIntervalDays} ngày/lần
              </span>
              <span className="text-[10px] font-mono font-bold px-1.5 py-0.5 bg-amber-100 text-amber-800 rounded-md flex items-center gap-0.5">
                <Clock className="w-2.5 h-2.5" />
                {classmateScheduleTime}
              </span>
            </div>
          </div>
          <h4 className="text-xs sm:text-sm font-bold text-slate-800 flex items-center gap-1.5">
            <PhoneCall className="w-4 h-4 text-teal-600 shrink-0" />
            <span>Job 7: SĐT &amp; Email TKB</span>
          </h4>
          <p className="text-[11px] sm:text-xs text-slate-500 mt-1 line-clamp-3">
            Quét SĐT &amp; Email TKB từ <strong>TK liên kết QLDT</strong> &amp;{' '}
            <strong>TK dùng MK mặc định</strong>, đồng bộ <strong>Hồ Sơ SV QLHT</strong> (cả 2 nguồn) &amp;{' '}
            <strong>Điểm QLDTTX</strong> (nhóm MK mặc định).
          </p>
          <div className="mt-2 flex flex-wrap items-center justify-between gap-1.5 text-[10px] text-teal-800">
            <span
              className="font-semibold bg-white/80 border border-teal-200 px-2 py-0.5 rounded-md truncate"
              title={`Nguồn quét sẵn sàng: ${linkedQldttxAccountsCount} TK liên kết QLDTTX + ${defaultPasswordStats?.usingDefaultCount ?? 0} SV dùng MK mặc định`}
            >
              {scannedCourseGroupsCount} tổ học · {linkedQldttxAccountsCount} LK +{' '}
              {defaultPasswordStats?.usingDefaultCount ?? 0} MKMĐ
            </span>
            <label className="inline-flex items-center gap-1 cursor-pointer select-none font-semibold text-slate-600 shrink-0">
              <input
                type="checkbox"
                checked={forceRescanClassmates}
                onChange={(e) => setForceRescanClassmates(e.target.checked)}
                className="w-3.5 h-3.5 accent-teal-600 rounded cursor-pointer"
              />
              <span>Quét lại hết</span>
            </label>
          </div>
        </div>
        <button
          type="button"
          onClick={() =>
            onEnqueueJob({
              jobType: 'SYNC_CLASSMATE_CONTACTS',
              forceRescan: forceRescanClassmates,
            })
          }
          disabled={isSubmitting}
          className="mt-3 sm:mt-3.5 w-full py-2 bg-teal-600 hover:bg-teal-700 active:bg-teal-800 text-white text-xs font-bold rounded-xl transition-all flex items-center justify-center gap-1.5 shadow-xs cursor-pointer disabled:opacity-50 active:scale-98"
        >
          {forceRescanClassmates ? (
            <>
              <RotateCcw className="w-3.5 h-3.5" /> Quét Lại Toàn Bộ TKB
            </>
          ) : (
            <>
              <Zap className="w-3.5 h-3.5" /> Quét SĐT &amp; Email TKB
            </>
          )}
        </button>
      </div>

      {/* JOB 8: STANDALONE QLDTTX DEFAULT PASSWORD CHECK (50-DAY CYCLE, NOT IN SYNC_ALL) */}
      <div className="p-3.5 sm:p-4 bg-gradient-to-br from-rose-50 to-orange-50/50 border border-rose-200 rounded-2xl flex flex-col justify-between hover:shadow-xs transition-all">
        <div>
          <div className="flex items-center justify-between mb-2 gap-1">
            <span className="w-7 h-7 sm:w-8 sm:h-8 rounded-xl bg-rose-600 text-white flex items-center justify-center font-bold text-xs shadow-xs shrink-0">
              8
            </span>
            <div className="flex items-center gap-1 flex-wrap justify-end">
              <span className="text-[10px] font-bold px-1.5 py-0.5 bg-rose-100 text-rose-800 rounded-md">
                {defaultPwdIntervalDays} ngày/lần
              </span>
              <span className="text-[10px] font-mono font-bold px-1.5 py-0.5 bg-amber-100 text-amber-800 rounded-md flex items-center gap-0.5">
                <Clock className="w-2.5 h-2.5" />
                {defaultPwdScheduleTime}
              </span>
            </div>
          </div>
          <h4 className="text-xs sm:text-sm font-bold text-slate-800 flex items-center gap-1.5">
            <ShieldAlert className="w-4 h-4 text-rose-600 shrink-0" />
            <span>Job 8: MK Mặc Định QLDTTX</span>
          </h4>
          <p className="text-[11px] sm:text-xs text-slate-500 mt-1 line-clamp-2">
            Kiểm tra SV chưa liên kết cổng QLDTTX dùng MK ngày sinh (ddmmyyyy) &amp; bổ sung hồ sơ trống (bỏ qua SV đã đổi MK).
          </p>
          <div className="mt-2 flex items-center justify-between gap-2 text-[10px] text-rose-800">
            <span className="font-semibold bg-white/80 border border-rose-200 px-2 py-0.5 rounded-md truncate">
              Đã KT: {defaultPasswordStats?.checkedCount ?? 0} · MK mặc định:{' '}
              {defaultPasswordStats?.usingDefaultCount ?? 0}
            </span>
            <label className="inline-flex items-center gap-1 cursor-pointer select-none font-semibold text-slate-600 shrink-0">
              <input
                type="checkbox"
                checked={forceRescanDefaultPwd}
                onChange={(e) => setForceRescanDefaultPwd(e.target.checked)}
                className="w-3.5 h-3.5 accent-rose-600 rounded cursor-pointer"
              />
              <span>KT lại hết</span>
            </label>
          </div>
        </div>
        <button
          type="button"
          onClick={() =>
            onEnqueueJob({
              jobType: 'CHECK_DEFAULT_PASSWORD',
              forceRescan: forceRescanDefaultPwd,
            })
          }
          disabled={isSubmitting}
          className="mt-3 sm:mt-3.5 w-full py-2 bg-rose-600 hover:bg-rose-700 active:bg-rose-800 text-white text-xs font-bold rounded-xl transition-all flex items-center justify-center gap-1.5 shadow-xs cursor-pointer disabled:opacity-50 active:scale-98"
        >
          {forceRescanDefaultPwd ? (
            <>
              <RotateCcw className="w-3.5 h-3.5" /> Kiểm Tra Lại Toàn Bộ
            </>
          ) : (
            <>
              <ShieldAlert className="w-3.5 h-3.5" /> Kiểm Tra MK Mặc Định
            </>
          )}
        </button>
      </div>

      {/* ALL 6 JOBS */}
      <div className="p-3.5 sm:p-4 bg-gradient-to-br from-slate-900 to-indigo-950 text-white border border-slate-800 rounded-2xl flex flex-col justify-between hover:shadow-xs transition-all">
        <div>
          <div className="flex items-center justify-between mb-2">
            <span className="w-7 h-7 sm:w-8 sm:h-8 rounded-xl bg-indigo-500 text-white flex items-center justify-center font-bold text-xs shadow-xs">
              ★
            </span>
            <span className="text-[10px] font-bold px-2 py-0.5 bg-indigo-500/30 text-indigo-200 border border-indigo-400/30 rounded-md">
              Tất Cả 6 Job
            </span>
          </div>
          <h4 className="text-xs sm:text-sm font-bold text-white flex items-center gap-1.5">
            <Layers className="w-4 h-4 text-indigo-400 shrink-0" />
            <span>Đồng Bộ Toàn Diện</span>
          </h4>
          <p className="text-[11px] sm:text-xs text-slate-300 mt-1 line-clamp-2">
            Tự động đồng bộ Lịch học, Điểm QLDTTX, Khóa học LMS, Lịch thi, Điểm S-Link và Hồ sơ SV.
          </p>
        </div>
        <button
          type="button"
          onClick={() => onEnqueueJob({ jobType: 'SYNC_ALL' })}
          disabled={isSubmitting}
          className="mt-3 sm:mt-4 w-full py-2 bg-gradient-to-r from-blue-500 to-indigo-600 hover:from-blue-600 hover:to-indigo-700 active:from-blue-700 active:to-indigo-800 text-white text-xs font-bold rounded-xl transition-all flex items-center justify-center gap-1.5 shadow-xs cursor-pointer disabled:opacity-50 active:scale-98"
        >
          <Sparkles className="w-3.5 h-3.5" /> Kích Hoạt Cả 6 Job
        </button>
      </div>
    </div>
  );
}
