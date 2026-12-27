'use client';

import React, { useState, useEffect } from 'react';
import { LoginUser } from '../../types/auth.types';

interface UseLoginScreenParams {
  initialError?: string | null;
  onLogin: (user: LoginUser) => void;
}

export function useLoginScreen({ initialError, onLogin }: UseLoginScreenParams) {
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

  const handleForgotPasswordSuccess = (resetUser: string, newPass?: string) => {
    setUsername(resetUser);
    if (newPass) {
      setPassword(newPass);
    }
    setError('');
    setIsForgotModalOpen(false);
  };

  return {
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
    handleLoginSubmit,
    handleForgotPasswordSuccess,
  };
}
