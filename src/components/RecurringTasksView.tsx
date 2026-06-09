/**
 * @license
 * SPDX-License-Identifier: Apache-2.0
 */

import React, { useState } from 'react';
import { RecurringTask, User } from '../types';
import { apiService } from '../services/api';
import { 
  RotateCcw, Plus, Trash2, Edit2, Play, Power, 
  ExternalLink, Check, AlertCircle, X, HelpCircle 
} from 'lucide-react';

interface RecurringTasksViewProps {
  recurringTasks: RecurringTask[];
  users: User[];
  currentUser: User;
  isDark: boolean;
  refreshData: () => Promise<void>;
}

export default function RecurringTasksView({ 
  recurringTasks, users, currentUser, isDark, refreshData 
}: RecurringTasksViewProps) {

  const [isFormOpen, setIsFormOpen] = useState(false);
  const [editingTemplate, setEditingTemplate] = useState<RecurringTask | null>(null);
  const [formError, setFormError] = useState<string | null>(null);

  // Form states
  const [title, setTitle] = useState('');
  const [description, setDescription] = useState('');
  const [frequency, setFrequency] = useState<'daily' | 'weekly' | 'monthly'>('daily');
  const [defaultAssigneeId, setDefaultAssigneeId] = useState('');
  const [startDate, setStartDate] = useState('2026-06-09');
  const [relatedUrl, setRelatedUrl] = useState('');

  const isPowerUser = currentUser.role === 'admin' || currentUser.role === 'manager';

  const openCreateModal = () => {
    setEditingTemplate(null);
    setTitle('');
    setDescription('');
    setFrequency('daily');
    setDefaultAssigneeId(users.filter(u => u.role === 'staff')[0]?.id || '');
    setStartDate('2026-06-09');
    setRelatedUrl('');
    setFormError(null);
    setIsFormOpen(true);
  };

  const openEditModal = (tpl: RecurringTask) => {
    setEditingTemplate(tpl);
    setTitle(tpl.title);
    setDescription(tpl.description);
    setFrequency(tpl.frequency);
    setDefaultAssigneeId(tpl.default_assignee_id);
    setStartDate(tpl.start_date);
    setRelatedUrl(tpl.related_url || '');
    setFormError(null);
    setIsFormOpen(true);
  };

  const handleFormSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!title || !defaultAssigneeId || !startDate) {
      setFormError('Vui lòng nhập tiêu đề, người phụ trách và ngày bắt đầu.');
      return;
    }

    try {
      const payload = {
        title,
        description,
        frequency,
        default_assignee_id: defaultAssigneeId,
        start_date: startDate,
        related_url: relatedUrl || null,
        operatorId: currentUser.id,
        operatorName: currentUser.fullName
      };

      if (editingTemplate) {
        await apiService.updateRecurringTask(editingTemplate.id, {
          ...payload,
          is_active: editingTemplate.is_active
        });
      } else {
        await apiService.createRecurringTask(payload);
      }
      setIsFormOpen(false);
      await refreshData();
    } catch (err: any) {
      setFormError(err.message || 'Lỗi lưu dữ liệu cấu hình lặp.');
    }
  };

  const handleToggleActive = async (tpl: RecurringTask) => {
    if (!isPowerUser) return;
    try {
      await apiService.updateRecurringTask(tpl.id, {
        is_active: !tpl.is_active,
        operatorId: currentUser.id,
        operatorName: currentUser.fullName
      });
      await refreshData();
    } catch (err) {
      alert('Không cập nhật được trạng thái kích hoạt.');
    }
  };

  const handleDeleteTemplate = async (tpl: RecurringTask) => {
    if (!isPowerUser) return;
    const confirmDelete = window.confirm(`Bạn có chắc muốn xóa mẫu công việc lặp này?\nTên: "${tpl.title}"\nHệ thống sẽ không tự động tạo công việc từ mẫu này nữa.`);
    if (confirmDelete) {
      try {
        await apiService.deleteRecurringTask(tpl.id, currentUser.id, currentUser.fullName);
        await refreshData();
      } catch (err) {
        alert('Có lỗi xảy ra khi xóa công việc lặp.');
      }
    }
  };

  return (
    <div className="space-y-6">

      {/* Header Info */}
      <div className="flex items-center justify-between">
        <div>
          <h1 className="text-xl font-bold tracking-tight">📅 Công việc cố định hằng ngày</h1>
          <p className="text-xs text-slate-500 mt-1 dark:text-slate-400">
            Hệ thống tự động sinh ra các đầu việc này mỗi sáng cho nhân sự đã cấu hình
          </p>
        </div>
        {isPowerUser && (
          <button
            id="rec-create-btn"
            onClick={openCreateModal}
            className="px-4 py-2 bg-blue-600 hover:bg-blue-700 text-white rounded-xl text-xs font-semibold shadow-md active:scale-95 flex items-center gap-1.5 transition-all"
          >
            <Plus className="h-4 w-4" />
            Cấu hình việc cố định
          </button>
        )}
      </div>

      {/* Instruction alert */}
      <div className={`p-4 rounded-xl border flex items-start gap-3 text-xs leading-relaxed ${
        isDark ? 'bg-slate-900/60 border-slate-800 text-slate-300' : 'bg-slate-50 border-slate-150 text-slate-700'
      }`}>
        <RotateCcw className="h-5 w-5 text-blue-500 shrink-0 mt-0.5" />
        <div>
          <strong>Cơ chế tự động hóa:</strong> Khi nhân sự đăng nhập hoặc khi Dashboard được tải, hệ thống sẽ quét các mẫu công việc cốt lõi này. Nếu hôm nay chưa có công việc lặp nào được tạo cho nhân sự tương ứng, hệ thống sẽ tự sinh ra đầu việc đó với trạng thái <span className="font-semibold text-slate-550 dark:text-slate-300">"Chưa làm"</span>. Admin và Manager có thể dễ dàng kích hoạt hoặc tạm ngưng các tiến trình này bất kỳ lúc nào.
        </div>
      </div>

      {/* Templates List Table */}
      {recurringTasks.length === 0 ? (
        <div className={`p-12 text-center rounded-2xl border ${isDark ? 'bg-slate-800/50 border-slate-700' : 'bg-white border-slate-200'}`}>
          <HelpCircle className="h-10 w-10 text-slate-450 mx-auto mb-2" />
          <span className="block text-sm font-semibold text-slate-500">Chưa có mẫu công việc cố định nào được cấu hình</span>
          {isPowerUser && <p className="text-xs text-slate-400 mt-1">Bấm "Cấu hình việc cố định" ở trên để tạo mới.</p>}
        </div>
      ) : (
        <div className={`border rounded-2xl overflow-hidden shadow-sm ${isDark ? 'bg-slate-800 border-slate-700' : 'bg-white border-slate-200'}`}>
          <div className="overflow-x-auto">
            <table className="w-full text-left border-collapse text-xs">
              <thead>
                <tr className={`border-b font-medium text-slate-450 uppercase tracking-wider ${isDark ? 'bg-slate-900/40 border-slate-700' : 'bg-slate-50/70 border-slate-150'}`}>
                  <th className="p-4">Tiêu đề / Mô tả công việc cố định</th>
                  <th className="p-4">Tần suất</th>
                  <th className="p-4">Người làm mặc định</th>
                  <th className="p-4">Website liên kết</th>
                  <th className="p-4 text-center">Trạng thái</th>
                  {isPowerUser && <th className="p-4 text-right">Thao tác</th>}
                </tr>
              </thead>
              <tbody className="divide-y divide-slate-100 dark:divide-slate-700">
                {recurringTasks.map(tpl => {
                  const assignee = users.find(u => u.id === tpl.default_assignee_id);
                  return (
                    <tr key={tpl.id} className="hover:bg-slate-50/50 dark:hover:bg-slate-900/30 transition-colors">
                      <td className="p-4 max-w-sm">
                        <span className="font-bold block text-sm tracking-tight">{tpl.title}</span>
                        {tpl.description && (
                          <span className={`text-[11px] block mt-1 line-clamp-2 ${isDark ? 'text-slate-400' : 'text-slate-500'}`}>
                            {tpl.description}
                          </span>
                        )}
                        <span className="text-[10px] text-slate-400 block mt-1">Kích hoạt từ: {tpl.start_date}</span>
                      </td>
                      <td className="p-4 uppercase font-bold font-mono text-[10px] text-blue-500">
                        {tpl.frequency === 'daily' ? 'Hằng ngày' : tpl.frequency === 'weekly' ? 'Hằng tuần' : 'Hằng tháng'}
                      </td>
                      <td className="p-4">
                        <div className="flex items-center gap-1.5">
                          <div className="h-5 w-5 rounded-full bg-blue-105 text-blue-700 dark:bg-blue-900/50 dark:text-blue-300 flex items-center justify-center font-bold text-[9px]">
                            {assignee?.fullName.charAt(0) || 'U'}
                          </div>
                          <span className="font-semibold">{assignee?.fullName || 'Vô danh'}</span>
                        </div>
                      </td>
                      <td className="p-4">
                        {tpl.related_url ? (
                          <a 
                            href={tpl.related_url} 
                            target="_blank" 
                            rel="noopener noreferrer" 
                            className="inline-flex items-center gap-1 text-blue-500 font-semibold hover:underline"
                          >
                            <ExternalLink className="h-3 w-3" />
                            {tpl.related_url}
                          </a>
                        ) : (
                          <span className="text-slate-450 dark:text-slate-500 italic">Không có link</span>
                        )}
                      </td>
                      <td className="p-4 text-center">
                        <button
                          id={`rec-toggle-${tpl.id}`}
                          onClick={() => handleToggleActive(tpl)}
                          disabled={!isPowerUser}
                          className={`px-3 py-1 rounded-full text-[10px] font-bold inline-flex items-center gap-1.5 cursor-pointer shadow-xs transition-all ${
                            tpl.is_active 
                              ? 'bg-emerald-100 text-emerald-800 dark:bg-emerald-900/30 dark:text-emerald-400' 
                              : 'bg-rose-100 text-rose-800 dark:bg-rose-900/35 dark:text-rose-400'
                          }`}
                        >
                          <Power className="h-3 w-3" />
                          {tpl.is_active ? 'Hoạt động' : 'Tạm dừng'}
                        </button>
                      </td>
                      {isPowerUser && (
                        <td className="p-4 text-right">
                          <div className="flex items-center justify-end gap-1.5">
                            <button
                              id={`rec-edit-${tpl.id}`}
                              onClick={() => openEditModal(tpl)}
                              className={`p-1.5 rounded hover:bg-blue-50 dark:hover:bg-blue-900/20 text-blue-600 transition-colors`}
                            >
                              <Edit2 className="h-3.5 w-3.5" />
                            </button>
                            <button
                              id={`rec-delete-${tpl.id}`}
                              onClick={() => handleDeleteTemplate(tpl)}
                              className="p-1.5 rounded hover:bg-rose-50 dark:hover:bg-rose-950/20 text-rose-600 transition-colors"
                            >
                              <Trash2 className="h-3.5 w-3.5" />
                            </button>
                          </div>
                        </td>
                      )}
                    </tr>
                  );
                })}
              </tbody>
            </table>
          </div>
        </div>
      )}

      {/* Slide Drawer Custom Forms Modal */}
      {isFormOpen && (
        <div className="fixed inset-0 bg-black/60 backdrop-blur-xs flex items-center justify-center z-50 p-4 animate-fade-in">
          <div className={`w-full max-w-xl rounded-2xl shadow-xl border overflow-hidden transition-all ${
            isDark ? 'bg-slate-800 border-slate-700' : 'bg-white border-slate-200'
          }`}>
            
            <div className="px-6 py-4 border-b flex items-center justify-between border-slate-200 dark:border-slate-700">
              <h2 className="text-base font-bold tracking-tight">
                {editingTemplate ? '📝 Sửa mẫu việc cố định' : '➕ Thêm mẫu việc cố định mới'}
              </h2>
              <button onClick={() => setIsFormOpen(false)} className="text-slate-400 hover:text-slate-600">
                <X className="h-5 w-5" />
              </button>
            </div>

            <form onSubmit={handleFormSubmit} className="p-6 space-y-4">
              {formError && (
                <div className="p-2.5 text-xs rounded bg-rose-100 border border-rose-200 text-rose-700">
                  {formError}
                </div>
              )}

              {/* Title */}
              <div>
                <label className="block text-xs font-semibold mb-1 uppercase tracking-wider">Tên công việc cố định *</label>
                <input
                  id="rec-form-title"
                  type="text"
                  value={title}
                  onChange={(e) => setTitle(e.target.value)}
                  placeholder="Ví dụ: Lập báo cáo theo dõi GG ADS..."
                  className={`w-full px-3 py-2 rounded-lg border text-xs outline-none focus:border-blue-500 ${
                    isDark ? 'bg-slate-900 border-slate-700' : 'bg-slate-550 border-slate-150'
                  }`}
                  required
                />
              </div>

              {/* Assignee / Frequency */}
              <div className="grid grid-cols-2 gap-4">
                <div>
                  <label className="block text-xs font-semibold mb-1 uppercase tracking-wider">Nhân sự phụ trách mặc định *</label>
                  <select
                    id="rec-form-assignee"
                    value={defaultAssigneeId}
                    onChange={(e) => setDefaultAssigneeId(e.target.value)}
                    className={`w-full px-3 py-2 rounded-lg border text-xs outline-none ${
                      isDark ? 'bg-slate-900 border-slate-700' : 'bg-slate-50 border-slate-150'
                    }`}
                    required
                  >
                    <option value="">-- Chọn nhân sự --</option>
                    {users.map(u => (
                      <option key={u.id} value={u.id}>{u.fullName}</option>
                    ))}
                  </select>
                </div>
                <div>
                  <label className="block text-xs font-semibold mb-1 uppercase tracking-wider">Tần suất lập lại</label>
                  <select
                    id="rec-form-frequency"
                    value={frequency}
                    onChange={(e) => setFrequency(e.target.value as any)}
                    className={`w-full px-3 py-2 rounded-lg border text-xs outline-none ${
                      isDark ? 'bg-slate-900 border-slate-700' : 'bg-slate-50 border-slate-150'
                    }`}
                  >
                    <option value="daily">Hằng ngày (Mỗi ngày)</option>
                    <option value="weekly">Hằng tuần (Vào thứ 2)</option>
                    <option value="monthly">Hằng tháng (Vào ngày 1)</option>
                  </select>
                </div>
              </div>

              {/* Dates / Associated website URLs */}
              <div className="grid grid-cols-2 gap-4">
                <div>
                  <label className="block text-xs font-semibold mb-1 uppercase tracking-wider">Ngày kích hoạt cốt lõi *</label>
                  <input
                    id="rec-form-start"
                    type="date"
                    value={startDate}
                    onChange={(e) => setStartDate(e.target.value)}
                    className={`w-full px-3 py-2 rounded-lg border text-xs outline-none focus:border-blue-500 ${
                      isDark ? 'bg-slate-900 border-slate-700' : 'bg-slate-50 border-slate-150'
                    }`}
                    required
                  />
                </div>
                <div>
                  <label className="block text-xs font-semibold mb-1 uppercase tracking-wider">Link website liên quan</label>
                  <input
                    id="rec-form-url"
                    type="url"
                    value={relatedUrl}
                    onChange={(e) => setRelatedUrl(e.target.value)}
                    placeholder="Nhập link (ví dụ: https://quatanglinhphat.com/)"
                    className={`w-full px-3 py-2 rounded-lg border text-xs outline-none focus:border-blue-500 ${
                      isDark ? 'bg-slate-900 border-slate-700' : 'bg-slate-50 border-slate-150'
                    }`}
                  />
                </div>
              </div>

              {/* Description */}
              <div>
                <label className="block text-xs font-semibold mb-1 uppercase tracking-wider">Mô tả công việc cố định</label>
                <textarea
                  id="rec-form-description"
                  rows={3}
                  value={description}
                  onChange={(e) => setDescription(e.target.value)}
                  placeholder="Viết hướng dẫn chuẩn hóa cho đầu việc lặp lại này..."
                  className={`w-full px-3 py-2 rounded-lg border text-xs outline-none focus:border-blue-500 ${
                    isDark ? 'bg-slate-900 border-slate-700' : 'bg-slate-50 border-slate-150'
                  }`}
                />
              </div>

              {/* Decisions layout */}
              <div className="flex justify-end gap-2.5 pt-4 border-t border-slate-200 dark:border-slate-700">
                <button
                  id="rec-form-cancel"
                  type="button"
                  onClick={() => setIsFormOpen(false)}
                  className={`px-4 py-2 border rounded-xl text-xs font-medium ${
                    isDark ? 'border-slate-700 hover:bg-slate-700' : 'border-slate-200 hover:bg-slate-50'
                  }`}
                >
                  Hủy bỏ
                </button>
                <button
                  id="rec-form-submit"
                  type="submit"
                  className="px-4 py-2 bg-blue-600 hover:bg-blue-700 text-white rounded-xl text-xs font-bold shadow-md shadow-blue-500/15"
                >
                  {editingTemplate ? 'Lưu thay đổi' : 'Thiết lập ngay'}
                </button>
              </div>

            </form>

          </div>
        </div>
      )}

    </div>
  );
}
