'use client';

import React, { useState, useEffect, useCallback, useMemo } from 'react';
import {
  AlertCircle,
  CalendarClock,
  CheckCircle2,
  Coffee,
  Layers,
  RefreshCw,
  Search,
  Send,
  User,
} from 'lucide-react';
import { ExamBatchItem, LoginUser } from '../../../../types';
import { ENVELOPE_ASSIGNMENTS_CHANGED_EVENT } from '../../../../config/envelopeAssignmentConfig';
import { getDutyTimingStatus } from '../../utils/waterSupportUtils';
import {
  DutyFilterMode,
  WaterSupportDutyItem,
  WaterSupportProfile,
} from './types';
import { WaterSupportDutyCard } from './WaterSupportDutyCard';
import MyWaterSupportEnvelopeBanner from './MyWaterSupportEnvelopeBanner';
import { computeEnvelopeBreakdownFromRooms } from '../water-supporters-summary/envelopeCountCalc';

interface MyWaterSupportViewProps {
  currentUser: LoginUser;
  activeBatch?: ExamBatchItem | null;
}

export default function MyWaterSupportView({
  currentUser,
  activeBatch,
}: MyWaterSupportViewProps) {
  const activeBatchCode = activeBatch?.code || '';
  const [student, setStudent] = useState<WaterSupportProfile>({
    maSV: currentUser.username,
    hoTen: currentUser.fullName || currentUser.username,
    maLop: currentUser.lop || '',
    soDienThoai: currentUser.phoneNumber || null,
  });
  const [duties, setDuties] = useState<WaterSupportDutyItem[]>([]);
  const [isLoading, setIsLoading] = useState(true);
  const [errorMsg, setErrorMsg] = useState('');
  const [filterMode, setFilterMode] = useState<DutyFilterMode>('ALL');
  const [searchQuery, setSearchQuery] = useState('');
  const [testReminderType, setTestReminderType] = useState<
    'BEFORE_15M' | 'SAME_DAY_MORNING' | '1_DAY_BEFORE' | 'ALL'
  >('BEFORE_15M');
  const [testingSessionId, setTestingSessionId] = useState<string | null>(null);
  const [testFeedback, setTestFeedback] = useState<{
    type: 'success' | 'error';
    message: string;
  } | null>(null);

  const handleSendTestTelegram = useCallback(
    async (sessionId?: string) => {
      const marker = sessionId || '__HEADER__';
      setTestingSessionId(marker);
      setTestFeedback(null);
      try {
        const res = await fetch('/api/envelope-assignments/my-duties/test-telegram', {
          method: 'POST',
          headers: { 'Content-Type': 'application/json' },
          body: JSON.stringify({
            reminderType: testReminderType,
            sessionId: sessionId || undefined,
            batchCode: activeBatchCode || undefined,
          }),
        });
        const data = await res.json();
        if (!res.ok || !data.success) {
          setTestFeedback({
            type: 'error',
            message: data.error || 'Không thể gửi tin nhắn test Telegram',
          });
          return;
        }
        setTestFeedback({
          type: 'success',
          message: data.message || 'Đã gửi tin nhắn test về Telegram thành công!',
        });
      } catch (err: any) {
        setTestFeedback({
          type: 'error',
          message: err?.message || 'Lỗi kết nối khi gửi tin nhắn test Telegram',
        });
      } finally {
        setTestingSessionId(null);
      }
    },
    [testReminderType, activeBatchCode]
  );

  const fetchMyDuties = useCallback(
    async (signal?: AbortSignal) => {
      if (!activeBatchCode) {
        setDuties([]);
        setErrorMsg('');
        setIsLoading(false);
        return;
      }

      setIsLoading(true);
      setErrorMsg('');
      try {
        const params = new URLSearchParams({ batchCode: activeBatchCode });
        const res = await fetch(
          `/api/envelope-assignments/my-duties?${params.toString()}`,
          {
            cache: 'no-store',
            signal,
          }
        );
        const data = await res.json();
        if (signal?.aborted) return;
        if (!res.ok || !data.success) {
          setErrorMsg(data.error || 'Không thể tải danh sách hỗ trợ nước');
          return;
        }
        if (data.student) setStudent(data.student);
        setDuties(data.duties || []);
      } catch (err: any) {
        if (err?.name === 'AbortError') return;
        setErrorMsg(err?.message || 'Lỗi mạng khi tải danh sách hỗ trợ nước');
      } finally {
        if (!signal?.aborted) {
          setIsLoading(false);
        }
      }
    },
    [currentUser.username, activeBatchCode]
  );

  useEffect(() => {
    let activeController = new AbortController();
    fetchMyDuties(activeController.signal);
    const handleChanged = () => {
      activeController.abort();
      activeController = new AbortController();
      fetchMyDuties(activeController.signal);
    };
    window.addEventListener(ENVELOPE_ASSIGNMENTS_CHANGED_EVENT, handleChanged);
    window.addEventListener('pricing_config_changed', handleChanged);
    return () => {
      activeController.abort();
      window.removeEventListener(ENVELOPE_ASSIGNMENTS_CHANGED_EVENT, handleChanged);
      window.removeEventListener('pricing_config_changed', handleChanged);
    };
  }, [fetchMyDuties]);

  const stats = useMemo(() => {
    let upcoming = 0;
    let past = 0;
    let inRoom = 0;
    for (const d of duties) {
      const timing = getDutyTimingStatus(d.date, d.time);
      if (timing === 'PAST') past++;
      else upcoming++;
      if (d.isUserInRoom) inRoom++;
    }
    return { total: duties.length, upcoming, past, inRoom };
  }, [duties]);

  const filteredDuties = useMemo(() => {
    const q = searchQuery.trim().toLowerCase();
    return duties.filter((d) => {
      const timing = getDutyTimingStatus(d.date, d.time);
      if (filterMode === 'UPCOMING' && timing === 'PAST') return false;
      if (filterMode === 'PAST' && timing !== 'PAST') return false;

      if (!q) return true;
      return (
        d.room.toLowerCase().includes(q) ||
        d.subject.toLowerCase().includes(q) ||
        d.subjectCode.toLowerCase().includes(q) ||
        d.assignedClass.toLowerCase().includes(q) ||
        d.date.toLowerCase().includes(q) ||
        (d.note || '').toLowerCase().includes(q) ||
        d.claimedByName.toLowerCase().includes(q)
      );
    });
  }, [duties, filterMode, searchQuery]);

  const allDutiesEnvelopeSummary = useMemo(
    () => computeEnvelopeBreakdownFromRooms(duties),
    [duties]
  );

  const displayedEnvelopeSummary = useMemo(
    () => computeEnvelopeBreakdownFromRooms(filteredDuties),
    [filteredDuties]
  );

  const filterContextLabel = useMemo(() => {
    const parts: string[] = [];
    if (filterMode === 'UPCOMING') parts.push('Hôm nay & Sắp tới');
    else if (filterMode === 'PAST') parts.push('Đã qua');
    if (searchQuery.trim()) parts.push(`Tìm "${searchQuery.trim()}"`);
    return parts.length > 0 ? `Đang lọc: ${parts.join(' • ')}` : null;
  }, [filterMode, searchQuery]);

  return (
    <div className="p-3 sm:p-4 md:p-8 max-w-6xl mx-auto w-full space-y-4 sm:space-y-6 animate-in fade-in slide-in-from-bottom-4 duration-300">
      {/* Header Card */}
      <div className="bg-gradient-to-r from-slate-900 via-cyan-950 to-slate-900 text-white rounded-2xl sm:rounded-3xl p-4 sm:p-6 border border-slate-800 shadow-xl flex flex-col sm:flex-row items-start sm:items-center justify-between gap-4">
        <div className="flex items-start gap-3">
          <div className="p-2.5 sm:p-3 rounded-2xl bg-cyan-500/20 border border-cyan-400/30 text-cyan-300 shrink-0">
            <Coffee className="w-6 h-6" />
          </div>
          <div>
            <h1 className="text-lg sm:text-xl font-black tracking-tight text-white">
              Lịch Hỗ Trợ Nước Uống Phòng Thi
            </h1>
            <p className="text-xs sm:text-sm text-cyan-100/80 mt-0.5 flex flex-wrap items-center gap-x-2 gap-y-0.5">
              <span className="inline-flex items-center gap-1 font-bold text-white">
                <User className="w-3.5 h-3.5 text-cyan-300" />
                {student.hoTen}
              </span>
              <span className="font-mono text-cyan-200">({student.maSV})</span>
              {student.maLop && (
                <span className="px-2 py-0.2 bg-white/10 rounded-full text-[11px] font-bold text-cyan-100 border border-white/15">
                  Lớp {student.maLop}
                </span>
              )}
              {activeBatch && (
                <span className="inline-flex items-center gap-1 px-2 py-0.2 bg-cyan-500/20 rounded-full text-[11px] font-bold text-cyan-100 border border-cyan-400/30">
                  <Layers className="w-3 h-3 text-cyan-300" />
                  {activeBatch.name}
                </span>
              )}
            </p>
          </div>
        </div>

        <div className="flex flex-wrap items-center gap-2 shrink-0">
          <div className="flex items-center rounded-xl bg-white/10 border border-white/20 overflow-hidden">
            <select
              value={testReminderType}
              onChange={(e) => setTestReminderType(e.target.value as any)}
              disabled={testingSessionId !== null}
              aria-label="Chọn mốc test Telegram"
              className="bg-transparent text-cyan-100 text-xs font-semibold px-2.5 py-2 outline-none cursor-pointer"
            >
              <option value="BEFORE_15M" className="text-slate-900">
                Mốc 15 phút
              </option>
              <option value="SAME_DAY_MORNING" className="text-slate-900">
                Mốc đầu ngày
              </option>
              <option value="1_DAY_BEFORE" className="text-slate-900">
                Mốc trước 1 ngày
              </option>
              <option value="ALL" className="text-slate-900">
                Test cả 3 mốc
              </option>
            </select>
            <button
              type="button"
              onClick={() => handleSendTestTelegram()}
              disabled={testingSessionId !== null}
              className="px-3 py-2 bg-cyan-500 hover:bg-cyan-400 text-slate-950 text-xs font-black flex items-center gap-1.5 transition-colors cursor-pointer disabled:opacity-50"
              title="Gửi tin nhắn test định dạng nhắc hỗ trợ nước về Telegram của bạn"
            >
              {testingSessionId === '__HEADER__' ? (
                <RefreshCw className="w-3.5 h-3.5 animate-spin" />
              ) : (
                <Send className="w-3.5 h-3.5" />
              )}
              <span>{testingSessionId === '__HEADER__' ? 'Đang gửi...' : 'Test Telegram'}</span>
            </button>
          </div>

          <button
            type="button"
            onClick={() => fetchMyDuties()}
            disabled={isLoading || !activeBatchCode}
            className="px-3.5 py-2 rounded-xl bg-white/10 hover:bg-white/20 text-white border border-white/20 text-xs font-bold flex items-center gap-1.5 transition-colors cursor-pointer disabled:opacity-50"
          >
            <RefreshCw className={`w-3.5 h-3.5 ${isLoading ? 'animate-spin' : ''}`} />
            <span>{isLoading ? 'Đang tải...' : 'Làm mới'}</span>
          </button>
        </div>
      </div>

      {/* Telegram Test Feedback */}
      {testFeedback && (
        <div
          className={`p-3.5 rounded-2xl border text-xs font-bold flex items-center justify-between gap-2 animate-in fade-in ${
            testFeedback.type === 'success'
              ? 'bg-emerald-50 border-emerald-200 text-emerald-800'
              : 'bg-rose-50 border-rose-200 text-rose-700'
          }`}
        >
          <div className="flex items-center gap-2">
            {testFeedback.type === 'success' ? (
              <CheckCircle2 className="w-4 h-4 text-emerald-600 shrink-0" />
            ) : (
              <AlertCircle className="w-4 h-4 text-rose-600 shrink-0" />
            )}
            <span>{testFeedback.message}</span>
          </div>
          <button
            type="button"
            onClick={() => setTestFeedback(null)}
            className="text-[11px] opacity-70 hover:opacity-100 px-2 py-0.5 cursor-pointer"
          >
            Đóng
          </button>
        </div>
      )}

      {/* KPI Summary */}
      <div className="grid grid-cols-2 sm:grid-cols-4 gap-2.5 sm:gap-4">
        <div className="bg-white rounded-2xl p-3.5 sm:p-4 border border-slate-200 shadow-2xs">
          <div className="text-[10px] sm:text-[11px] font-bold uppercase tracking-wider text-slate-400">
            Tổng Phòng Hỗ Trợ
          </div>
          <div className="text-xl sm:text-2xl font-black text-cyan-700 mt-1">
            {stats.total} <span className="text-xs font-normal text-slate-400">phòng</span>
          </div>
        </div>

        <div className="bg-white rounded-2xl p-3.5 sm:p-4 border border-slate-200 shadow-2xs">
          <div className="text-[10px] sm:text-[11px] font-bold uppercase tracking-wider text-slate-400">
            Hôm Nay & Sắp Tới
          </div>
          <div className="text-xl sm:text-2xl font-black text-emerald-700 mt-1 flex items-center gap-1.5">
            <CalendarClock className="w-5 h-5 text-emerald-500" />
            <span>{stats.upcoming}</span>
          </div>
        </div>

        <div className="bg-white rounded-2xl p-3.5 sm:p-4 border border-slate-200 shadow-2xs">
          <div className="text-[10px] sm:text-[11px] font-bold uppercase tracking-wider text-slate-400">
            Đã Qua
          </div>
          <div className="text-xl sm:text-2xl font-black text-slate-600 mt-1 flex items-center gap-1.5">
            <CheckCircle2 className="w-5 h-5 text-slate-400" />
            <span>{stats.past}</span>
          </div>
        </div>

        <div className="bg-white rounded-2xl p-3.5 sm:p-4 border border-slate-200 shadow-2xs">
          <div className="text-[10px] sm:text-[11px] font-bold uppercase tracking-wider text-slate-400">
            Thi Cùng Phòng
          </div>
          <div className="text-xl sm:text-2xl font-black text-amber-600 mt-1">
            {stats.inRoom} <span className="text-xs font-normal text-slate-400">phòng</span>
          </div>
        </div>
      </div>

      {/* Filter & Search Bar */}
      <div className="bg-white rounded-2xl p-3 sm:p-4 border border-slate-200 shadow-2xs flex flex-col sm:flex-row items-stretch sm:items-center justify-between gap-3">
        <div className="flex items-center gap-1.5 flex-wrap">
          {(
            [
              { id: 'ALL', label: `Tất cả (${stats.total})` },
              { id: 'UPCOMING', label: `Hôm nay & Sắp tới (${stats.upcoming})` },
              { id: 'PAST', label: `Đã qua (${stats.past})` },
            ] as { id: DutyFilterMode; label: string }[]
          ).map((tab) => (
            <button
              key={tab.id}
              type="button"
              onClick={() => setFilterMode(tab.id)}
              className={`px-3 py-1.5 rounded-xl text-xs font-bold transition-colors cursor-pointer ${
                filterMode === tab.id
                  ? 'bg-cyan-600 text-white shadow-xs'
                  : 'bg-slate-100 text-slate-600 hover:bg-slate-200'
              }`}
            >
              {tab.label}
            </button>
          ))}
        </div>

        <div className="relative sm:w-72">
          <Search className="w-4 h-4 text-slate-400 absolute left-3 top-1/2 -translate-y-1/2" />
          <input
            type="text"
            value={searchQuery}
            onChange={(e) => setSearchQuery(e.target.value)}
            placeholder="Tìm phòng thi, môn, lớp, ghi chú..."
            className="w-full pl-9 pr-3 py-1.5 text-xs bg-slate-50 border border-slate-200 rounded-xl outline-none focus:ring-2 focus:ring-cyan-500 focus:bg-white"
          />
        </div>
      </div>

      {/* Personal Envelope Breakdown Banner */}
      {!isLoading && duties.length > 0 && (
        <MyWaterSupportEnvelopeBanner
          displayedSummary={displayedEnvelopeSummary}
          allSummary={allDutiesEnvelopeSummary}
          displayedRoomsCount={filteredDuties.length}
          allRoomsCount={duties.length}
          filterContextLabel={filterContextLabel}
        />
      )}

      {/* Error State */}
      {errorMsg && (
        <div className="p-4 bg-rose-50 border border-rose-200 rounded-2xl text-rose-700 text-xs font-bold flex items-center gap-2">
          <AlertCircle className="w-4 h-4 shrink-0" />
          <span>{errorMsg}</span>
        </div>
      )}

      {/* Loading / Empty / List */}
      {isLoading ? (
        <div className="py-16 flex flex-col items-center justify-center gap-3 text-slate-500">
          <div className="w-8 h-8 border-4 border-cyan-500 border-t-transparent rounded-full animate-spin" />
          <p className="text-xs font-medium">Đang tải danh sách phòng hỗ trợ nước...</p>
        </div>
      ) : filteredDuties.length === 0 ? (
        <div className="bg-white rounded-2xl border border-slate-200 p-10 text-center space-y-2">
          <Coffee className="w-10 h-10 text-slate-300 mx-auto" />
          <p className="text-sm font-bold text-slate-700">
            {!activeBatchCode
              ? 'Hiện chưa có đợt thi nào đang mở'
              : duties.length === 0
              ? `Bạn hiện chưa có phân công hỗ trợ nước phòng thi nào trong đợt thi "${activeBatch?.name || activeBatchCode}"`
              : 'Không tìm thấy phòng hỗ trợ phù hợp với bộ lọc'}
          </p>
          <p className="text-xs text-slate-400">
            Khi Lớp trưởng phân công hỗ trợ nước uống cho phòng thi, danh sách chi tiết sẽ tự động hiển thị tại đây.
          </p>
        </div>
      ) : (
        <div className="space-y-3.5">
          {filteredDuties.map((duty) => (
            <WaterSupportDutyCard
              key={duty.sessionId}
              duty={duty}
              student={student}
              onTestTelegram={() => handleSendTestTelegram(duty.sessionId)}
              isTestingTelegram={testingSessionId === duty.sessionId}
              isAnyTesting={testingSessionId !== null}
            />
          ))}
        </div>
      )}
    </div>
  );
}
