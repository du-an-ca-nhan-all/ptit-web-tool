'use client';

import React, { useEffect, useState } from 'react';
import { Award, BookOpen, CheckCircle2, Clock, RefreshCw, X, XCircle } from 'lucide-react';
import type { StudentGradesResult } from '@/src/features/external-portal/server/student-grades-server-service/types';

interface StudentQldttxGradesModalProps {
  isOpen: boolean;
  maSV: string;
  hoTen: string;
  onClose: () => void;
}

function fmtDateTime(iso?: string | null): string {
  if (!iso) return '—';
  const d = new Date(iso);
  if (Number.isNaN(d.getTime())) return '—';
  return d.toLocaleString('vi-VN', {
    day: '2-digit',
    month: '2-digit',
    year: 'numeric',
    hour: '2-digit',
    minute: '2-digit',
  });
}

export function StudentQldttxGradesModal({
  isOpen,
  maSV,
  hoTen,
  onClose,
}: StudentQldttxGradesModalProps) {
  const [isLoading, setIsLoading] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [grades, setGrades] = useState<StudentGradesResult | null>(null);

  useEffect(() => {
    if (!isOpen || !maSV) return;
    let cancelled = false;

    const load = async () => {
      setIsLoading(true);
      setError(null);
      try {
        const res = await fetch(
          `/api/student/grades?targetUsername=${encodeURIComponent(maSV)}&source=qldttx`
        );
        const json = await res.json();
        if (cancelled) return;
        if (res.ok && json?.success) {
          setGrades(json);
        } else {
          setGrades(null);
          setError(json?.error || 'Không thể tải bảng điểm chi tiết QLDTTX.');
        }
      } catch {
        if (!cancelled) {
          setGrades(null);
          setError('Lỗi kết nối khi tải bảng điểm chi tiết QLDTTX.');
        }
      } finally {
        if (!cancelled) setIsLoading(false);
      }
    };

    load();
    return () => {
      cancelled = true;
    };
  }, [isOpen, maSV]);

  if (!isOpen) return null;

  return (
    <div
      className="fixed inset-0 z-[70] flex items-center justify-center bg-slate-900/50 backdrop-blur-xs p-3 sm:p-6"
      onClick={onClose}
    >
      <div
        className="w-full max-w-4xl max-h-[90vh] bg-white rounded-3xl shadow-2xl border border-slate-200 flex flex-col overflow-hidden"
        onClick={(e) => e.stopPropagation()}
      >
        <div className="px-5 py-4 border-b border-slate-200 bg-gradient-to-r from-indigo-50/80 to-sky-50/70 flex items-center justify-between gap-3">
          <div className="min-w-0">
            <div className="flex items-center gap-2 flex-wrap">
              <Award className="w-4 h-4 text-indigo-600 shrink-0" />
              <h3 className="text-sm sm:text-base font-black text-slate-900 truncate">
                Bảng Điểm QLDTTX Chi Tiết — {hoTen}
              </h3>
              <span className="px-2 py-0.5 rounded-md bg-indigo-100 text-indigo-700 font-mono text-[11px] font-bold">
                {maSV}
              </span>
            </div>
            {grades && (
              <div className="flex items-center gap-2 flex-wrap mt-1 text-[11px] text-slate-500">
                <span className="inline-flex items-center gap-1">
                  <Clock className="w-3 h-3" />
                  Cập nhật: <strong className="text-slate-700">{fmtDateTime(grades.lastSyncAt)}</strong>
                </span>
                {!grades.hasLinkedAccount && (
                  <span className="px-2 py-0.5 rounded-full bg-amber-100 text-amber-800 border border-amber-200 font-bold text-[10px]">
                    Chưa liên kết cổng QLDTTX (Chỉ hiển thị cho Quản trị viên)
                  </span>
                )}
              </div>
            )}
          </div>
          <button
            type="button"
            onClick={onClose}
            className="p-2 rounded-xl hover:bg-white/80 text-slate-500 hover:text-slate-800 cursor-pointer shrink-0"
            aria-label="Đóng bảng điểm chi tiết"
          >
            <X className="w-4 h-4" />
          </button>
        </div>

        <div className="flex-1 overflow-y-auto p-4 sm:p-5 space-y-4">
          {isLoading ? (
            <div className="py-12 flex flex-col items-center justify-center gap-2 text-slate-500 text-xs">
              <RefreshCw className="w-5 h-5 animate-spin text-indigo-600" />
              <span>Đang tải bảng điểm chi tiết từ hệ thống...</span>
            </div>
          ) : error ? (
            <div className="p-4 rounded-2xl bg-rose-50 border border-rose-200 text-rose-700 text-xs font-medium">
              {error}
            </div>
          ) : grades ? (
            <>
              <div className="grid grid-cols-2 sm:grid-cols-4 gap-2.5">
                <div className="p-3 rounded-2xl bg-indigo-50/70 border border-indigo-100">
                  <div className="text-[10px] font-bold uppercase text-indigo-600">GPA Hệ 4 / Hệ 10</div>
                  <div className="text-base font-black text-indigo-900 mt-0.5 font-mono">
                    {grades.summary.gpa4 !== null ? grades.summary.gpa4.toFixed(2) : '—'}
                    <span className="text-xs font-semibold text-indigo-500 ml-1">
                      / {grades.summary.gpa10 !== null ? grades.summary.gpa10.toFixed(2) : '—'}
                    </span>
                  </div>
                </div>
                <div className="p-3 rounded-2xl bg-emerald-50/70 border border-emerald-100">
                  <div className="text-[10px] font-bold uppercase text-emerald-600">Tín chỉ tích lũy / Đạt</div>
                  <div className="text-base font-black text-emerald-900 mt-0.5 font-mono">
                    {grades.summary.totalCreditsAccumulated}
                    <span className="text-xs font-semibold text-emerald-600 ml-1">
                      / {grades.summary.totalPassedCredits} TC
                    </span>
                  </div>
                </div>
                <div className="p-3 rounded-2xl bg-sky-50/70 border border-sky-100">
                  <div className="text-[10px] font-bold uppercase text-sky-600">Xếp loại</div>
                  <div className="text-sm font-extrabold text-sky-900 mt-1">
                    {grades.summary.classification || 'Chưa xếp loại'}
                  </div>
                </div>
                <div className="p-3 rounded-2xl bg-slate-50 border border-slate-200">
                  <div className="text-[10px] font-bold uppercase text-slate-500">Môn Đạt / Chưa đạt / Đang học</div>
                  <div className="text-sm font-extrabold text-slate-800 mt-1 font-mono">
                    <span className="text-emerald-700">{grades.summary.totalPassedSubjects}</span>
                    {' / '}
                    <span className="text-rose-600">{grades.summary.totalFailedSubjects}</span>
                    {' / '}
                    <span className="text-amber-600">{grades.summary.totalInProgressSubjects}</span>
                  </div>
                </div>
              </div>

              {grades.semesters.length === 0 ? (
                <div className="p-6 rounded-2xl bg-slate-50 border border-slate-200 text-center text-xs text-slate-500">
                  Sinh viên chưa có môn học hoặc điểm chi tiết nào trên cổng QLDTTX.
                </div>
              ) : (
                <div className="space-y-4">
                  {grades.semesters.map((sem) => (
                    <div key={sem.semesterId} className="rounded-2xl border border-slate-200 overflow-hidden">
                      <div className="px-4 py-2.5 bg-slate-50 border-b border-slate-200 flex items-center justify-between gap-2 flex-wrap">
                        <div className="flex items-center gap-2 text-xs font-extrabold text-slate-800">
                          <BookOpen className="w-3.5 h-3.5 text-indigo-600" />
                          <span>{sem.semesterName || `Học kỳ ${sem.semesterId}`}</span>
                        </div>
                        <div className="text-[11px] font-mono text-slate-600 flex items-center gap-3">
                          <span>
                            GPA HK4: <strong>{sem.gpa4Semester !== null ? sem.gpa4Semester.toFixed(2) : '—'}</strong>
                          </span>
                          <span>
                            GPA HK10: <strong>{sem.gpa10Semester !== null ? sem.gpa10Semester.toFixed(2) : '—'}</strong>
                          </span>
                          <span>
                            Đạt: <strong>{sem.creditsPassedSemester} TC</strong>
                          </span>
                        </div>
                      </div>
                      <div className="overflow-x-auto">
                        <table className="w-full text-left border-collapse text-xs">
                          <thead>
                            <tr className="bg-white border-b border-slate-100 text-[10px] font-bold uppercase text-slate-400">
                              <th className="py-2 px-3">Mã MH</th>
                              <th className="py-2 px-3">Tên Môn Học</th>
                              <th className="py-2 px-2 text-center">TC</th>
                              <th className="py-2 px-2 text-center">Thành phần</th>
                              <th className="py-2 px-2 text-center">TK (10)</th>
                              <th className="py-2 px-2 text-center">TK (4)</th>
                              <th className="py-2 px-2 text-center">Chữ</th>
                              <th className="py-2 px-3 text-right">KQ</th>
                            </tr>
                          </thead>
                          <tbody className="divide-y divide-slate-100">
                            {sem.courses.map((c) => (
                              <tr key={c.id} className="hover:bg-slate-50/70">
                                <td className="py-2 px-3 font-mono font-bold text-slate-700 whitespace-nowrap">
                                  {c.subjectCode}
                                </td>
                                <td className="py-2 px-3 font-medium text-slate-800">{c.subjectName}</td>
                                <td className="py-2 px-2 text-center font-mono text-slate-600">{c.credits}</td>
                                <td className="py-2 px-2 text-center text-[11px] text-slate-500">
                                  {c.components && c.components.length > 0
                                    ? c.components
                                        .map((comp) => `${comp.code}: ${comp.score ?? '—'}`)
                                        .join(' · ')
                                    : '—'}
                                </td>
                                <td className="py-2 px-2 text-center font-mono font-semibold text-slate-800">
                                  {c.finalScore10 !== null ? c.finalScore10.toFixed(1) : '—'}
                                </td>
                                <td className="py-2 px-2 text-center font-mono font-semibold text-indigo-700">
                                  {c.finalScore4 !== null ? c.finalScore4.toFixed(2) : '—'}
                                </td>
                                <td className="py-2 px-2 text-center font-mono font-bold text-slate-700">
                                  {c.letterGrade || '—'}
                                </td>
                                <td className="py-2 px-3 text-right">
                                  {c.isPassed === true ? (
                                    <span className="inline-flex items-center gap-0.5 text-emerald-700 font-bold text-[11px]">
                                      <CheckCircle2 className="w-3.5 h-3.5" /> Đạt
                                    </span>
                                  ) : c.isPassed === false ? (
                                    <span className="inline-flex items-center gap-0.5 text-rose-600 font-bold text-[11px]">
                                      <XCircle className="w-3.5 h-3.5" /> Chưa đạt
                                    </span>
                                  ) : (
                                    <span className="text-amber-600 font-semibold text-[11px]">Đang học</span>
                                  )}
                                </td>
                              </tr>
                            ))}
                          </tbody>
                        </table>
                      </div>
                    </div>
                  ))}
                </div>
              )}
            </>
          ) : null}
        </div>
      </div>
    </div>
  );
}
