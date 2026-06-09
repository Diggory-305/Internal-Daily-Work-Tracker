/**
 * @license
 * SPDX-License-Identifier: Apache-2.0
 */

import React, { useState } from 'react';
import { User, UserRole } from '../types';
import { apiService } from '../services/api';
import { Users, Plus, Trash2, Shield, Mail, UserCheck, X } from 'lucide-react';

interface PersonnelViewProps {
  users: User[];
  currentUser: User;
  isDark: boolean;
  refreshData: () => Promise<void>;
}

export default function PersonnelView({ 
  users, currentUser, isDark, refreshData 
}: PersonnelViewProps) {

  const isAdmin = currentUser.role === 'admin';
  const [isModalOpen, setIsModalOpen] = useState(false);
  const [error, setError] = useState<string | null>(null);

  // Form states
  const [username, setUsername] = useState('');
  const [fullName, setFullName] = useState('');
  const [role, setRole] = useState<UserRole>('staff');
  const [email, setEmail] = useState('');

  const handleOpenModal = () => {
    setUsername('');
    setFullName('');
    setRole('staff');
    setEmail('');
    setError(null);
    setIsModalOpen(true);
  };

  const handleCreateUser = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!username || !fullName || !email) {
      setError('Vui lòng điền đầy đủ các thông tin bắt buộc.');
      return;
    }

    try {
      await apiService.createUser({
        username,
        fullName,
        role,
        email,
        operatorId: currentUser.id,
        operatorName: currentUser.fullName
      });
      setIsModalOpen(false);
      await refreshData();
    } catch (err: any) {
      setError(err.message || 'Lỗi thêm người dùng mới.');
    }
  };

  const handleDeleteUser = async (user: User) => {
    if (user.id === currentUser.id) {
      alert('Bạn không thể tự xóa tài khoản của chính mình!');
      return;
    }

    const confirmDelete = window.confirm(`Bạn có chắc chắn muốn xóa nhân sự "${user.fullName}" [${user.username}] khỏi doanh nghiệp?\nHệ thống sẽ thu hồi toàn bộ quyền đăng nhập.`);
    if (confirmDelete) {
      try {
        await apiService.deleteUser(user.id, currentUser.id, currentUser.fullName);
        await refreshData();
      } catch (err) {
        alert('Gặp sự cố khi thực hiện yêu cầu xóa.');
      }
    }
  };

  return (
    <div className="space-y-6 font-sans">
      
      {/* Header Info */}
      <div className="flex items-center justify-between">
        <div>
          <h1 className="text-xl font-bold tracking-tight">👥 Danh mục nhân sự công ty</h1>
          <p className="text-xs text-slate-500 mt-1 dark:text-slate-400">
            Quản lý tài khoản, email liên lạc và phân quyền thành viên trong cơ quan
          </p>
        </div>
        {isAdmin && (
          <button
            id="user-add-btn"
            onClick={handleOpenModal}
            className="px-4 py-2 bg-blue-600 hover:bg-blue-700 text-white rounded-xl text-xs font-semibold shadow-md active:scale-95 flex items-center gap-1.5 transition-all"
          >
            <Plus className="h-4 w-4" />
            Thêm nhân sự mới
          </button>
        )}
      </div>

      {/* Main Grid display */}
      <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-4 gap-4">
        {users.map(user => (
          <div 
            key={user.id} 
            className={`p-5 rounded-2xl border flex flex-col justify-between shadow-xs transition-all ${
              isDark ? 'bg-slate-800 border-slate-700 hover:border-slate-650' : 'bg-white border-slate-205 hover:border-slate-300'
            }`}
          >
            <div>
              {/* Profile icon structure */}
              <div className="flex justify-between items-start mb-4">
                <div className="h-10 w-10 text-lg font-bold rounded-xl bg-blue-500/10 text-blue-600 dark:text-blue-450 shrink-0 flex items-center justify-center">
                  {user.fullName.charAt(0)}
                </div>
                
                {/* Role badges rendering */}
                <span className={`text-[10px] font-bold uppercase px-2 py-0.5 rounded ${
                  user.role === 'admin' 
                    ? 'bg-rose-150 text-rose-800 dark:bg-rose-950/40 dark:text-rose-450' 
                    : user.role === 'manager' 
                      ? 'bg-purple-100 text-purple-700 dark:bg-purple-950/40 dark:text-purple-400' 
                      : 'bg-emerald-100 text-emerald-800 dark:bg-emerald-950/30'
                }`}>
                  {user.role}
                </span>
              </div>

              <div className="space-y-1">
                <h3 className="font-bold text-sm tracking-tight">{user.fullName}</h3>
                <span className="text-[11px] text-slate-400 font-mono">@{user.username}</span>
              </div>

              <div className="mt-4 space-y-2 text-xs text-slate-450 dark:text-slate-400">
                <div className="flex items-center gap-1.5">
                  <Mail className="h-3.5 w-3.5 shrink-0 text-blue-500" />
                  <span className="truncate">{user.email}</span>
                </div>
                <div className="flex items-center gap-1.5 text-[10px] bg-slate-50 dark:bg-slate-900/40 p-1.5 rounded-lg border border-slate-100 dark:border-slate-800 font-mono">
                  <Shield className="h-3.5 w-3.5 text-emerald-500 shrink-0" />
                  <span>Trạng thái: Đã bảo mật băm mật khẩu</span>
                </div>
              </div>
            </div>

            {/* Quick delete actions only for admin */}
            {isAdmin && (
              <div className="mt-5 pt-3 border-t border-slate-100 dark:border-slate-700 flex justify-end">
                <button
                  id={`user-delete-btn-${user.id}`}
                  onClick={() => handleDeleteUser(user)}
                  disabled={user.id === currentUser.id}
                  className={`p-1.5 rounded border text-rose-500 hover:bg-rose-50 dark:hover:bg-rose-950/20 transition-colors ${
                    user.id === currentUser.id ? 'opacity-40 cursor-not-allowed' : 'border-rose-150 dark:border-rose-900/30'
                  }`}
                  title="Thu hồi quyền nhân sự"
                >
                  <Trash2 className="h-3.5 w-3.5" />
                </button>
              </div>
            )}

          </div>
        ))}
      </div>

      {/* Modal Add User screen */}
      {isModalOpen && (
        <div className="fixed inset-0 bg-black/60 backdrop-blur-xs flex items-center justify-center z-50 p-4 animate-fade-in">
          <div className={`w-full max-w-md rounded-2xl shadow-xl border overflow-hidden transition-all ${
            isDark ? 'bg-slate-800 border-slate-700' : 'bg-white border-slate-200'
          }`}>
            
            <div className="px-6 py-4 border-b flex items-center justify-between border-slate-200 dark:border-slate-700">
              <h2 className="text-base font-bold tracking-tight">👥 Tuyển nhân viên mới vào hệ thống</h2>
              <button onClick={() => setIsModalOpen(false)} className="text-slate-400 hover:text-slate-600">
                <X className="h-5 w-5" />
              </button>
            </div>

            <form onSubmit={handleCreateUser} className="p-6 space-y-4">
              {error && (
                <div className="p-2.5 text-xs rounded bg-rose-100 border border-rose-200 text-rose-700">
                  {error}
                </div>
              )}

              {/* Tên tài khoản */}
              <div>
                <label className="block text-xs font-semibold mb-1 uppercase tracking-wider">Tên tài khoản đăng nhập *</label>
                <input
                  id="user-form-username"
                  type="text"
                  value={username}
                  onChange={(e) => setUsername(e.target.value)}
                  placeholder="Ví dụ: nam, linh (không dấu, viết liền)"
                  className={`w-full px-3 py-2 rounded-lg border text-xs outline-none focus:border-blue-500 ${
                    isDark ? 'bg-slate-900 border-slate-700' : 'bg-slate-50 border-slate-150'
                  }`}
                  required
                />
              </div>

              {/* Tên đầy đủ */}
              <div>
                <label className="block text-xs font-semibold mb-1 uppercase tracking-wider">Họ và tên nhân viên *</label>
                <input
                  id="user-form-fullname"
                  type="text"
                  value={fullName}
                  onChange={(e) => setFullName(e.target.value)}
                  placeholder="Ví dụ: Nguyễn Văn Nam"
                  className={`w-full px-3 py-2 rounded-lg border text-xs outline-none focus:border-blue-500 ${
                    isDark ? 'bg-slate-900 border-slate-700' : 'bg-slate-50 border-slate-150'
                  }`}
                  required
                />
              </div>

              {/* Email */}
              <div>
                <label className="block text-xs font-semibold mb-1 uppercase tracking-wider">Email liên lạc *</label>
                <input
                  id="user-form-email"
                  type="email"
                  value={email}
                  onChange={(e) => setEmail(e.target.value)}
                  placeholder="Ví dụ: nam@company.com"
                  className={`w-full px-3 py-2 rounded-lg border text-xs outline-none focus:border-blue-500 ${
                    isDark ? 'bg-slate-900 border-slate-700' : 'bg-slate-50 border-slate-150'
                  }`}
                  required
                />
              </div>

              {/* Phân quyền */}
              <div>
                <label className="block text-xs font-semibold mb-1 uppercase tracking-wider">Vai trò phân nhiệm</label>
                <select
                  id="user-form-role"
                  value={role}
                  onChange={(e) => setRole(e.target.value as UserRole)}
                  className={`w-full px-3 py-2 rounded-lg border text-xs outline-none ${
                    isDark ? 'bg-slate-900 border-slate-700' : 'bg-slate-50 border-slate-150'
                  }`}
                >
                  <option value="staff">Nhân viên (Staff)</option>
                  <option value="manager">Quản lý (Manager)</option>
                  <option value="admin">Quản trị cấp cao (Admin)</option>
                </select>
              </div>

              <p className="text-[10px] text-slate-400 font-medium leading-normal italic">
                * Mật khẩu đăng nhập mặc định đặt sẵn là: [tài khoản]123 (ví dụ: nam123). Nhân viên có thể thay thế trong Cài đặt sau khi nhận bàn giao tài khoản.
              </p>

              {/* Actions layout */}
              <div className="flex justify-end gap-2.5 pt-4 border-t border-slate-200 dark:border-slate-700">
                <button
                  id="user-form-cancel"
                  type="button"
                  onClick={() => setIsModalOpen(false)}
                  className={`px-4 py-2 border rounded-xl text-xs font-medium ${
                    isDark ? 'border-slate-700 hover:bg-slate-700' : 'border-slate-200 hover:bg-slate-50'
                  }`}
                >
                  Hủy bỏ
                </button>
                <button
                  id="user-form-submit"
                  type="submit"
                  className="px-4 py-2 bg-blue-600 hover:bg-blue-700 text-white rounded-xl text-xs font-bold shadow-md shadow-blue-500/15"
                >
                  Xác nhận nạp mới
                </button>
              </div>

            </form>

          </div>
        </div>
      )}

    </div>
  );
}
