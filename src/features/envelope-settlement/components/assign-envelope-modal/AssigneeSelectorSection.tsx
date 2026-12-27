import React from 'react';
import { User, Users, Check, Search, UserCheck } from 'lucide-react';
import { LoginUser } from '../../../../types';
import { AssigneeType, ClassStudentOption } from './types';

interface AssigneeSelectorSectionProps {
  selectedClass: string;
  assigneeType: AssigneeType;
  onChangeAssigneeType: (type: AssigneeType) => void;
  classMonitor: LoginUser | null;
  assistantStudentId: string;
  onChangeAssistantStudentId: (value: string) => void;
  assistantStudentName: string;
  onChangeAssistantStudentName: (value: string) => void;
  studentSearch: string;
  onChangeStudentSearch: (value: string) => void;
  inRoomOwnClassStudents: ClassStudentOption[];
  inRoomOtherClassStudents: ClassStudentOption[];
  isLoadingStudents?: boolean;
}

export function AssigneeSelectorSection({
  selectedClass,
  assigneeType,
  onChangeAssigneeType,
  classMonitor,
  assistantStudentId,
  onChangeAssistantStudentId,
  assistantStudentName,
  onChangeAssistantStudentName,
  studentSearch,
  onChangeStudentSearch,
  inRoomOwnClassStudents,
  inRoomOtherClassStudents,
  isLoadingStudents = false,
}: AssigneeSelectorSectionProps) {
  const totalFiltered = inRoomOwnClassStudents.length + inRoomOtherClassStudents.length;

  const renderStudentRow = (s: ClassStudentOption) => {
    const isSelected = assistantStudentId.trim().toUpperCase() === s.maSV.trim().toUpperCase();
    return (
      <button
        key={s.maSV}
        type="button"
        onClick={() => {
          onChangeAssistantStudentId(s.maSV);
          onChangeAssistantStudentName(s.name);
        }}
        className={`w-full p-2 text-left flex items-center justify-between text-xs transition-colors cursor-pointer ${
          isSelected ? 'bg-indigo-50 text-indigo-900 font-bold' : 'hover:bg-slate-50 text-slate-700'
        }`}
      >
        <div className="flex items-center gap-2 min-w-0">
          <span className="font-semibold truncate">{s.name}</span>
          {s.name !== s.maSV && (
            <span className="text-[11px] text-slate-400 font-mono shrink-0">({s.maSV})</span>
          )}
          {s.isOwnClass ? (
            <span className="text-[10px] font-bold bg-blue-100 text-blue-800 px-1.5 py-0.2 rounded shrink-0">
              Lớp bạn
            </span>
          ) : s.className ? (
            <span className="text-[10px] font-bold bg-slate-100 text-slate-600 border border-slate-200 px-1.5 py-0.2 rounded shrink-0">
              {s.className}
            </span>
          ) : null}
        </div>
        {isSelected && <Check className="w-3.5 h-3.5 text-indigo-600 shrink-0" />}
      </button>
    );
  };

  return (
    <div>
      <label className="block text-xs font-bold text-slate-700 uppercase tracking-wider mb-1.5">
        Người Trực Tiếp Chuẩn Bị / Mua Nước <span className="text-rose-500">*</span>
      </label>

      <div className="grid grid-cols-2 gap-2 mb-3">
        <button
          type="button"
          onClick={() => onChangeAssigneeType('MONITOR')}
          className={`flex items-center gap-2 p-2.5 rounded-xl border text-xs font-bold transition-all cursor-pointer ${
            assigneeType === 'MONITOR'
              ? 'border-emerald-600 bg-emerald-50 text-emerald-900 shadow-2xs'
              : 'border-slate-200 bg-white text-slate-600 hover:border-slate-300'
          }`}
        >
          <UserCheck className="w-4 h-4 text-emerald-600 shrink-0" />
          <span>Lớp trưởng (Mặc định)</span>
        </button>

        <button
          type="button"
          onClick={() => onChangeAssigneeType('ASSISTANT')}
          className={`flex items-center gap-2 p-2.5 rounded-xl border text-xs font-bold transition-all cursor-pointer ${
            assigneeType === 'ASSISTANT'
              ? 'border-indigo-600 bg-indigo-50 text-indigo-900 shadow-2xs'
              : 'border-slate-200 bg-white text-slate-600 hover:border-slate-300'
          }`}
        >
          <Users className="w-4 h-4 text-indigo-600 shrink-0" />
          <span>Gán SV hỗ trợ mua nước</span>
        </button>
      </div>

      {/* If Monitor option selected */}
      {assigneeType === 'MONITOR' && (
        <div className="p-3 bg-emerald-50/60 border border-emerald-200/80 rounded-xl flex items-center gap-2.5 text-xs text-emerald-900">
          <User className="w-4 h-4 text-emerald-600 shrink-0" />
          <div>
            <p className="font-bold">
              Lớp trưởng: {classMonitor?.fullName || classMonitor?.username || 'Chưa đăng ký tài khoản'}
            </p>
            <p className="text-[11px] text-emerald-700 opacity-90 mt-0.5">
              Lớp trưởng sẽ đại diện trực tiếp chuẩn bị nước uống và hỗ trợ cho phòng thi này.
            </p>
          </div>
        </div>
      )}

      {/* If Assistant Student option selected */}
      {assigneeType === 'ASSISTANT' && (
        <div className="space-y-2.5 p-3.5 bg-indigo-50/40 border border-indigo-100 rounded-xl">
          <div className="flex items-center justify-between gap-2 flex-wrap">
            <span className="text-xs font-bold text-indigo-900">
              Chọn sinh viên thi phòng này để hỗ trợ mua nước:
            </span>
            {assistantStudentId && (
              <span className="text-xs font-bold text-indigo-700 bg-indigo-100 px-2 py-0.5 rounded-md">
                Đã chọn: {assistantStudentName || assistantStudentId}
              </span>
            )}
          </div>

          {/* Search input */}
          <div className="relative">
            <Search className="w-3.5 h-3.5 absolute left-2.5 top-1/2 -translate-y-1/2 text-slate-400" />
            <input
              type="text"
              value={studentSearch}
              onChange={(e) => onChangeStudentSearch(e.target.value)}
              placeholder="Tìm theo tên, mã SV hoặc lớp..."
              className="w-full pl-8 pr-3 py-1.5 text-xs bg-white border border-slate-200 rounded-lg outline-none focus:border-indigo-500 font-medium"
            />
          </div>

          {/* 2-section Student list picker (only students in THIS exam room) */}
          <div className="max-h-56 overflow-y-auto border border-slate-200 rounded-lg bg-white divide-y divide-slate-100">
            {isLoadingStudents ? (
              <div className="p-3 text-center text-xs text-slate-400">
                Đang tải danh sách sinh viên trong phòng...
              </div>
            ) : totalFiltered === 0 ? (
              <div className="p-3 text-center text-xs text-slate-400">
                Không tìm thấy sinh viên phù hợp trong phòng thi này
              </div>
            ) : (
              <>
                {/* Phần 1: SV lớp mình có thi phòng này */}
                {(inRoomOwnClassStudents.length > 0 || !studentSearch.trim()) && (
                  <div>
                    <div className="sticky top-0 z-10 px-2.5 py-1.5 bg-blue-50 border-b border-blue-200/80 flex items-center justify-between text-[11px] font-extrabold text-blue-900">
                      <span>Phần 1: SV lớp {selectedClass} thi phòng này</span>
                      <span className="px-1.5 py-0.2 rounded bg-blue-200/80 text-blue-950 text-[10px]">
                        {inRoomOwnClassStudents.length}
                      </span>
                    </div>
                    {inRoomOwnClassStudents.length > 0 ? (
                      <div className="divide-y divide-slate-100">
                        {inRoomOwnClassStudents.map(renderStudentRow)}
                      </div>
                    ) : (
                      <div className="px-3 py-2 text-[11px] text-slate-400 italic">
                        Không có sinh viên nào của lớp {selectedClass} thi phòng này.
                      </div>
                    )}
                  </div>
                )}

                {/* Phần 2: Chỉ hiển thị nếu có SV lớp khác thi trong phòng này */}
                {inRoomOtherClassStudents.length > 0 && (
                  <div>
                    <div className="sticky top-0 z-10 px-2.5 py-1.5 bg-slate-100 border-y border-slate-200 flex items-center justify-between text-[11px] font-extrabold text-slate-700">
                      <span>Phần 2: SV lớp khác thi phòng này</span>
                      <span className="px-1.5 py-0.2 rounded bg-slate-200 text-slate-700 text-[10px]">
                        {inRoomOtherClassStudents.length}
                      </span>
                    </div>
                    <div className="divide-y divide-slate-100">
                      {inRoomOtherClassStudents.map(renderStudentRow)}
                    </div>
                  </div>
                )}
              </>
            )}
          </div>

          {/* Manual entry fallback */}
          <div className="pt-2 border-t border-indigo-100/80 flex gap-2">
            <input
              type="text"
              placeholder="Mã SV..."
              value={assistantStudentId}
              onChange={(e) => onChangeAssistantStudentId(e.target.value)}
              className="w-1/3 px-2.5 py-1.5 text-xs bg-white border border-slate-200 rounded-lg font-mono outline-none focus:border-indigo-500"
            />
            <input
              type="text"
              placeholder="Họ và tên SV hỗ trợ..."
              value={assistantStudentName}
              onChange={(e) => onChangeAssistantStudentName(e.target.value)}
              className="flex-1 px-2.5 py-1.5 text-xs bg-white border border-slate-200 rounded-lg font-medium outline-none focus:border-indigo-500"
            />
          </div>
        </div>
      )}
    </div>
  );
}
