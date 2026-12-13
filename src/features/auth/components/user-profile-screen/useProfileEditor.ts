'use client';

import React, { useState, useEffect, useRef } from 'react';
import { LoginUser } from '../../types/auth.types';

const PLACEHOLDER_CLIENT_VALUES = new Set(['null', 'undefined', 'n/a', 'na', 'none']);

function cleanClientValue(value: unknown): string {
  if (value === null || value === undefined || typeof value === 'boolean') return '';
  const trimmed = String(value).trim();
  if (!trimmed || PLACEHOLDER_CLIENT_VALUES.has(trimmed.toLowerCase())) return '';
  return trimmed;
}

interface UseProfileEditorParams {
  currentUser: LoginUser & { student?: any };
  student: any;
  onProfileUpdated?: (updatedUser: any) => void;
  setSuccessMsg: React.Dispatch<React.SetStateAction<string>>;
  setErrorMsg: React.Dispatch<React.SetStateAction<string>>;
}

export function useProfileEditor({
  currentUser,
  student,
  onProfileUpdated,
  setSuccessMsg,
  setErrorMsg,
}: UseProfileEditorParams) {
  const [isEditing, setIsEditing] = useState(false);
  const [phone, setPhone] = useState(() =>
    cleanClientValue(student?.soDienThoai || currentUser?.phoneNumber)
  );
  const [note, setNote] = useState(() => cleanClientValue(student?.ghiChu));
  const [isSaving, setIsSaving] = useState(false);
  const [isSyncingProfile, setIsSyncingProfile] = useState(false);
  const lastUsernameRef = useRef<string>(currentUser?.username || '');

  // Keep phone & note synced when currentUser/student updates or account switches
  useEffect(() => {
    const nextPhone = cleanClientValue(student?.soDienThoai || currentUser?.phoneNumber);
    const nextNote = cleanClientValue(student?.ghiChu);
    const switchedUser = lastUsernameRef.current !== (currentUser?.username || '');

    if (switchedUser) {
      lastUsernameRef.current = currentUser?.username || '';
      setIsEditing(false);
      setPhone(nextPhone);
      setNote(nextNote);
      return;
    }

    if (!isEditing) {
      setPhone(nextPhone);
      setNote(nextNote);
    }
  }, [currentUser?.username, currentUser?.phoneNumber, student?.soDienThoai, student?.ghiChu, isEditing]);

  // Save profile info (phone & note)
  const handleSaveProfile = async (e: React.FormEvent) => {
    e.preventDefault();
    setIsSaving(true);
    setErrorMsg('');
    setSuccessMsg('');

    const cleanedPhone = cleanClientValue(phone);
    const cleanedNote = cleanClientValue(note);

    try {
      const res = await fetch('/api/auth/me', {
        method: 'PUT',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          soDienThoai: cleanedPhone || null,
          ghiChu: cleanedNote || null,
        }),
      });

      const data = await res.json();
      if (res.ok && data.success) {
        const savedPhone = cleanClientValue(data.student?.soDienThoai ?? cleanedPhone);
        const savedNote = cleanClientValue(data.student?.ghiChu ?? cleanedNote);
        setPhone(savedPhone);
        setNote(savedNote);
        setSuccessMsg('Đã lưu thông tin cá nhân thành công!');
        setIsEditing(false);
        if (onProfileUpdated) {
          onProfileUpdated({
            ...currentUser,
            phoneNumber: savedPhone || null,
            student: {
              ...student,
              soDienThoai: savedPhone || null,
              ghiChu: savedNote,
            },
          });
        }
        setTimeout(() => setSuccessMsg(''), 4000);
      } else {
        setErrorMsg(data.error || 'Có lỗi xảy ra khi lưu.');
      }
    } catch {
      setErrorMsg('Không thể kết nối đến máy chủ.');
    } finally {
      setIsSaving(false);
    }
  };

  // Sync student info from QLHT (w-locsinhvieninfo)
  const handleSyncProfileFromQlht = async () => {
    setIsSyncingProfile(true);
    setErrorMsg('');
    setSuccessMsg('');
    try {
      const token = typeof window !== 'undefined' ? localStorage.getItem('auth_token') : null;
      const res = await fetch('/api/auth/me', {
        method: 'POST',
        headers: token ? { Authorization: `Bearer ${token}` } : undefined,
      });
      const data = await res.json();
      if (res.ok && data.success && data.student) {
        setSuccessMsg(data.message || 'Đã đồng bộ thông tin cá nhân từ Cổng QLHT thành công!');
        const syncedPhone = cleanClientValue(data.student.soDienThoai);
        if (syncedPhone) {
          setPhone(syncedPhone);
        }
        if (onProfileUpdated) {
          onProfileUpdated({
            ...currentUser,
            phoneNumber: syncedPhone || cleanClientValue(currentUser.phoneNumber) || null,
            student: {
              ...student,
              maSV: data.student.maSV || student.maSV || currentUser.username,
              hoTen: data.student.hoTen || student.hoTen || currentUser.fullName,
              maLop: data.student.maLop || student.maLop || currentUser.lop || '',
              ngaySinh: data.student.ngaySinh ?? student.ngaySinh ?? null,
              gioiTinh: data.student.gioiTinh ?? student.gioiTinh ?? null,
              soDienThoai: data.student.soDienThoai ?? student.soDienThoai ?? null,
              soCMND: data.student.soCMND ?? student.soCMND ?? null,
              email1: data.student.email1 ?? student.email1 ?? null,
              email2: data.student.email2 ?? student.email2 ?? null,
              noiSinh: data.student.noiSinh ?? student.noiSinh ?? null,
              quocTich: data.student.quocTich ?? student.quocTich ?? null,
            },
          });
        }
        setTimeout(() => setSuccessMsg(''), 4000);
      } else {
        setErrorMsg(data.error || 'Không thể đồng bộ thông tin từ QLHT.');
      }
    } catch {
      setErrorMsg('Không thể kết nối đến máy chủ để đồng bộ thông tin.');
    } finally {
      setIsSyncingProfile(false);
    }
  };

  return {
    isEditing,
    setIsEditing,
    phone,
    setPhone,
    note,
    setNote,
    isSaving,
    isSyncingProfile,
    handleSaveProfile,
    handleSyncProfileFromQlht,
  };
}
