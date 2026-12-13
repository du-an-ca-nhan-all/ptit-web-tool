'use client';

import React, { useEffect, useMemo, useState } from 'react';
import { ArrowLeft, Calendar, GraduationCap, Users, Wallet } from 'lucide-react';
import {
  ENVELOPE_ASSIGNMENTS_CHANGED_EVENT,
  EnvelopeAssignmentsMap,
  fetchEnvelopeAssignments,
  getStoredEnvelopeAssignments,
} from '../../../config/envelopeAssignmentConfig';
import { fetchPricingFromBackend } from '../../../config/pricingConfig';
import {
  MyClassWaterSummaryProps,
  SupporterRoleFilter,
  SupporterSortKey,
} from './water-supporters-summary/types';
import {
  buildWaterSupportersList,
  computeClassCostBreakdown,
  computeSupportersStats,
  filterAndSortSupporters,
} from './water-supporters-summary/supportersCalc';
import { computeEnvelopeBreakdownFromSupporters } from './water-supporters-summary/envelopeCountCalc';
import MyClassCostCards from './water-supporters-summary/MyClassCostCards';
import MyClassEnvelopeSummaryBanner from './water-supporters-summary/MyClassEnvelopeSummaryBanner';
import SupportersFilterBar from './water-supporters-summary/SupportersFilterBar';
import SupportersTable from './water-supporters-summary/SupportersTable';
import SupportersMobileList from './water-supporters-summary/SupportersMobileList';

export default function MyClassWaterSummary({
  sessions = [],
  records = [],
  loginUsers = [],
  currentUser,
  activeBatch,
  onBack,
}: MyClassWaterSummaryProps) {
  const [envelopeAssignments, setEnvelopeAssignments] = useState<EnvelopeAssignmentsMap>(
    getStoredEnvelopeAssignments
  );
  const [pricingVersion, setPricingVersion] = useState(0);
  const [searchTerm, setSearchTerm] = useState('');
  const [roleFilter, setRoleFilter] = useState<SupporterRoleFilter>('ALL');
  const [sortBy, setSortBy] = useState<SupporterSortKey>('AMOUNT_DESC');
  const [expandedKeys, setExpandedKeys] = useState<Set<string>>(() => new Set());

  useEffect(() => {
    fetchEnvelopeAssignments().then((res) => {
      if (res) setEnvelopeAssignments(res);
    });
    fetchPricingFromBackend().catch((err) =>
      console.warn('[MyClassWaterSummary] Non-fatal pricing fetch error:', err)
    );

    const handleAssignmentsChanged = (e: Event) => {
      const detail = (e as CustomEvent<EnvelopeAssignmentsMap>).detail;
      setEnvelopeAssignments(detail || getStoredEnvelopeAssignments());
    };
    const handlePricingChanged = () => setPricingVersion((v) => v + 1);

    window.addEventListener(ENVELOPE_ASSIGNMENTS_CHANGED_EVENT, handleAssignmentsChanged);
    window.addEventListener('pricing_config_changed', handlePricingChanged);
    return () => {
      window.removeEventListener(ENVELOPE_ASSIGNMENTS_CHANGED_EVENT, handleAssignmentsChanged);
      window.removeEventListener('pricing_config_changed', handlePricingChanged);
    };
  }, []);

  const myClass = useMemo(() => {
    if (currentUser?.lop?.trim()) return currentUser.lop.trim().toUpperCase();

    const username = (currentUser?.username || '').trim().toUpperCase();
    if (username) {
      const matchedMonitor = loginUsers.find(
        (u) => (u.username || '').trim().toUpperCase() === username && u.lop?.trim()
      );
      if (matchedMonitor?.lop) return matchedMonitor.lop.trim().toUpperCase();
    }

    try {
      const saved = typeof window !== 'undefined' ? localStorage.getItem('currentUser') : null;
      return saved ? (JSON.parse(saved)?.lop || '').trim().toUpperCase() : '';
    } catch {
      return '';
    }
  }, [currentUser, loginUsers]);

  // Chỉ lấy dữ liệu của lớp trưởng và thành viên thuộc đúng lớp myClass
  const classSupporters = useMemo(() => {
    void pricingVersion;
    if (!myClass) return [];
    return buildWaterSupportersList({
      sessions,
      records,
      loginUsers,
      envelopeAssignments,
      onlyClass: myClass,
    });
  }, [sessions, records, loginUsers, envelopeAssignments, myClass, pricingVersion]);

  const roleCounts = useMemo(
    () => ({
      all: classSupporters.length,
      monitor: classSupporters.filter((s) => s.monitorRoomsCount > 0).length,
      assistant: classSupporters.filter((s) => s.assistantRoomsCount > 0).length,
    }),
    [classSupporters]
  );

  const displayedSupporters = useMemo(
    () =>
      filterAndSortSupporters(classSupporters, {
        searchTerm,
        roleFilter,
        classFilter: 'ALL',
        sortBy,
      }),
    [classSupporters, searchTerm, roleFilter, sortBy]
  );

  const classCostBreakdown = useMemo(() => {
    void pricingVersion;
    return computeClassCostBreakdown({
      supporters: classSupporters,
      sessions,
      targetClass: myClass,
      envelopeAssignments,
      loginUsers,
    });
  }, [classSupporters, sessions, myClass, envelopeAssignments, loginUsers, pricingVersion]);

  const displayedStats = useMemo(
    () => computeSupportersStats(displayedSupporters),
    [displayedSupporters]
  );

  const classEnvelopeSummary = useMemo(
    () => computeEnvelopeBreakdownFromSupporters(classSupporters),
    [classSupporters]
  );

  const isFilterActive = searchTerm.trim() !== '' || roleFilter !== 'ALL';

  const handleResetFilters = () => {
    setSearchTerm('');
    setRoleFilter('ALL');
  };

  const handleToggleExpand = (key: string) => {
    setExpandedKeys((prev) => {
      const next = new Set(prev);
      if (next.has(key)) {
        next.delete(key);
      } else {
        next.add(key);
      }
      return next;
    });
  };

  return (
    <div className="p-4 md:p-8 max-w-7xl mx-auto w-full space-y-6 animate-in fade-in slide-in-from-bottom-4 duration-300">
      {/* Header */}
      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3 shrink-0">
        <div>
          <div className="flex items-center gap-2 flex-wrap">
            <h2 className="text-lg sm:text-xl font-bold text-slate-800 flex items-center gap-2">
              <Wallet className="w-5 h-5 sm:w-6 sm:h-6 text-emerald-600 shrink-0" />
              <span>Chi Phí &amp; Hỗ Trợ Nước Của Lớp</span>
            </h2>
            {myClass && (
              <span className="inline-flex items-center gap-1 px-2.5 py-0.5 rounded-full text-xs font-bold bg-emerald-50 text-emerald-700 border border-emerald-200">
                <GraduationCap className="w-3.5 h-3.5 shrink-0" />
                <span>Lớp {myClass}</span>
              </span>
            )}
            {activeBatch && (
              <span className="inline-flex items-center gap-1 px-2.5 py-0.5 rounded-full text-xs font-bold bg-blue-50 text-blue-700 border border-blue-200">
                <Calendar className="w-3 h-3 shrink-0" />
                <span>{activeBatch.name || activeBatch.code}</span>
              </span>
            )}
          </div>
          <p className="text-xs sm:text-sm text-slate-500 mt-0.5">
            Theo dõi tổng chi phí nước của lớp bạn và chi tiết số tiền từng thành viên hỗ trợ / lớp trưởng đang cầm trong đợt thi này.
          </p>
        </div>

        {onBack && (
          <div className="flex items-center gap-2 shrink-0">
            <button
              type="button"
              onClick={onBack}
              className="px-3.5 py-2 bg-white hover:bg-slate-50 text-slate-700 border border-slate-200 rounded-xl text-xs sm:text-sm font-semibold flex items-center justify-center gap-1.5 transition-colors cursor-pointer shadow-2xs active:scale-95"
            >
              <ArrowLeft className="w-3.5 h-3.5 text-slate-500" />
              <span>Quay lại Phân công nước</span>
            </button>
          </div>
        )}
      </div>

      {!myClass ? (
        <div className="bg-white rounded-2xl border border-slate-200 p-10 text-center text-slate-500 flex flex-col items-center gap-3">
          <GraduationCap className="w-12 h-12 text-slate-300" />
          <div>
            <p className="text-sm font-bold text-slate-700">
              Tài khoản hiện tại chưa gắn với mã lớp cụ thể.
            </p>
            <p className="text-xs text-slate-400 mt-1">
              Màn hình này chỉ hiển thị chi phí hỗ trợ nước của lớp trưởng và thành viên thuộc lớp mình.
            </p>
          </div>
        </div>
      ) : (
        <>
          {/* Class Cost Overview KPI Cards */}
          <MyClassCostCards
            classNameLabel={myClass}
            breakdown={classCostBreakdown}
            totalSupporters={classSupporters.length}
          />

          {/* Class-wide Envelope Preparation Summary */}
          <MyClassEnvelopeSummaryBanner
            classNameLabel={myClass}
            summary={classEnvelopeSummary}
            totalClaimedRooms={classCostBreakdown.totalClaimedRooms}
          />

          {/* Filter Bar (strictly no other classes selector) */}
          <SupportersFilterBar
            searchTerm={searchTerm}
            setSearchTerm={setSearchTerm}
            roleFilter={roleFilter}
            setRoleFilter={setRoleFilter}
            classFilter="ALL"
            setClassFilter={() => {}}
            sortBy={sortBy}
            setSortBy={setSortBy}
            availableClasses={[]}
            userClass={myClass}
            counts={roleCounts}
            isFilterActive={isFilterActive}
            onResetFilters={handleResetFilters}
            hideClassFilter
          />

          {/* Supporters List */}
          <div className="bg-white rounded-2xl border border-slate-200 shadow-xs flex flex-col overflow-hidden">
            {displayedSupporters.length === 0 ? (
              <div className="p-8 sm:p-12 text-center text-slate-400 font-medium flex flex-col items-center justify-center gap-3">
                <Users className="w-12 h-12 text-slate-300" />
                <div className="text-center">
                  <p className="text-sm font-bold text-slate-600">
                    {classSupporters.length === 0
                      ? `Lớp ${myClass} chưa nhận hỗ trợ nước cho phòng thi nào trong kì này.`
                      : 'Không tìm thấy thành viên hỗ trợ nào phù hợp với bộ lọc.'}
                  </p>
                  <p className="text-xs text-slate-400 mt-1">
                    {classSupporters.length === 0
                      ? 'Hãy chọn đợt thi khác ở thanh trên cùng hoặc quay lại trang Phân công nước để xác nhận.'
                      : 'Hãy thử xóa hoặc thay đổi điều kiện tìm kiếm.'}
                  </p>
                </div>
                {isFilterActive ? (
                  <button
                    type="button"
                    onClick={handleResetFilters}
                    className="mt-1 px-4 py-2 bg-blue-50 text-blue-700 hover:bg-blue-100 rounded-xl text-xs font-bold transition-colors cursor-pointer"
                  >
                    Xóa bộ lọc
                  </button>
                ) : (
                  onBack && (
                    <button
                      type="button"
                      onClick={onBack}
                      className="mt-1 px-4 py-2 bg-amber-50 text-amber-800 hover:bg-amber-100 border border-amber-200 rounded-xl text-xs font-bold transition-colors cursor-pointer"
                    >
                      Đi tới Phân công nước uống
                    </button>
                  )
                )}
              </div>
            ) : (
              <>
                <SupportersMobileList
                  supporters={displayedSupporters}
                  stats={displayedStats}
                  expandedKeys={expandedKeys}
                  onToggleExpand={handleToggleExpand}
                  totalLabel={`Tổng cộng lớp ${myClass}`}
                  showEnvelopeBreakdown
                />
                <SupportersTable
                  supporters={displayedSupporters}
                  stats={displayedStats}
                  expandedKeys={expandedKeys}
                  onToggleExpand={handleToggleExpand}
                  amountColumnLabel="Tiền hỗ trợ cầm"
                  totalLabel={`Tổng cộng lớp ${myClass}`}
                  hideAssignedClasses
                  showEnvelopeBreakdown
                />
              </>
            )}
          </div>
        </>
      )}
    </div>
  );
}
