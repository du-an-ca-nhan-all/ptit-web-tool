import React, { useState, useMemo, useEffect, useRef } from 'react';
import { ExamRecord, isUserMonitor } from '../../../../types';
import { isActiveClassMember } from '../../../../utils/dataModel';
import { SaveEnvelopeOptions } from '../../../../config/envelopeAssignmentConfig';
import { getDefaultRoomPrice } from '../../../../config/pricingConfig';
import {
  fetchClassRecordsOnDemand,
  fetchRoomRecordsOnDemand,
} from '../all-monitors-envelopes/roomRecordsCache';
import { AssignEnvelopeModalProps, AssigneeType, ClassStudentOption } from './types';

function getStudentFullName(record: ExamRecord): string {
  const hoLot = String(record.HoLotSV || record.HoDem || '').trim();
  const ten = String(record.TenSV || record.Ten || '').trim();
  const combined = `${hoLot} ${ten}`.trim();
  if (combined) return combined;

  const fallbackFullName = String(record.HoTen || record.hoTen || '').trim();
  return fallbackFullName || record.MaSV;
}

type UseAssignEnvelopeFormParams = Pick<
  AssignEnvelopeModalProps,
  'isOpen' | 'onClose' | 'session' | 'initialClass' | 'records' | 'loginUsers' | 'currentAssignment' | 'onConfirm'
>;

export function useAssignEnvelopeForm({
  isOpen,
  onClose,
  session,
  initialClass,
  records = [],
  loginUsers = [],
  currentAssignment,
  onConfirm,
}: UseAssignEnvelopeFormParams) {
  const [selectedClass, setSelectedClass] = useState<string>('');
  const [assigneeType, setAssigneeType] = useState<AssigneeType>('MONITOR');
  const [assistantStudentId, setAssistantStudentId] = useState<string>('');
  const [assistantStudentName, setAssistantStudentName] = useState<string>('');
  const [studentSearch, setStudentSearch] = useState<string>('');
  const [note, setNote] = useState<string>('');
  const [isCustomPrice, setIsCustomPrice] = useState<boolean>(false);
  const [priceInput, setPriceInput] = useState<string>('600000');
  const [submitError, setSubmitError] = useState<string>('');
  const [lazyRoomRecords, setLazyRoomRecords] = useState<ExamRecord[]>([]);
  const [lazyClassRecords, setLazyClassRecords] = useState<ExamRecord[]>([]);
  const [isLoadingStudents, setIsLoadingStudents] = useState<boolean>(false);
  const initializedKeyRef = useRef<string | null>(null);

  const defaultPrice = useMemo(() => {
    if (!session) return 600000;
    return getDefaultRoomPrice({
      subject: session.subject || '',
      subjectCode: session.subjectCode || '',
      room: session.room || '',
      examFormat: session.examFormat || '',
    });
  }, [session]);

  // Find candidate classes in this room
  const roomClasses = useMemo(() => {
    if (!session) return [];
    return session.classCounts || [];
  }, [session]);

  // Set initial state ONLY when modal opens or switches to a different session/class
  useEffect(() => {
    if (!isOpen || !session) {
      initializedKeyRef.current = null;
      return;
    }

    const modalKey = `${session.id}__${initialClass || ''}`;
    if (initializedKeyRef.current === modalKey) return;
    initializedKeyRef.current = modalKey;

    const defaultClass = initialClass || currentAssignment?.assignedClass || roomClasses[0]?.className || '';
    setSelectedClass(defaultClass);
    setSubmitError('');

    if (currentAssignment?.assistantStudentId) {
      setAssigneeType('ASSISTANT');
      setAssistantStudentId(currentAssignment.assistantStudentId);
      setAssistantStudentName(currentAssignment.assistantStudentName || '');
    } else {
      setAssigneeType('MONITOR');
      setAssistantStudentId('');
      setAssistantStudentName('');
    }

    // Price initialization
    const currentPrice = currentAssignment?.customPrice ?? defaultPrice;
    const hasCustom =
      currentAssignment?.customPrice !== undefined &&
      currentAssignment?.customPrice !== null &&
      currentAssignment?.customPrice !== defaultPrice;
    setIsCustomPrice(hasCustom);
    setPriceInput(String(currentPrice || defaultPrice));

    setNote(currentAssignment?.note || '');
    setStudentSearch('');
  }, [isOpen, session, initialClass, currentAssignment, roomClasses, defaultPrice]);

  // Get monitor for selected class
  const classMonitor = useMemo(() => {
    if (!selectedClass) return null;
    const cleanCls = selectedClass.trim().toUpperCase();
    return (
      loginUsers.find(
        (u) => isUserMonitor(u) && u.lop && u.lop.trim().toUpperCase() === cleanCls
      ) || null
    );
  }, [selectedClass, loginUsers]);

  // Lazy-load room & class students on demand when operating on lightweight sessions
  const hasInlineRecords = Boolean(
    (session?.records && session.records.length > 0) || records.length > 0
  );

  useEffect(() => {
    if (!isOpen || !session || !selectedClass || hasInlineRecords || assigneeType !== 'ASSISTANT') {
      setIsLoadingStudents(false);
      return;
    }

    const controller = new AbortController();
    setIsLoadingStudents(true);

    const batchCode = session.batchCode || currentAssignment?.batchCode || '';
    Promise.all([
      fetchRoomRecordsOnDemand(session, controller.signal),
      fetchClassRecordsOnDemand(batchCode, selectedClass, controller.signal),
    ])
      .then(([roomRecs, classRecs]) => {
        if (!controller.signal.aborted) {
          setLazyRoomRecords(roomRecs);
          setLazyClassRecords(classRecs);
        }
      })
      .catch((err: any) => {
        if (err?.name !== 'AbortError') {
          console.error('[useAssignEnvelopeForm] Failed to load candidate students:', err);
        }
      })
      .finally(() => {
        if (!controller.signal.aborted) {
          setIsLoadingStudents(false);
        }
      });

    return () => {
      controller.abort();
    };
  }, [isOpen, session, selectedClass, hasInlineRecords, assigneeType, currentAssignment?.batchCode]);

  // Get all students of selected class (from room records first, then batch records)
  const classStudents = useMemo(() => {
    if (!selectedClass) return [];
    const cleanCls = selectedClass.trim().toUpperCase();

    // Map of maSV -> full name & room status
    const studentMap = new Map<string, ClassStudentOption>();

    const effectiveRoomRecords =
      session?.records && session.records.length > 0 ? session.records : lazyRoomRecords;
    const effectiveBatchRecords = records.length > 0 ? records : lazyClassRecords;

    // 1. Students in this current exam room (chỉ lấy SV đang học thuộc quản lý của lớp)
    effectiveRoomRecords.forEach((r) => {
      if (!isActiveClassMember(r)) return;
      if (r.MaLop && r.MaLop.trim().toUpperCase() === cleanCls && r.MaSV) {
        const name = getStudentFullName(r);
        studentMap.set(r.MaSV, { maSV: r.MaSV, name, inRoom: true });
      }
    });

    // 2. Other students of this class in the batch (chỉ lấy SV đang học thuộc quản lý của lớp)
    effectiveBatchRecords.forEach((r) => {
      if (!isActiveClassMember(r)) return;
      if (r.MaLop && r.MaLop.trim().toUpperCase() === cleanCls && r.MaSV && !studentMap.has(r.MaSV)) {
        const name = getStudentFullName(r);
        studentMap.set(r.MaSV, { maSV: r.MaSV, name, inRoom: false });
      }
    });

    return Array.from(studentMap.values()).sort((a, b) => {
      if (a.inRoom !== b.inRoom) return a.inRoom ? -1 : 1;
      return a.name.localeCompare(b.name, 'vi');
    });
  }, [selectedClass, session, records, lazyRoomRecords, lazyClassRecords]);

  // Filter students based on search query
  const filteredStudents = useMemo(() => {
    if (!studentSearch.trim()) return classStudents;
    const q = studentSearch.toLowerCase().trim();
    return classStudents.filter(
      (s) => s.name.toLowerCase().includes(q) || s.maSV.toLowerCase().includes(q)
    );
  }, [classStudents, studentSearch]);

  const handlePriceChange = (e: React.ChangeEvent<HTMLInputElement>) => {
    const raw = e.target.value.replace(/\D/g, '');
    setPriceInput(raw);
    const num = parseInt(raw, 10);
    setIsCustomPrice(!isNaN(num) && num !== defaultPrice);
  };

  const handleSelectPresetPrice = (amount: number) => {
    setPriceInput(String(amount));
    setIsCustomPrice(amount !== defaultPrice);
  };

  const handleResetDefaultPrice = () => {
    setPriceInput(String(defaultPrice));
    setIsCustomPrice(false);
  };

  const handleAssistantStudentIdChange = (rawValue: string) => {
    setAssistantStudentId(rawValue);
    setSubmitError('');
    const normalized = rawValue.trim().toUpperCase();
    if (!normalized) return;
    const matched = classStudents.find((s) => s.maSV.trim().toUpperCase() === normalized);
    if (matched) {
      setAssistantStudentName(matched.name);
    }
  };

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!session || !selectedClass) return;

    setSubmitError('');

    const cleanAssistantId = assistantStudentId.trim().toUpperCase();
    if (assigneeType === 'ASSISTANT' && !cleanAssistantId) {
      setSubmitError('Vui lòng chọn hoặc nhập mã sinh viên hỗ trợ.');
      return;
    }

    const sessionBatchCode =
      session.batchCode ||
      session.records?.find((r) => r.batchCode)?.batchCode ||
      currentAssignment?.batchCode ||
      undefined;

    const options: SaveEnvelopeOptions = {
      batchCode: sessionBatchCode,
      room: session.room,
      date: session.date,
      time: session.time,
      subjectCode: session.subjectCode,
      subject: session.subject,
      note: note.trim() || undefined,
    };

    if (assigneeType === 'ASSISTANT' && cleanAssistantId) {
      options.assistantStudentId = cleanAssistantId;
      options.assistantStudentName = assistantStudentName.trim() || undefined;
    } else {
      options.assistantStudentId = undefined;
      options.assistantStudentName = undefined;
    }

    const priceNum = parseInt(priceInput.replace(/\D/g, ''), 10);
    if (isCustomPrice && !isNaN(priceNum) && priceNum !== defaultPrice) {
      options.customPrice = priceNum;
    } else {
      options.customPrice = null;
    }

    const result = await onConfirm(session.id, selectedClass, options);
    if (result && result.success === false) {
      setSubmitError(result.message || 'Không thể lưu phân công hỗ trợ nước. Vui lòng thử lại.');
      return;
    }
    onClose();
  };

  const currentPriceVal = parseInt(priceInput.replace(/\D/g, ''), 10) || 0;

  return {
    selectedClass,
    setSelectedClass,
    assigneeType,
    setAssigneeType,
    assistantStudentId,
    setAssistantStudentId: handleAssistantStudentIdChange,
    assistantStudentName,
    setAssistantStudentName,
    studentSearch,
    setStudentSearch,
    note,
    setNote,
    submitError,
    isCustomPrice,
    defaultPrice,
    roomClasses,
    classMonitor,
    filteredStudents,
    isLoadingStudents,
    currentPriceVal,
    handlePriceChange,
    handleSelectPresetPrice,
    handleResetDefaultPrice,
    handleSubmit,
  };
}
