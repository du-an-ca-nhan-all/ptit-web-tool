'use client';

import React, { useState, useEffect } from 'react';
import { LoginUser } from '../../types/auth.types';
import { AuthMode, StudentLookupInfo } from './types';

interface UseLoginScreenParams {
  initialError?: string | null;
  onLogin: (user: LoginUser) => void;
}

export function useLoginScreen({ initialError, onLogin }: UseLoginScreenParams) {
  const [mode, setMode] = useState<AuthMode>('LOGIN');

  // Login form state
  const [username, setUsername] = useState('');
  const [password, setPassword] = useState('');
  const [showPassword, setShowPassword] = useState(false);
  const [error, setError] = useState(initialError || '');
  const [isLoading, setIsLoading] = useState(false);
  const [isForgotModalOpen, setIsForgotModalOpen] = useState(false);

  useEffect(() => {
    if (initialError) {
      setError(initialError);
    }
  }, [initialError]);

  // Register form state
  const [regUsername, setRegUsername] = useState('');
  const [regPassword, setRegPassword] = useState('');
  const [regNote, setRegNote] = useState('');
  const [showRegPassword, setShowRegPassword] = useState(false);
  const [regSuccessMsg, setRegSuccessMsg] = useState('');
  const [isAutoApproved, setIsAutoApproved] = useState(false);
  const [isProfileSynced, setIsProfileSynced] = useState(false);
  const [regError, setRegError] = useState('');
  const [isRegistering, setIsRegistering] = useState(false);

  // Real-time student lookup state
  const [isCheckingStudent, setIsCheckingStudent] = useState(false);
  const [studentInfo, setStudentInfo] = useState<StudentLookupInfo | null>(null);
  const [studentLookupError, setStudentLookupError] = useState('');
  const [studentLookupNotice, setStudentLookupNotice] = useState('');

  // Debounced student lookup when regUsername changes
  useEffect(() => {
    const clean = regUsername.trim().toUpperCase();
    if (!clean || clean.length < 3) {
      setStudentInfo(null);
      setStudentLookupError('');
      setStudentLookupNotice('');
      return;
    }

    const timer = setTimeout(async () => {
      setIsCheckingStudent(true);
      setStudentLookupError('');
      setStudentLookupNotice('');
      try {
        const res = await fetch(`/api/auth/register?username=${encodeURIComponent(clean)}`);
        const data = await res.json();
        if (res.ok && data.found && data.student) {
          setStudentInfo(data.student);
          setStudentLookupNotice('');
          if (data.student.hasPassword) {
            setStudentLookupError(
              'Tài khoản này đã có mật khẩu hoạt động. Nếu bạn quên mật khẩu, có thể khôi phục ngay bằng Mật khẩu Cổng QLHT.'
            );
          } else {
            setStudentLookupError('');
          }
        } else if (res.ok && !data.found) {
          setStudentInfo(null);
          setStudentLookupError('');
          setStudentLookupNotice(
            'Vui lòng nhập đúng Mã sinh viên và Mật khẩu Cổng QLHT (qldttx.pttc1.edu.vn), hệ thống sẽ tự động xác thực và lấy dữ liệu sinh viên về.'
          );
        } else {
          setStudentInfo(null);
          setStudentLookupNotice('');
          setStudentLookupError(data.error || 'Mã sinh viên không hợp lệ.');
        }
      } catch (err) {
        setStudentInfo(null);
        setStudentLookupNotice('');
      } finally {
        setIsCheckingStudent(false);
      }
    }, 400);

    return () => clearTimeout(timer);
  }, [regUsername]);

  // Handle Login Submit
  const handleLoginSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    setError('');

    if (!username.trim() || !password) {
      setError('Vui lòng nhập tài khoản và mật khẩu');
      return;
    }

    setIsLoading(true);

    try {
      const res = await fetch('/api/auth/login', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          username: username.trim(),
          password: password.trim(),
        }),
      });

      const data = await res.json();

      if (res.ok && data.success && data.user) {
        if (data.token) {
          localStorage.setItem('auth_token', data.token);
        }
        onLogin(data.user as LoginUser);
        return;
      }

      setError(data.error || 'Tài khoản hoặc mật khẩu không chính xác');
    } catch (err: any) {
      console.error('Login error:', err);
      setError('Không thể kết nối đến máy chủ. Vui lòng thử lại sau.');
    } finally {
      setIsLoading(false);
    }
  };

  // Handle Register Submit
  const handleRegisterSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    setRegError('');
    setRegSuccessMsg('');
    setIsAutoApproved(false);
    setIsProfileSynced(false);

    if (!regUsername.trim() || !regPassword.trim()) {
      setRegError('Vui lòng điền Mã sinh viên và Mật khẩu Cổng QLHT');
      return;
    }

    if (studentLookupError) {
      setRegError(studentLookupError);
      return;
    }

    setIsRegistering(true);

    try {
      const res = await fetch('/api/auth/register', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          username: regUsername.trim(),
          password: regPassword.trim(),
          note: regNote.trim() || undefined,
        }),
      });

      const data = await res.json();

      if (res.ok && data.success) {
        setIsAutoApproved(true);
        setIsProfileSynced(Boolean(data.profileSynced));
        setStudentLookupNotice('');
        if (data.request) {
          setStudentInfo((prev) => ({
            maSV: data.request.username || prev?.maSV || regUsername.trim().toUpperCase(),
            hoTen: data.request.fullName || prev?.hoTen || regUsername.trim().toUpperCase(),
            maLop: data.request.lop ?? prev?.maLop ?? null,
            hasPassword: prev?.hasPassword,
          }));
        }
        setRegSuccessMsg(
          data.message ||
            'Tài khoản của bạn đã được TỰ ĐỘNG KÍCH HOẠT, liên kết và đồng bộ thông tin QLHT thành công!'
        );
        // Clear form
        setRegPassword('');
        setRegNote('');
      } else {
        setRegError(
          data.error || 'Đăng ký không thành công. Vui lòng kiểm tra lại mật khẩu QLHT.'
        );
      }
    } catch (err: any) {
      console.error('Register error:', err);
      setRegError('Lỗi kết nối máy chủ khi đăng ký. Vui lòng thử lại.');
    } finally {
      setIsRegistering(false);
    }
  };

  const handleSelectLoginTab = () => {
    setMode('LOGIN');
    setError('');
    setRegError('');
    setRegSuccessMsg('');
    setIsAutoApproved(false);
    setIsProfileSynced(false);
  };

  const handleSelectRegisterTab = () => {
    setMode('REGISTER');
    setError('');
    setRegError('');
    setRegSuccessMsg('');
    setIsAutoApproved(false);
    setIsProfileSynced(false);
    if (username && !regUsername) setRegUsername(username);
  };

  const handleSwitchToRegisterFromLogin = () => {
    setMode('REGISTER');
    if (username) setRegUsername(username);
  };

  const handleBackToLoginFromRegisterSuccess = () => {
    setMode('LOGIN');
    setUsername(regUsername);
    setRegSuccessMsg('');
    setIsAutoApproved(false);
    setIsProfileSynced(false);
  };

  const handleForgotPasswordSuccess = (resetUser: string, newPass?: string) => {
    setMode('LOGIN');
    setUsername(resetUser);
    if (newPass) {
      setPassword(newPass);
    }
    setError('');
    setIsForgotModalOpen(false);
  };

  return {
    mode,
    setMode,
    username,
    setUsername,
    password,
    setPassword,
    showPassword,
    setShowPassword,
    error,
    isLoading,
    isForgotModalOpen,
    setIsForgotModalOpen,
    regUsername,
    setRegUsername,
    regPassword,
    setRegPassword,
    regNote,
    setRegNote,
    showRegPassword,
    setShowRegPassword,
    regSuccessMsg,
    isAutoApproved,
    isProfileSynced,
    regError,
    isRegistering,
    isCheckingStudent,
    studentInfo,
    studentLookupError,
    studentLookupNotice,
    handleLoginSubmit,
    handleRegisterSubmit,
    handleSelectLoginTab,
    handleSelectRegisterTab,
    handleSwitchToRegisterFromLogin,
    handleBackToLoginFromRegisterSuccess,
    handleForgotPasswordSuccess,
  };
}
