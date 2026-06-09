/**
 * @license
 * SPDX-License-Identifier: Apache-2.0
 */

import React, { useState } from 'react';
import { ShieldCheck, User as UserIcon, Lock, Eye, EyeOff, ClipboardList } from 'lucide-react';
import { User } from '../types';
import { apiService } from '../services/api';

interface LoginProps {
  onLoginSuccess: (user: User, token: string) => void;
  isDark: boolean;
}

export default function Login({ onLoginSuccess, isDark }: LoginProps) {
  const [username, setUsername] = useState('');
  const [password, setPassword] = useState('');
  const [showPassword, setShowPassword] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [loading, setLoading] = useState(false);

  // Strictly hide demo accounts on any non-local/production preview environments
  const isLocalhost = typeof window !== 'undefined' && 
    (window.location.hostname === 'localhost' || 
     window.location.hostname === '127.0.0.1' || 
     window.location.hostname.endsWith('.local'));

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!username || !password) {
      setError('Vui lòng nhập đầy đủ tài khoản và mật khẩu.');
      return;
    }

    setLoading(true);
    setError(null);

    try {
      const response = await apiService.login(username, password);
      if (response.success && response.user && response.token) {
        onLoginSuccess(response.user, response.token);
      } else {
        setError(response.error || 'Đăng nhập thất bại.');
      }
    } catch (err: any) {
      setError(err?.message || 'Có lỗi kết nối đến máy chủ.');
    } finally {
      setLoading(false);
    }
  };

  const handleTestAccount = (u: string, p: string) => {
    setUsername(u);
    setPassword(p);
  };

  return (
    <div className={`min-h-screen flex items-center justify-center p-4 transition-colors duration-300 ${isDark ? 'bg-slate-900 text-slate-100' : 'bg-slate-50 text-slate-900'}`}>
      <div className={`w-full max-w-md p-8 rounded-2xl shadow-xl border transition-all ${isDark ? 'bg-slate-800 border-slate-700 shadow-slate-950/50' : 'bg-white border-slate-200'}`}>
        
        {/* Header Logo */}
        <div className="flex flex-col items-center mb-8 text-center">
          <div className="p-3 bg-blue-500 rounded-2xl text-white shadow-lg shadow-blue-500/30 mb-3">
            <ClipboardList className="h-8 w-8" id="login-logo-icon" />
          </div>
          <h2 className="text-2xl font-bold tracking-tight">Internal Work Tracker</h2>
          <p className={`text-xs mt-1 ${isDark ? 'text-slate-400' : 'text-slate-500'}`}>
            Hệ thống quản lý công việc và báo cáo ngày nội bộ công ty
          </p>
        </div>

        {/* Info Box */}
        {error && (
          <div className="p-3 mb-6 text-sm rounded-lg border flex items-start gap-2 bg-rose-50 border-rose-200 text-rose-600 dark:bg-rose-950/20 dark:border-rose-900 dark:text-rose-400">
            <ShieldCheck className="h-5 w-5 shrink-0 mt-0.5" />
            <span>{error}</span>
          </div>
        )}

        <form onSubmit={handleSubmit} className="space-y-4">
          <div>
            <label className={`block text-xs font-semibold mb-1.5 uppercase tracking-wide ${isDark ? 'text-slate-300' : 'text-slate-700'}`}>
              Tên tài khoản
            </label>
            <div className="relative">
              <span className="absolute left-3.5 top-1/2 -translate-y-1/2 text-slate-400">
                <UserIcon className="h-4 w-4" />
              </span>
              <input
                id="login-username-input"
                type="text"
                value={username}
                onChange={(e) => setUsername(e.target.value)}
                placeholder="Nhập tên tài khoản (ví dụ: khan, admin)"
                className={`w-full pl-10 pr-4 py-2.5 rounded-xl border text-sm outline-none transition-all ${
                  isDark 
                    ? 'bg-slate-900 border-slate-700 focus:border-blue-500 focus:ring-1 focus:ring-blue-500 text-white' 
                    : 'bg-slate-50 border-slate-200 focus:border-blue-500 focus:ring-1 focus:ring-blue-500 text-slate-900'
                }`}
                disabled={loading}
              />
            </div>
          </div>

          <div>
            <label className={`block text-xs font-semibold mb-1.5 uppercase tracking-wide ${isDark ? 'text-slate-300' : 'text-slate-700'}`}>
              Mật khẩu truy cập
            </label>
            <div className="relative">
              <span className="absolute left-3.5 top-1/2 -translate-y-1/2 text-slate-400">
                <Lock className="h-4 w-4" />
              </span>
              <input
                id="login-password-input"
                type={showPassword ? 'text' : 'password'}
                value={password}
                onChange={(e) => setPassword(e.target.value)}
                placeholder="Nhập mật khẩu truy cập"
                className={`w-full pl-10 pr-10 py-2.5 rounded-xl border text-sm outline-none transition-all ${
                  isDark 
                    ? 'bg-slate-900 border-slate-700 focus:border-blue-500 focus:ring-1 focus:ring-blue-500 text-white' 
                    : 'bg-slate-50 border-slate-200 focus:border-blue-500 focus:ring-1 focus:ring-blue-500 text-slate-900'
                }`}
                disabled={loading}
              />
              <button
                id="login-password-toggle-btn"
                type="button"
                onClick={() => setShowPassword(!showPassword)}
                className="absolute right-3.5 top-1/2 -translate-y-1/2 text-slate-400 hover:text-slate-600 focus:outline-none"
              >
                {showPassword ? <EyeOff className="h-4 w-4" /> : <Eye className="h-4 w-4" />}
              </button>
            </div>
          </div>

          <button
            id="login-submit-btn"
            type="submit"
            disabled={loading}
            className={`w-full py-2.5 rounded-xl font-medium text-sm text-white shadow-lg transition-all ${
              loading 
                ? 'bg-blue-400 cursor-not-allowed' 
                : 'bg-blue-600 hover:bg-blue-700 hover:shadow-blue-600/20 active:scale-[0.98]'
            }`}
          >
            {loading ? 'Đang xác thực bảo mật...' : 'Đăng nhập hệ thống'}
          </button>
        </form>

        {/* Quick Testing accounts details block */}
        {isLocalhost && (
          <div className={`mt-8 pt-6 border-t ${isDark ? 'border-slate-700' : 'border-slate-200'}`}>
            <span className={`block text-xs font-semibold mb-3 tracking-wider uppercase ${isDark ? 'text-slate-400' : 'text-slate-500'}`}>
              Tài khoản nội bộ thử nghiệm (Chỉ hiện ở Local):
            </span>
            <div className="grid grid-cols-2 gap-2 text-xs">
              <button
                id="login-quick-admin-btn"
                onClick={() => handleTestAccount('admin', 'AdminCompany2026!')}
                className={`p-2 rounded-lg text-left border flex flex-col hover:border-blue-500 transition-all ${isDark ? 'bg-slate-900 border-slate-800' : 'bg-slate-50 border-slate-150'}`}
              >
                <span className="font-semibold text-blue-500">1. Admin (Quản trị)</span>
                <span className="opacity-75">Tài khoản: admin</span>
                <span className="opacity-75 font-mono text-[10px]">Pass: AdminCompany2026!</span>
              </button>
              <button
                id="login-quick-manager-btn"
                onClick={() => handleTestAccount('manager', 'ManagerCompany2026!')}
                className={`p-2 rounded-lg text-left border flex flex-col hover:border-blue-500 transition-all ${isDark ? 'bg-slate-900 border-slate-800' : 'bg-slate-50 border-slate-150'}`}
              >
                <span className="font-semibold text-violet-500">2. Manager (Quản lý)</span>
                <span className="opacity-75">Tài khoản: manager</span>
                <span className="opacity-75 font-mono text-[10px]">Pass: ManagerCompany2026!</span>
              </button>
              <button
                id="login-quick-khan-btn"
                onClick={() => handleTestAccount('khan', 'KhanA96Agency2026!')}
                className={`p-2 rounded-lg text-left border flex flex-col hover:border-blue-500 transition-all ${isDark ? 'bg-slate-900 border-slate-800' : 'bg-slate-50 border-slate-150'}`}
              >
                <span className="font-semibold text-emerald-500">3. Nhân sự: Khan</span>
                <span className="opacity-75">Tài khoản: khan</span>
                <span className="opacity-75 font-mono text-[10px]">Pass: KhanA96Agency2026!</span>
              </button>
              <button
                id="login-quick-nam-btn"
                onClick={() => handleTestAccount('nam', 'NamA96Agency2026!')}
                className={`p-2 rounded-lg text-left border flex flex-col hover:border-blue-500 transition-all ${isDark ? 'bg-slate-900 border-slate-800' : 'bg-slate-50 border-slate-150'}`}
              >
                <span className="font-semibold text-slate-500">4. Nhân sự: Nam</span>
                <span className="opacity-75">Tài khoản: nam</span>
                <span className="opacity-75 font-mono text-[10px]">Pass: NamA96Agency2026!</span>
              </button>
            </div>
          </div>
        )}

      </div>
    </div>
  );
}
