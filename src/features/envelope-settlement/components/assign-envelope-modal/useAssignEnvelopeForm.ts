import React, { useState, useMemo, useEffect, useRef, useCallback } from 'react';
import { ExamRecord, isUserMonitor } from '../../../../types';
import { isActiveClassMember } from '../../../../utils/dataModel';
import { SaveEnvelopeOptions } from '../../../../config/envelopeAssignmentConfig';
import { getDefaultRoomPrice } from '../../../../config/pricingConfig';
import { fetchRoomRecordsOnDemand } from '../all-monitors-envelopes/roomRecordsCache';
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
  | 'isOpen'
  | 'onClose'
  | 'session'
  | 'initialClass'
  | 'userClass'
  | 'records'
  | 'loginUsers'
  | 'currentAssignment'
  | 'onConfirm'
>;

export function useAssignEnvelopeForm({
  isOpen,
  onClose,
  session,
  initialClass,
  userClass,
  records = [],
  loginUsers = [],
  currentAssignment,
  onConfirm,
}: UseAssignEnvelopeFormParams) {
  const [selectedClass, setSelectedClassState] = useState<string>('');
  const [assigneeType, setAssigneeType] = useState<AssigneeType>('MONITOR');
  const [assistantStudentId, setAssistantStudentId] = useState<string>('');
  const [assistantStudentName, setAssistantStudentName] = useState<string>('');
  const [studentSearch, setStudentSearch] = useState<string>('');
  const [note, setNote] = useState<string>('');
  const [isCustomPrice, setIsCustomPrice] = useState<boolean>(false);
  const [priceInput, setPriceInput] = useState<string>('600000');
  const [submitError, setSubmitError] = useState<string>('');
  const [lazyRoomRecords, setLazyRoomRecords] = useState<ExamRecord[]>([]);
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

  const roomClasses = useMemo(() => {
    if (!session) return [];
    return session.classCounts || [];
  }, [session]);

  // Khóa lớp khi nhận mới (mặc định lớp mình) HOẶC khi "Đổi người" trên phòng đã nhận (chỉ đổi người đi, không đổi lớp)
  const existingAssignedClass = (currentAssignment?.assignedClass || '').trim();
  const cleanUserClass = (userClass || '').trim();
  const isEditingExisting = Boolean(existingAssignedClass);
  const isClassLocked = Boolean(isEditingExisting || cleanUserClass);

  const lockedClassName = useMemo(() => {
    const rawTarget = existingAssignedClass || cleanUserClass;
    if (!rawTarget) return '';
    const upperTarget = rawTarget.toUpperCase();
    const matched = roomClasses.find(
      (c) => (c.className || '').trim().toUpperCase() === upperTarget
    );
    return matched?.className || rawTarget;
  }, [existingAssignedClass, cleanUserClass, roomClasses]);

  const isSelectedOwnClass = useMemo(() => {
    if (!cleanUserClass || !selectedClass) return false;
    return selectedClass.trim().toUpperCase() === cleanUserClass.toUpperCase();
  }, [cleanUserClass, selectedClass]);

  const setSelectedClass = useCallback(
    (nextClass: string) => {
      if (isClassLocked) return;
      setSelectedClassState(nextClass);
    },
    [isClassLocked]
  );

  // Set initial state ONLY when modal opens or switches to a different session/class
  useEffect(() => {
    if (!isOpen || !session) {
      initializedKeyRef.current = null;
      return;
    }

    const modalKey = `${session.id}__${initialClass || ''}__${lockedClassName}`;
    if (initializedKeyRef.current === modalKey) return;
    initializedKeyRef.current = modalKey;

    const defaultClass = isClassLocked
      ? lockedClassName
      : initialClass || currentAssignment?.assignedClass || roomClasses[0]?.className || '';
    setSelectedClassState(defaultClass);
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

    const currentPrice = currentAssignment?.customPrice ?? defaultPrice;
    const hasCustom =
      currentAssignment?.customPrice !== undefined &&
      currentAssignment?.customPrice !== null &&
      currentAssignment?.customPrice !== defaultPrice;
    setIsCustomPrice(hasCustom);
    setPriceInput(String(currentPrice || defaultPrice));

    setNote(currentAssignment?.note || '');
    setStudentSearch('');
  }, [
    isOpen,
    session,
    initialClass,
    currentAssignment,
    roomClasses,
    defaultPrice,
    isClassLocked,
    lockedClassName,
  ]);

  const classMonitor = useMemo(() => {
    if (!selectedClass) return null;
    const cleanCls = selectedClass.trim().toUpperCase();
    return (
      loginUsers.find(
        (u) => isUserMonitor(u) && u.lop && u.lop.trim().toUpperCase() === cleanCls
      ) || null
    );
  }, [selectedClass, loginUsers]);

  // Lấy bản ghi SV có thi tại phòng này (ưu tiên session.records -> lọc từ records -> lazy fetch)
  const inlineRoomRecords = useMemo(() => {
    if (!session) return [];
    if (session.records && session.records.length > 0) return session.records;
    if (records.length === 0) return [];
    return records.filter(
      (r) =>
        (r.MaPThi || '').trim() === (session.room || '').trim() &&
        (r.NgayThi || '').trim() === (session.date || '').trim() &&
        (r.GioThi || '').trim() === (session.time || '').trim() &&
        (!session.subject || (r.TenMH || '').trim() === (session.subject || '').trim())
    );
  }, [session, records]);

  const hasInlineRoomRecords = inlineRoomRecords.length > 0;

  useEffect(() => {
    if (!isOpen || !session || hasInlineRoomRecords || assigneeType !== 'ASSISTANT') {
      setIsLoadingStudents(false);
      return;
    }

    const controller = new AbortController();
    setIsLoadingStudents(true);

    fetchRoomRecordsOnDemand(session, controller.signal)
      .then((roomRecs) => {
        if (!controller.signal.aborted) {
          setLazyRoomRecords(roomRecs);
        }
      })
      .catch((err: any) => {
        if (err?.name !== 'AbortError') {
          console.error('[useAssignEnvelopeForm] Failed to load room students:', err);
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
  }, [isOpen, session, hasInlineRoomRecords, assigneeType]);

  // Danh sách sinh viên thi phòng này chia 2 phần:
  // Phần 1: SV lớp mình có thi phòng đó | Phần 2: SV lớp khác có thi phòng đó
  const roomStudents = useMemo(() => {
    if (!session) return [];
    const cleanCls = (selectedClass || '').trim().toUpperCase();
    const studentMap = new Map<string, ClassStudentOption>();

    const effectiveRoomRecords = hasInlineRoomRecords ? inlineRoomRecords : lazyRoomRecords;

    effectiveRoomRecords.forEach((r) => {
      if (!isActiveClassMember(r) || !r.MaSV) return;
      const key = r.MaSV.trim().toUpperCase();
      if (studentMap.has(key)) return;
      const recClass = (r.MaLop || '').trim();
      const isOwnClass = Boolean(cleanCls) && recClass.toUpperCase() === cleanCls;
      studentMap.set(key, {
        maSV: key,
        name: getStudentFullName(r),
        className: recClass || undefined,
        inRoom: true,
        isOwnClass,
      });
    });

    return Array.from(studentMap.values()).sort((a, b) => {
      if (a.isOwnClass !== b.isOwnClass) return a.isOwnClass ? -1 : 1;
      if (!a.isOwnClass) {
        const clsCmp = (a.className || '').localeCompare(b.className || '', 'vi');
        if (clsCmp !== 0) return clsCmp;
      }
      return a.name.localeCompare(b.name, 'vi');
    });
  }, [selectedClass, session, hasInlineRoomRecords, inlineRoomRecords, lazyRoomRecords]);

  const filteredStudents = useMemo(() => {
    if (!studentSearch.trim()) return roomStudents;
    const q = studentSearch.toLowerCase().trim();
    return roomStudents.filter(
      (s) =>
        s.name.toLowerCase().includes(q) ||
        s.maSV.toLowerCase().includes(q) ||
        (s.className && s.className.toLowerCase().includes(q))
    );
  }, [roomStudents, studentSearch]);

  const inRoomOwnClassStudents = useMemo(
    () => filteredStudents.filter((s) => s.isOwnClass),
    [filteredStudents]
  );

  const inRoomOtherClassStudents = useMemo(
    () => filteredStudents.filter((s) => !s.isOwnClass),
    [filteredStudents]
  );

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
    const matched = roomStudents.find((s) => s.maSV.trim().toUpperCase() === normalized);
    if (matched) {
      setAssistantStudentName(matched.name);
    }
  };

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    const effectiveTargetClass = isClassLocked ? lockedClassName : selectedClass;
    if (!session || !effectiveTargetClass) return;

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

    const result = await onConfirm(session.id, effectiveTargetClass, options);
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
    isClassLocked,
    isEditingExisting,
    isSelectedOwnClass,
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
    inRoomOwnClassStudents,
    inRoomOtherClassStudents,
    isLoadingStudents,
    currentPriceVal,
    handlePriceChange,
    handleSelectPresetPrice,
    handleResetDefaultPrice,
    handleSubmit,
  };
}
