'use client';

import React from 'react';
import { AlertCircle, Check, GraduationCap, RefreshCw, RotateCcw } from 'lucide-react';
import type { LoginUser } from '@/src/types';
import AdminResetPasswordModal from '@/src/features/auth/components/AdminResetPasswordModal';
import { useAdminStudents } from '../hooks/useAdminStudents';
import { AdminStudentsHeader } from './AdminStudentsHeader';
import { AdminStudentsStatsPanel } from './AdminStudentsStatsPanel';
import { AdminStudentsFiltersBar } from './AdminStudentsFiltersBar';
import { AdminStudentsTable } from './AdminStudentsTable';
import { AdminStudentsMobileCards } from './AdminStudentsMobileCards';
import { AdminStudentsPagination } from './AdminStudentsPagination';
import { StudentDetailDrawer } from './StudentDetailDrawer';
import { StudentFormModal } from './StudentFormModal';
import { StudentAccountModal } from './StudentAccountModal';
import { StudentSyncModal } from './StudentSyncModal';
import { StudentDeleteModal } from './StudentDeleteModal';

export interface AdminStudentsManagerProps {
  currentUser: LoginUser;
  activeBatchCode?: string | null;
  onSelectStudentSchedule?: (studentId: string) => void;
  onImpersonate?: (username: string) => void;
  onClassClick?: (classCode: string) => void;
}

export default function AdminStudentsManager({
  currentUser,
  activeBatchCode,
  onSelectStudentSchedule,
  onImpersonate,
  onClassClick,
}: AdminStudentsManagerProps) {
  const vm = useAdminStudents(activeBatchCode);

  return (
    <div className="flex-1 flex flex-col p-3 sm:p-4 md:p-6 max-w-[1600px] mx-auto w-full gap-4 animate-in fade-in duration-300 relative">
      {/* Toast Notification */}
      {vm.toast && (
        <div
          className={`fixed bottom-6 right-6 z-50 px-4 py-3 rounded-2xl shadow-xl border flex items-center gap-2 text-xs sm:text-sm font-bold animate-in slide-in-from-bottom-4 duration-200 ${
            vm.toast.type === 'success'
              ? 'bg-emerald-600 text-white border-emerald-500'
              : 'bg-rose-600 text-white border-rose-500'
          }`}
        >
          {vm.toast.type === 'success' ? (
            <Check className="w-4 h-4 shrink-0" />
          ) : (
            <AlertCircle className="w-4 h-4 shrink-0" />
          )}
          <span>{vm.toast.text}</span>
        </div>
      )}

      <AdminStudentsHeader
        totalAllStudents={vm.globalStats?.totalStudents ?? vm.totalStudents}
        filteredTotal={vm.totalStudents}
        totalClasses={vm.classes.length}
        hasActiveFilters={vm.hasActiveFilters}
        activeBatchCode={vm.resolvedBatchCode}
        isLoading={vm.isLoading}
        isExporting={vm.isExporting}
        onCreateStudent={vm.openCreateModal}
        onExportExcel={vm.handleExportExcel}
        onRefresh={vm.fetchStudents}
      />

      <AdminStudentsStatsPanel
        stats={vm.displayedStats}
        filters={vm.filters}
        hasActiveFilters={vm.hasActiveFilters}
        statsScope={vm.statsScope}
        onStatsScopeChange={vm.setStatsScope}
        onQuickFilter={vm.applyFilterPatch}
      />

      <AdminStudentsFiltersBar
        filters={vm.filters}
        searchInput={vm.searchInput}
        classes={vm.classes}
        hasActiveFilters={vm.hasActiveFilters}
        columnPreset={vm.columnPreset}
        visibleColumns={vm.visibleColumns}
        onSearchInputChange={vm.setSearchInput}
        onUpdateFilter={vm.updateFilter}
        onResetAll={vm.resetAllFilters}
        onApplyPreset={vm.applyColumnPreset}
        onToggleColumn={vm.toggleColumn}
      />

      {/* Main Content */}
      {vm.loadError ? (
        <div className="bg-white rounded-3xl border border-rose-200 p-10 flex flex-col items-center justify-center gap-3 text-center">
          <AlertCircle className="w-10 h-10 text-rose-500" />
          <div className="text-sm font-extrabold text-rose-700">{vm.loadError}</div>
          <button
            type="button"
            onClick={vm.fetchStudents}
            className="px-4 py-2 rounded-xl bg-indigo-600 text-white text-xs font-bold cursor-pointer"
          >
            Thử tải lại
          </button>
        </div>
      ) : vm.isLoading ? (
        <div className="bg-white rounded-3xl border border-slate-200 p-12 flex flex-col items-center justify-center text-slate-400 gap-3 min-h-[280px]">
          <RefreshCw className="w-8 h-8 animate-spin text-indigo-500" />
          <span className="text-xs font-semibold">
            Đang tải dữ liệu sinh viên & thống kê quản trị...
          </span>
        </div>
      ) : vm.students.length === 0 ? (
        <div className="bg-white rounded-3xl border border-slate-200 p-12 flex flex-col items-center justify-center text-slate-400 gap-3 min-h-[260px] text-center">
          <GraduationCap className="w-12 h-12 text-slate-300" />
          <div className="text-sm font-extrabold text-slate-700">
            Không tìm thấy sinh viên nào khớp với bộ lọc hiện tại
          </div>
          <p className="text-xs text-slate-500 max-w-md">
            Hãy nới lỏng tiêu chí lọc hoặc xóa toàn bộ bộ lọc để quay lại danh sách đầy đủ.
          </p>
          {vm.hasActiveFilters && (
            <button
              type="button"
              onClick={vm.resetAllFilters}
              className="inline-flex items-center gap-1.5 px-4 py-2 rounded-xl bg-indigo-600 hover:bg-indigo-700 text-white text-xs font-bold cursor-pointer"
            >
              <RotateCcw className="w-3.5 h-3.5" />
              <span>Xóa tất cả bộ lọc</span>
            </button>
          )}
        </div>
      ) : (
        <div className="flex flex-col gap-3">
          <AdminStudentsMobileCards
            students={vm.students}
            currentAdminUsername={currentUser?.username}
            onViewDetail={vm.openDetailDrawer}
            onEdit={vm.openEditModal}
            onManageAccount={vm.setAccountModalStudent}
            onResetPassword={(s) =>
              vm.setResetTarget({
                username: s.maSV,
                fullName: s.hoTen,
                lop: s.maLop || '',
              })
            }
            onSync={vm.setSyncModalStudent}
            onDelete={vm.setDeleteModalStudent}
            onCheckDefaultPassword={vm.handleCheckDefaultPassword}
            checkingDefaultPwdMaSV={vm.checkingDefaultPwdMaSV}
            onSelectStudentSchedule={onSelectStudentSchedule}
            onImpersonate={onImpersonate}
          />

          <AdminStudentsTable
            students={vm.students}
            page={vm.page}
            pageSize={vm.pageSize}
            visibleColumns={vm.visibleColumns}
            currentAdminUsername={currentUser?.username}
            onViewDetail={vm.openDetailDrawer}
            onEdit={vm.openEditModal}
            onManageAccount={vm.setAccountModalStudent}
            onResetPassword={(s) =>
              vm.setResetTarget({
                username: s.maSV,
                fullName: s.hoTen,
                lop: s.maLop || '',
              })
            }
            onSync={vm.setSyncModalStudent}
            onDelete={vm.setDeleteModalStudent}
            onCheckDefaultPassword={vm.handleCheckDefaultPassword}
            checkingDefaultPwdMaSV={vm.checkingDefaultPwdMaSV}
            onSelectStudentSchedule={onSelectStudentSchedule}
            onImpersonate={onImpersonate}
            onClassClick={onClassClick}
          />

          <AdminStudentsPagination
            page={vm.page}
            totalPages={vm.totalPages}
            pageSize={vm.pageSize}
            totalStudents={vm.totalStudents}
            isLoading={vm.isLoading}
            onPageChange={vm.setPage}
            onPageSizeChange={vm.setPageSize}
          />
        </div>
      )}

      {/* 360° Detail Drawer */}
      <StudentDetailDrawer
        isOpen={Boolean(vm.detailMaSV)}
        isLoading={vm.isLoadingDetail}
        detail={vm.detailData}
        currentAdminUsername={currentUser?.username}
        onClose={vm.closeDetailDrawer}
        onEdit={vm.openEditModal}
        onManageAccount={vm.setAccountModalStudent}
        onResetPassword={(s) =>
          vm.setResetTarget({
            username: s.maSV,
            fullName: s.hoTen,
            lop: s.maLop || '',
          })
        }
        onSync={vm.setSyncModalStudent}
        onDelete={vm.setDeleteModalStudent}
        onCheckDefaultPassword={vm.handleCheckDefaultPassword}
        checkingDefaultPwdMaSV={vm.checkingDefaultPwdMaSV}
        onImpersonate={onImpersonate}
        onSelectStudentSchedule={onSelectStudentSchedule}
      />

      {/* Modals */}
      <StudentFormModal
        isOpen={vm.formModalState.open}
        mode={vm.formModalState.mode}
        student={vm.formModalState.student}
        classes={vm.classes}
        onClose={vm.closeFormModal}
        onSuccess={(msg, maSV) => vm.refreshAfterMutation(msg, maSV)}
      />

      <StudentAccountModal
        student={vm.accountModalStudent}
        currentAdminUsername={currentUser?.username}
        onClose={() => vm.setAccountModalStudent(null)}
        onSuccess={(msg, maSV) => vm.refreshAfterMutation(msg, maSV)}
      />

      <StudentSyncModal
        student={vm.syncModalStudent}
        onClose={() => vm.setSyncModalStudent(null)}
        onSynced={(maSV) => vm.refreshAfterMutation('Đã hoàn tất đồng bộ dữ liệu cổng trường.', maSV)}
      />

      <StudentDeleteModal
        student={vm.deleteModalStudent}
        onClose={() => vm.setDeleteModalStudent(null)}
        onDeleted={(msg, maSV) => {
          if (vm.detailMaSV === maSV) vm.closeDetailDrawer();
          vm.refreshAfterMutation(msg);
        }}
      />

      <AdminResetPasswordModal
        isOpen={Boolean(vm.resetTarget)}
        onClose={() => vm.setResetTarget(null)}
        initialUsername={vm.resetTarget?.username || ''}
        initialFullName={vm.resetTarget?.fullName || ''}
        initialClass={vm.resetTarget?.lop || ''}
        onSuccess={() => {
          const target = vm.resetTarget?.username;
          vm.refreshAfterMutation(undefined, target);
        }}
      />
    </div>
  );
}
