import React from 'react';
import { Check, Lock } from 'lucide-react';

interface RoomClassCount {
  className: string;
  count: number;
}

interface ClassSelectorSectionProps {
  roomClasses: RoomClassCount[];
  selectedClass: string;
  isClassLocked?: boolean;
  isOwnClass?: boolean;
  isEditingExisting?: boolean;
  onSelectClass: (className: string) => void;
}

export function ClassSelectorSection({
  roomClasses,
  selectedClass,
  isClassLocked = false,
  isOwnClass = false,
  isEditingExisting = false,
  onSelectClass,
}: ClassSelectorSectionProps) {
  if (isClassLocked && selectedClass) {
    const cleanSelected = selectedClass.trim().toUpperCase();
    const matchedRoomClass = roomClasses.find(
      (c) => (c.className || '').trim().toUpperCase() === cleanSelected
    );
    const inRoomCount = matchedRoomClass?.count ?? 0;

    return (
      <div>
        <label className="block text-xs font-bold text-slate-700 uppercase tracking-wider mb-1.5">
          Lớp Phụ Trách Chuẩn Bị Nước / Hỗ Trợ <span className="text-rose-500">*</span>
        </label>
        <div className="flex items-center justify-between gap-3 p-3 rounded-xl border border-blue-600 bg-blue-50/70 text-blue-900 shadow-2xs">
          <div className="min-w-0">
            <div className="flex items-center gap-1.5 flex-wrap">
              <span className="text-sm font-extrabold">{selectedClass}</span>
              {isOwnClass && (
                <span className="text-[10px] font-bold bg-blue-600 text-white px-1.5 py-0.2 rounded">
                  Lớp bạn
                </span>
              )}
            </div>
            <div className="text-xs text-slate-600 font-medium mt-0.5">
              {inRoomCount} SV trong phòng •{' '}
              {isEditingExisting
                ? 'Chỉ đổi người phụ trách, không chuyển lớp khác'
                : 'Mặc định nhận cho lớp của bạn'}
            </div>
          </div>
          <span
            className="inline-flex items-center gap-1 text-[11px] font-bold text-blue-700 bg-white border border-blue-200 px-2 py-1 rounded-lg shrink-0"
            title={
              isEditingExisting
                ? 'Đổi người thực hiện cho lớp đã nhận, không chuyển sang lớp khác'
                : 'Khi nhận chuẩn bị nước, mặc định nhận cho lớp của bạn và không chuyển sang lớp khác'
            }
          >
            <Lock className="w-3.5 h-3.5" />
            <span>Cố định</span>
          </span>
        </div>
      </div>
    );
  }

  return (
    <div>
      <label className="block text-xs font-bold text-slate-700 uppercase tracking-wider mb-1.5">
        Lớp Phụ Trách Chuẩn Bị Nước / Hỗ Trợ <span className="text-rose-500">*</span>
      </label>
      <div className="grid grid-cols-1 sm:grid-cols-2 gap-2">
        {roomClasses.map((c) => {
          const isSelected = c.className === selectedClass;
          return (
            <button
              key={c.className}
              type="button"
              onClick={() => onSelectClass(c.className)}
              className={`flex items-center justify-between p-3 rounded-xl border text-left transition-all cursor-pointer ${
                isSelected
                  ? 'border-blue-600 bg-blue-50/70 text-blue-900 font-bold shadow-2xs'
                  : 'border-slate-200 hover:border-slate-300 bg-white text-slate-700 font-medium'
              }`}
            >
              <div>
                <div className="text-sm">{c.className}</div>
                <div className="text-xs text-slate-500 font-normal">{c.count} SV trong phòng</div>
              </div>
              {isSelected && <Check className="w-4 h-4 text-blue-600 shrink-0" />}
            </button>
          );
        })}
      </div>
    </div>
  );
}
