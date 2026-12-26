'use client';

import React, { useEffect, useState } from 'react';
import {
  AlertCircle,
  CheckCircle2,
  MinusCircle,
  RefreshCw,
  X,
  XCircle,
} from 'lucide-react';
import { SYNC_TARGET_METADATA } from '../constants/columns';
import type {
  AdminStudentRow,
  AdminStudentSyncTargetResult,
  AdminSyncTarget,
} from '../types/adminStudents.types';

interface StudentSyncModalProps {
  student: AdminStudentRow | null;
  onClose: () => void;
  onSynced: (maSV: string) => void;
}

const ALL_TARGETS: AdminSyncTarget[] = [
  'PROFILE',
  'TIMETABLE',
  'GRADES_QLDT',
  'GRADES_SLINK',
  'LMS',
];

export function StudentSyncModal({ student, onClose, onSynced }: StudentSyncModalProps) {
  const [selected, setSelected] = useState<AdminSyncTarget[]>([]);
  const [isRunning, setIsRunning] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [results, setResults] = useState<AdminStudentSyncTargetResult[] | null>(null);

  useEffect(() => {
    if (!student) return;
    setError(null);
    setResults(null);
    const defaults: AdminSyncTarget[] = [];
    if (student.portals.qldttx.status !== 'NONE') {
      defaults.push('PROFILE', 'TIMETABLE', 'GRADES_QLDT');
    }
    if (student.portals.slink.status !== 'NONE') {
      defaults.push('GRADES_SLINK');
    }
    if (student.portals.lms.status !== 'NONE') {
      defaults.push('LMS');
    }
    setSelected(defaults);
  }, [student]);

  if (!student) return null;

  const toggleTarget = (target: AdminSyncTarget) => {
    setSelected((prev) =>
      prev.includes(target) ? prev.filter((t) => t !== target) : [...prev, target]
    );
  };

  const handleRunSync = async () => {
    if (selected.length === 0) return;
    setIsRunning(true);
    setError(null);
    setResults(null);
    try {
      const res = await fetch(
        `/api/admin/students/${encodeURIComponent(student.maSV)}/sync`,
        {
          method: 'POST',
          headers: { 'Content-Type': 'application/json' },
          body: JSON.stringify({ targets: selected }),
        }
      );
      const data = await res.json();
      if (!res.ok) throw new Error(data.error || 'Đồng bộ dữ liệu thất bại');
      setResults(data.results || []);
      onSynced(student.maSV);
    } catch (err: any) {
      setError(err?.message || 'Lỗi kết nối khi đồng bộ dữ liệu cổng trường');
    } finally {
      setIsRunning(false);
    }
  };

  return (
    <div className="fixed inset-0 z-50 flex items-center justify-center bg-slate-900/50 backdrop-blur-xs p-3 sm:p-4">
      <div className="bg-white rounded-3xl shadow-2xl w-full max-w-xl overflow-hidden border border-slate-200">
        <div className="px-5 py-4 bg-slate-900 text-white flex items-center justify-between">
          <div className="flex items-center gap-2">
            <RefreshCw className={`w-5 h-5 text-sky-300 ${isRunning ? 'animate-spin' : ''}`} />
            <div>
              <h3 className="text-sm font-black">Đồng Bộ Trực Tiếp Cổng Trường</h3>
              <p className="text-[11px] text-slate-300">
                {student.hoTen} ({student.maSV})
              </p>
            </div>
          </div>
          <button
            type="button"
            onClick={onClose}
            disabled={isRunning}
            className="p-1.5 rounded-xl bg-white/10 hover:bg-white/20 disabled:opacity-40 cursor-pointer"
          >
            <X className="w-4 h-4" />
          </button>
        </div>

        <div className="p-5 flex flex-col gap-4 text-xs">
          {error && (
            <div className="p-3 rounded-xl bg-rose-50 border border-rose-200 text-rose-700 font-bold flex items-center gap-2">
              <AlertCircle className="w-4 h-4 shrink-0" />
              <span>{error}</span>
            </div>
          )}

          <div className="flex flex-col gap-2">
            <div className="font-extrabold text-slate-700">
              Chọn các mục cần đồng bộ trực tiếp:
            </div>
            {ALL_TARGETS.map((target) => {
              const meta = SYNC_TARGET_METADATA[target];
              const portalStatus = student.portals[meta.portalKey].status;
              const isLinked = portalStatus !== 'NONE';
              const isChecked = selected.includes(target);

              return (
                <label
                  key={target}
                  className={`flex items-start gap-2.5 p-2.5 rounded-xl border transition-colors cursor-pointer ${
                    isChecked
                      ? 'bg-indigo-50/60 border-indigo-300'
                      : 'bg-slate-50/50 border-slate-200 hover:bg-slate-50'
                  }`}
                >
                  <input
                    type="checkbox"
                    checked={isChecked}
                    disabled={isRunning}
                    onChange={() => toggleTarget(target)}
                    className="mt-0.5 rounded border-slate-300 text-indigo-600"
                  />
                  <div className="flex-1 min-w-0">
                    <div className="flex items-center justify-between gap-2">
                      <span className="font-bold text-slate-800">{meta.label}</span>
                      <span
                        className={`px-1.5 py-0.2 rounded text-[10px] font-bold border ${
                          isLinked
                            ? portalStatus === 'ERROR'
                              ? 'bg-rose-50 text-rose-700 border-rose-200'
                              : 'bg-emerald-50 text-emerald-700 border-emerald-200'
                            : 'bg-slate-100 text-slate-500 border-slate-200'
                        }`}
                      >
                        {isLinked
                          ? portalStatus === 'ERROR'
                            ? 'Đang lỗi'
                            : 'Đã liên kết'
                          : 'Chưa liên kết'}
                      </span>
                    </div>
                    <p className="text-[11px] text-slate-500 mt-0.5">{meta.description}</p>
                  </div>
                </label>
              );
            })}
          </div>

          {results && (
            <div className="rounded-2xl border border-slate-200 bg-slate-50 p-3 flex flex-col gap-2">
              <div className="font-extrabold text-slate-800">Kết quả đồng bộ từng mục</div>
              {results.map((item) => (
                <div
                  key={item.target}
                  className="p-2.5 rounded-xl bg-white border border-slate-200 flex items-start gap-2"
                >
                  {item.status === 'SUCCESS' ? (
                    <CheckCircle2 className="w-4 h-4 text-emerald-600 shrink-0 mt-0.5" />
                  ) : item.status === 'SKIPPED' ? (
                    <MinusCircle className="w-4 h-4 text-amber-500 shrink-0 mt-0.5" />
                  ) : (
                    <XCircle className="w-4 h-4 text-rose-600 shrink-0 mt-0.5" />
                  )}
                  <div className="flex-1 min-w-0">
                    <div className="flex items-center justify-between gap-2">
                      <span className="font-bold text-slate-800">{item.label}</span>
                      <span className="text-[10px] font-mono text-slate-400">
                        {(item.durationMs / 1000).toFixed(1)}s
                      </span>
                    </div>
                    <p className="text-[11px] text-slate-600 mt-0.5">{item.message}</p>
                  </div>
                </div>
              ))}
            </div>
          )}

          <div className="flex items-center justify-end gap-2 pt-2 border-t border-slate-100">
            <button
              type="button"
              onClick={onClose}
              disabled={isRunning}
              className="px-4 py-2 rounded-xl border border-slate-200 bg-white hover:bg-slate-50 font-bold text-slate-600 cursor-pointer"
            >
              Đóng
            </button>
            <button
              type="button"
              onClick={handleRunSync}
              disabled={isRunning || selected.length === 0}
              className="inline-flex items-center gap-1.5 px-4 py-2 rounded-xl bg-sky-600 hover:bg-sky-700 disabled:opacity-50 text-white font-bold cursor-pointer"
            >
              <RefreshCw className={`w-3.5 h-3.5 ${isRunning ? 'animate-spin' : ''}`} />
              <span>{isRunning ? 'Đang đồng bộ...' : `Chạy Đồng Bộ (${selected.length})`}</span>
            </button>
          </div>
        </div>
      </div>
    </div>
  );
}
