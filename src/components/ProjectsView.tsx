/**
 * @license
 * SPDX-License-Identifier: Apache-2.0
 */

import React, { useState } from 'react';
import { Project, Task, User } from '../types';
import { apiService } from '../services/api';
import { FolderKanban, Plus, Calendar, Settings, FileSpreadsheet, X } from 'lucide-react';

interface ProjectsViewProps {
  projects: Project[];
  tasks: Task[];
  users: User[];
  currentUser: User;
  isDark: boolean;
  refreshData: () => Promise<void>;
}

export default function ProjectsView({ 
  projects, tasks, users, currentUser, isDark, refreshData 
}: ProjectsViewProps) {

  const isPowerUser = currentUser.role === 'admin' || currentUser.role === 'manager';
  const [isModalOpen, setIsModalOpen] = useState(false);
  const [error, setError] = useState<string | null>(null);

  // Form states
  const [name, setName] = useState('');
  const [code, setCode] = useState('');
  const [description, setDescription] = useState('');

  const handleOpenModal = () => {
    setName('');
    setCode('');
    setDescription('');
    setError(null);
    setIsModalOpen(true);
  };

  const handleCreateProject = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!name || !code) {
      setError('Vui lòng cung cấp cả Tên và Mã đại diện dự án.');
      return;
    }

    try {
      await apiService.createProject({
        name,
        code,
        description,
        operatorId: currentUser.id,
        operatorName: currentUser.fullName
      });
      setIsModalOpen(false);
      await refreshData();
    } catch (err) {
      setError('Lỗi tạo hồ sơ dự án.');
    }
  };

  return (
    <div className="space-y-6 font-sans">
      
      {/* Header Info */}
      <div className="flex items-center justify-between">
        <div>
          <h1 className="text-xl font-bold tracking-tight">📁 Chiến dịch & Dự án vận hành</h1>
          <p className="text-xs text-slate-500 mt-1 dark:text-slate-400">
            Duyệt danh sách các gói dịch vụ, mục tiêu SEO web và tài khoản Google ADS đang triển khai
          </p>
        </div>
        {isPowerUser && (
          <button
            id="proj-add-btn"
            onClick={handleOpenModal}
            className="px-4 py-2 bg-blue-600 hover:bg-blue-700 text-white rounded-xl text-xs font-semibold shadow-md active:scale-95 flex items-center gap-1.5 transition-all"
          >
            <Plus className="h-4 w-4" />
            Tạo phong trào dự án
          </button>
        )}
      </div>

      {/* Grid of Projects */}
      <div className="grid grid-cols-1 md:grid-cols-3 gap-6">
        {projects.map(proj => {
          // Calculate tasks in this project
          const projTasks = tasks.filter(t => t.project_id === proj.id);
          const totalCount = projTasks.length;
          const completedCount = projTasks.filter(t => t.status === 'done').length;
          const progress = totalCount > 0 ? Math.round((completedCount / totalCount) * 100) : 0;

          return (
            <div 
              key={proj.id} 
              className={`p-5 rounded-2xl border shadow-sm flex flex-col justify-between transition-all hover:shadow-md ${
                isDark ? 'bg-slate-800 border-slate-700' : 'bg-white border-slate-200'
              }`}
            >
              <div>
                <div className="flex items-center justify-between mb-3">
                  <span className="p-2 bg-blue-500/10 text-blue-500 rounded-xl">
                    <FolderKanban className="h-4 w-4" />
                  </span>
                  <span className="text-[10px] font-bold font-mono px-2 py-0.5 rounded bg-slate-100 text-slate-705 dark:bg-slate-700 dark:text-slate-300 border border-slate-200 dark:border-slate-650 uppercase">
                    {proj.code}
                  </span>
                </div>

                <h3 className="font-bold text-sm tracking-tight mb-1">{proj.name}</h3>
                {proj.description && (
                  <p className={`text-xs leading-relaxed line-clamp-3 mb-4 ${isDark ? 'text-slate-400' : 'text-slate-600'}`}>
                    {proj.description}
                  </p>
                )}
              </div>

              {/* Progress Bar of tasks assigned to this project */}
              <div className="space-y-2 mt-4 pt-3 border-t border-dashed border-slate-200 dark:border-slate-700">
                <div className="flex justify-between text-xs">
                  <span className="text-slate-400">Tiến độ dự án:</span>
                  <span className="font-semibold">{completedCount}/{totalCount} tasks ({progress}%)</span>
                </div>
                <div className="h-1.5 w-full bg-slate-100 dark:bg-slate-750 rounded-full overflow-hidden">
                  <div 
                    className="h-full rounded-full bg-blue-500 transition-all duration-500" 
                    style={{ width: `${progress}%` }}
                  />
                </div>
                <span className="block text-[10px] text-slate-400 mt-1">Khởi tạo ngày: {new Date(proj.createdAt).toLocaleDateString()}</span>
              </div>

            </div>
          );
        })}
      </div>

      {/* Modal Add Project structure */}
      {isModalOpen && (
        <div className="fixed inset-0 bg-black/60 backdrop-blur-xs flex items-center justify-center z-50 p-4 animate-fade-in">
          <div className={`w-full max-w-md rounded-2xl shadow-xl border overflow-hidden transition-all ${
            isDark ? 'bg-slate-800 border-slate-700' : 'bg-white border-slate-200'
          }`}>
            
            <div className="px-6 py-4 border-b flex items-center justify-between border-slate-200 dark:border-slate-700">
              <h2 className="text-base font-bold tracking-tight">📁 Tạo dự án mới</h2>
              <button onClick={() => setIsModalOpen(false)} className="text-slate-400 hover:text-slate-600">
                <X className="h-5 w-5" />
              </button>
            </div>

            <form onSubmit={handleCreateProject} className="p-6 space-y-4 text-xs">
              {error && (
                <div className="p-2.5 text-xs rounded bg-rose-100 border border-rose-200 text-rose-700">
                  {error}
                </div>
              )}

              {/* Tên Dự Án */}
              <div>
                <label className="block font-semibold mb-1 uppercase tracking-wider text-[10px]">Tên chiến dịch/dự án *</label>
                <input
                  id="proj-form-name"
                  type="text"
                  value={name}
                  onChange={(e) => setName(e.target.value)}
                  placeholder="Ví dụ: Chiến dịch Tết Google ADS 25..."
                  className={`w-full px-3 py-2 rounded-lg border outline-none focus:border-blue-500 ${
                    isDark ? 'bg-slate-900 border-slate-700' : 'bg-slate-50 border-slate-150'
                  }`}
                  required
                />
              </div>

              {/* Mã Dự Án */}
              <div>
                <label className="block font-semibold mb-1 uppercase tracking-wider text-[10px]">Mã viết tắt dự án *</label>
                <input
                  id="proj-form-code"
                  type="text"
                  value={code}
                  onChange={(e) => setCode(e.target.value)}
                  placeholder="Ví dụ: GOOGLE_ADS_TET"
                  className={`w-full px-3 py-2 rounded-lg border outline-none focus:border-blue-500 ${
                    isDark ? 'bg-slate-900 border-slate-700' : 'bg-slate-50 border-slate-150'
                  }`}
                  required
                />
              </div>

              {/* Mô tả chi tiết */}
              <div>
                <label className="block font-semibold mb-1 uppercase tracking-wider text-[10px]">Mô tả tóm tắt nội dung dự án</label>
                <textarea
                  id="proj-form-description"
                  rows={4}
                  value={description}
                  onChange={(e) => setDescription(e.target.value)}
                  placeholder="Điền các link website thuộc sở hữu, mục tiêu KPI ads..."
                  className={`w-full px-3 py-2 rounded-lg border outline-none focus:border-blue-500 ${
                    isDark ? 'bg-slate-900 border-slate-700' : 'bg-slate-50 border-slate-150'
                  }`}
                />
              </div>

              {/* Actions layout */}
              <div className="flex justify-end gap-2.5 pt-4 border-t border-slate-200 dark:border-slate-700">
                <button
                  id="proj-form-cancel"
                  type="button"
                  onClick={() => setIsModalOpen(false)}
                  className={`px-4 py-2 border rounded-xl font-medium ${
                    isDark ? 'border-slate-700 hover:bg-slate-700' : 'border-slate-200 hover:bg-slate-50'
                  }`}
                >
                  Hủy bỏ
                </button>
                <button
                  id="proj-form-submit"
                  type="submit"
                  className="px-4 py-2 bg-blue-600 hover:bg-blue-700 text-white rounded-xl font-bold shadow-md shadow-blue-500/15"
                >
                  Thiết lập danh mục
                </button>
              </div>

            </form>

          </div>
        </div>
      )}

    </div>
  );
}
