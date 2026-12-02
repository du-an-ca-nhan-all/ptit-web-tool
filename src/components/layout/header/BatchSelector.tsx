'use client';

import React from 'react';
import { Layers } from 'lucide-react';
import { ExamBatchItem } from '../../../types';

interface BatchSelectorProps {
  hasActiveBatch: boolean;
  activeBatch: ExamBatchItem | null;
  examBatches: ExamBatchItem[];
  onBatchChange: (batchCode: string) => void;
}

export function BatchSelector({
  hasActiveBatch,
  activeBatch,
  examBatches,
  onBatchChange,
}: BatchSelectorProps) {
  const activeBatches = examBatches.filter((b) => b.isActive);

  if (!hasActiveBatch || activeBatches.length === 0) {
    return null;
  }

  const selectedBatchCode =
    activeBatch && activeBatches.some((b) => b.code === activeBatch.code)
      ? activeBatch.code
      : activeBatches[0].code;

  return (
    <div className="hidden lg:flex items-center gap-1.5 bg-indigo-50/80 border border-indigo-200 px-2.5 py-1 rounded-xl text-xs font-semibold shadow-xs">
      <Layers className="w-3.5 h-3.5 text-indigo-600 shrink-0" />
      <select
        value={selectedBatchCode}
        onChange={(e) => onBatchChange(e.target.value)}
        className="bg-transparent font-bold text-indigo-950 focus:outline-none cursor-pointer py-0.5 pr-1 max-w-[220px] truncate"
      >
        {activeBatches.map((b) => (
          <option key={b.code} value={b.code}>
            🟢 {b.name} (Đang mở)
          </option>
        ))}
      </select>
    </div>
  );
}
