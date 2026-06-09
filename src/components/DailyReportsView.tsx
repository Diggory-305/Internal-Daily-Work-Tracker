/**
 * @license
 * SPDX-License-Identifier: Apache-2.0
 */

import React, { useState } from 'react';
import { DailyReport, User, Task } from '../types';
import { apiService } from '../services/api';
import { 
  FileText, Plus, ClipboardCheck, Sparkles, Send, 
  Calendar, Users, AlertOctagon, Printer, Search, ArrowRight 
} from 'lucide-react';

interface DailyReportsViewProps {
  reports: DailyReport[];
  users: User[];
  tasks: Task[];
  currentUser: User;
  isDark: boolean;
  refreshData: () => Promise<void>;
}

export default function DailyReportsView({ 
  reports, users, tasks, currentUser, isDark, refreshData 
}: DailyReportsViewProps) {

  const todayStr = '2026-06-09'; // Default today tracking time
  const isPowerUser = currentUser.role === 'admin' || currentUser.role === 'manager';

  // Toggle submission form vs list
  const [activeTab, setActiveTab] = useState<'submit' | 'list'>(currentUser.role === 'staff' ? 'submit' : 'list');

  // Submission Form fields
  const [reportDate, setReportDate] = useState(todayStr);
  const [completed, setCompleted] = useState('');
  const [inProgress, setInProgress] = useState('');
  const [pending, setPending] = useState('');
  const [blockers, setBlockers] = useState('');
  const [planTomorrow, setPlanTomorrow] = useState('');
  const [addNotes, setAddNotes] = useState('');
  const [submitError, setSubmitError] = useState<string | null>(null);
  const [submitSuccess, setSubmitSuccess] = useState(false);

  // Filters for Managers list view
  const [selectedUserFilter, setSelectedUserFilter] = useState('all');
  const [selectedDateFilter, setSelectedDateFilter] = useState(todayStr);

  // Auto compile report from actual tasks in system helper!
  const handleAutoFillReport = () => {
    // Find matching tasks for today for this user
    const userTodayTasks = tasks.filter(t => t.assignee_id === currentUser.id && t.start_date <= reportDate && t.due_date >= reportDate);
    
    const completedTasks = userTodayTasks.filter(t => t.status === 'done').map((t, i) => `${i + 1}. ${t.title} [Hoàn thành]`).join('\n');
    const runningTasks = userTodayTasks.filter(t => t.status === 'doing').map((t, i) => `${i + 1}. ${t.title} [Đang phát triển]`).join('\n');
    const waitingTasks = userTodayTasks.filter(t => t.status === 'todo' || t.status === 'delayed').map((t, i) => `${i + 1}. ${t.title} [Chưa hoàn tất]`).join('\n');

    setCompleted(completedTasks || 'Không có task nào hoàn thành.');
    setInProgress(runningTasks || 'Không có task nào đang triển khai.');
    setPending(waitingTasks || 'Không có task nào tồn đọng.');
    setBlockers('Không có trở ngại lớn nào.');
    setPlanTomorrow('1. Tiếp tục triển khai các công việc tồn đọng và quản trị chiến dịch Google Ads.');
    setAddNotes('Báo cáo tự động tổng hợp từ hệ thống ghi nhận tiến độ công việc.');
  };

  // Submit report handler
  const handleReportSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!completed) {
      setSubmitError('Mục "Công việc đã hoàn thành" là bắt buộc để nộp.');
      return;
    }

    try {
      await apiService.submitDailyReport({
        user_id: currentUser.id,
        report_date: reportDate,
        completed_work: completed,
        in_progress_work: inProgress,
        pending_work: pending,
        blockers,
        tomorrow_plan: planTomorrow,
        notes: addNotes || null,
        operatorName: currentUser.fullName
      });

      setSubmitSuccess(true);
      setSubmitError(null);
      setTimeout(() => setSubmitSuccess(false), 3000);
      await refreshData();
    } catch (err) {
      setSubmitError('Không thể gửi báo cáo lên hệ thống.');
    }
  };

  // Filter reports
  const filteredReports = reports.filter(r => {
    // Staff can only view their own reports unless they are power users!
    if (!isPowerUser && r.user_id !== currentUser.id) return false;

    if (selectedUserFilter !== 'all' && r.user_id !== selectedUserFilter) return false;
    if (selectedDateFilter && r.report_date !== selectedDateFilter) return false;

    return true;
  });

  // Simulator for download PDF / Print layout HTML report
  const handlePrintReport = () => {
    window.print();
  };

  return (
    <div className="space-y-6">

      {/* Header View */}
      <div className="flex flex-col md:flex-row md:items-center justify-between gap-4">
        <div>
          <h1 className="text-xl font-bold tracking-tight">📝 Báo cáo công việc ngày</h1>
          <p className="text-xs text-slate-500 mt-1 dark:text-slate-400">
            Tổng hợp hiệu năng báo cáo hằng ngày của nhân viên thay thế Zalo
          </p>
        </div>

        {/* Tab Selector */}
        <div className="flex border rounded-xl overflow-hidden p-1 bg-slate-100 dark:bg-slate-900 border-slate-200 dark:border-slate-800 self-start text-xs">
          {currentUser.role === 'staff' && (
            <button
              id="report-tab-submit-btn"
              onClick={() => setActiveTab('submit')}
              className={`px-3 py-1.5 rounded-lg font-semibold transition-all ${
                activeTab === 'submit' 
                  ? 'bg-white text-slate-900 shadow-sm dark:bg-slate-850 dark:text-white' 
                  : 'text-slate-500 hover:text-slate-800 dark:hover:text-slate-300'
              }`}
            >
              Gửi báo cáo hôm nay
            </button>
          )}
          <button
            id="report-tab-list-btn"
            onClick={() => setActiveTab('list')}
            className={`px-3 py-1.5 rounded-lg font-semibold transition-all ${
              activeTab === 'list' 
                ? 'bg-white text-slate-900 shadow-sm dark:bg-slate-850 dark:text-white' 
                : 'text-slate-500 hover:text-slate-800 dark:hover:text-slate-300'
            }`}
          >
            {isPowerUser ? 'Tất cả báo cáo' : 'Lịch sử báo cáo của tôi'}
          </button>
        </div>
      </div>

      {/* SUBMIT REPORT VIEW (Visible to staff/everyone who can fill out a report) */}
      {activeTab === 'submit' && (
        <div className="grid grid-cols-1 lg:grid-cols-3 gap-6">
          
          {/* Form Side */}
          <div className={`p-6 rounded-2xl border lg:col-span-2 ${isDark ? 'bg-slate-800 border-slate-700' : 'bg-white border-slate-200'}`}>
            <div className="flex items-center justify-between mb-4 pb-3 border-b border-slate-100 dark:border-slate-700">
              <span className="font-bold flex items-center gap-2">
                <ClipboardCheck className="h-4 w-4 text-blue-500" />
                Mẫu báo cáo quy định hằng ngày
              </span>
              <button
                id="report-autofill-btn"
                type="button"
                onClick={handleAutoFillReport}
                className="px-2.5 py-1 bg-gradient-to-r from-blue-500 to-indigo-600 hover:from-blue-600 hover:to-indigo-700 text-white rounded-lg text-[10px] font-bold flex items-center gap-1 shadow-md transition-all active:scale-95"
                title="Tự động bốc tách dữ liệu tasks hệ thống đã đổi trạng thái hôm nay"
              >
                <Sparkles className="h-3 w-3" />
                Bốc Task Tốc Hành
              </button>
            </div>

            {submitSuccess && (
              <div className="p-3 mb-4 rounded bg-emerald-50 text-emerald-700 border border-emerald-100 text-xs font-semibold">
                🎉 Gửi báo cáo công việc ngày {reportDate} lên hệ thống thành công!
              </div>
            )}
            {submitError && (
              <div className="p-3 mb-4 rounded bg-rose-50 text-rose-700 border border-rose-100 text-xs font-semibold">
                {submitError}
              </div>
            )}

            <form onSubmit={handleReportSubmit} className="space-y-4 text-xs">
              
              {/* Date selection row */}
              <div className="grid grid-cols-2 gap-4">
                <div>
                  <label className="block font-semibold uppercase text-slate-400 tracking-wider mb-1.5 text-[10px]">Ngày báo cáo</label>
                  <input
                    id="report-form-date"
                    type="date"
                    value={reportDate}
                    onChange={(e) => setReportDate(e.target.value)}
                    className={`w-full px-3 py-2 rounded-lg border outline-none ${
                      isDark ? 'bg-slate-900 border-slate-700' : 'bg-slate-50 border-slate-150'
                    }`}
                  />
                </div>
                <div>
                  <label className="block font-semibold uppercase text-slate-400 tracking-wider mb-1.5 text-[10px]">Người gửi</label>
                  <input
                    type="text"
                    value={currentUser.fullName}
                    className={`w-full px-3 py-2 rounded-lg border outline-none opacity-60 ${
                      isDark ? 'bg-slate-900 border-slate-700' : 'bg-slate-50 border-slate-150'
                    }`}
                    disabled
                  />
                </div>
              </div>

              {/* Completed Work */}
              <div>
                <label className="block font-semibold uppercase text-slate-400 tracking-wider mb-1.5 text-[10px]">1. Công việc đã hoàn thành *</label>
                <textarea
                  id="report-form-completed"
                  value={completed}
                  onChange={(e) => setCompleted(e.target.value)}
                  rows={3}
                  placeholder="Điền các task đã hoàn thiện trong ngày..."
                  className={`w-full px-3 py-2 rounded-lg border outline-none focus:border-blue-500 ${
                    isDark ? 'bg-slate-900 border-slate-700' : 'bg-slate-50 border-slate-150'
                  }`}
                  required
                />
              </div>

              {/* In Progress */}
              <div>
                <label className="block font-semibold uppercase text-slate-400 tracking-wider mb-1.5 text-[10px]">2. Công việc đang làm</label>
                <textarea
                  id="report-form-inprogress"
                  value={inProgress}
                  onChange={(e) => setInProgress(e.target.value)}
                  rows={2}
                  placeholder="Đầu việc đang phát triển chuyển giao dở dang chưa chốt hoàn thành..."
                  className={`w-full px-3 py-2 rounded-lg border outline-none focus:border-blue-500 ${
                    isDark ? 'bg-slate-900 border-slate-700' : 'bg-slate-50 border-slate-150'
                  }`}
                />
              </div>

              {/* Pending */}
              <div>
                <label className="block font-semibold uppercase text-slate-400 tracking-wider mb-1.5 text-[10px]">3. Công việc tồn đọng (Trễ hạn/Chưa làm)</label>
                <textarea
                  id="report-form-pending"
                  value={pending}
                  onChange={(e) => setPending(e.target.value)}
                  rows={2}
                  placeholder="Task trễ hoặc task chưa bắt đầu xử lý do thiếu nguyên vật liệu/thời gian..."
                  className={`w-full px-3 py-2 rounded-lg border outline-none focus:border-blue-500 ${
                    isDark ? 'bg-slate-900 border-slate-700' : 'bg-slate-50 border-slate-150'
                  }`}
                />
              </div>

              {/* Blockers */}
              <div>
                <label className="block font-semibold uppercase text-slate-400 tracking-wider mb-1.5 text-[10px]">4. Khó khăn / Vấn đề gặp phải</label>
                <textarea
                  id="report-form-blockers"
                  value={blockers}
                  onChange={(e) => setBlockers(e.target.value)}
                  rows={2}
                  placeholder="Xung đột code, sập mạng ADS, feedback từ đối tác, khách hàng chậm trễ phản hồi..."
                  className={`w-full px-3 py-2 rounded-lg border outline-none focus:border-blue-500 ${
                    isDark ? 'bg-slate-900 border-slate-700' : 'bg-slate-50 border-slate-150'
                  }`}
                />
              </div>

              {/* Tomorrow Plan */}
              <div>
                <label className="block font-semibold uppercase text-slate-400 tracking-wider mb-1.5 text-[10px]">5. Dự kiến kế hoạch ngày mai</label>
                <textarea
                  id="report-form-tomorrow"
                  value={planTomorrow}
                  onChange={(e) => setPlanTomorrow(e.target.value)}
                  rows={2}
                  placeholder="Phác thảo các công việc chính cần phân bổ xử lý ngày mai..."
                  className={`w-full px-3 py-2 rounded-lg border outline-none focus:border-blue-550 ${
                    isDark ? 'bg-slate-900 border-slate-700' : 'bg-slate-50 border-slate-150'
                  }`}
                />
              </div>

              {/* Notes */}
              <div>
                <label className="block font-semibold uppercase text-slate-400 tracking-wider mb-1.5 text-[10px]">Ghi chú thêm</label>
                <textarea
                  id="report-form-notes"
                  value={addNotes}
                  onChange={(e) => setAddNotes(e.target.value)}
                  rows={1}
                  placeholder="Đề xuất, xin nghỉ phép, ghi chú tiến độ khác..."
                  className={`w-full px-3 py-2 rounded-lg border outline-none focus:border-blue-500 ${
                    isDark ? 'bg-slate-900 border-slate-700' : 'bg-slate-50 border-slate-150'
                  }`}
                />
              </div>

              <div className="flex justify-end pt-3">
                <button
                  id="report-submit-btn"
                  type="submit"
                  className="px-5 py-2.5 bg-blue-600 hover:bg-blue-700 text-white rounded-xl text-xs font-bold shadow-md shadow-blue-500/15 flex items-center gap-1.5 active:scale-95 transition-all"
                >
                  <Send className="h-3.5 w-3.5" />
                  Gửi báo cáo ngày
                </button>
              </div>

            </form>
          </div>

          {/* Quick tips side */}
          <div className="space-y-4">
            
            <div className={`p-5 rounded-2xl border ${isDark ? 'bg-slate-800 border-slate-700' : 'bg-white border-slate-200'}`}>
              <span className="font-bold block text-sm mb-2 text-blue-500">Bốc Task Tốc Hành là gì?</span>
              <p className="text-xs text-slate-500 dark:text-slate-400 leading-relaxed">
                Hệ thống này cực kỳ thông minh. Bạn không cần phải nhớ những gì bạn đã làm hôm nay để viết báo cáo. Chỉ cần nhấp vào nút <strong>"Bốc Task Tốc Hành"</strong>, máy chủ sẽ tự động lục tìm tất cả các đầu công việc được chỉ định cho bạn hôm nay, lọc ra những task <strong>Hoàn thành</strong>, <strong>Đang làm</strong>, <strong>Chờ duyệt</strong> và tự động điền trực tiếp vào mẫu báo cáo theo mẫu chuyên nghiệp!
              </p>
            </div>

            <div className={`p-5 rounded-2xl border ${isDark ? 'bg-slate-800 border-slate-700' : 'bg-white border-slate-200'}`}>
              <span className="font-bold block text-sm mb-2 text-rose-500 flex items-center gap-1.5">
                <AlertOctagon className="h-4 w-4" />
                Lưu ý quan trọng
              </span>
              <ul className="text-xs text-slate-500 dark:text-slate-400 list-disc list-inside space-y-1.5 leading-relaxed">
                <li>Báo cáo phải nộp đúng ngày trước 18:00 hằng ngày.</li>
                <li>Mọi chỉnh sửa sau giờ khóa sổ cần được Manager phê chuẩn chỉnh sửa.</li>
                <li>Nội dung công việc hoàn thành phải ghi chú rõ ràng kết quả cụ thể.</li>
              </ul>
            </div>

          </div>

        </div>
      )}

      {/* REPORTS HISTORICAL GRID SECTION */}
      {activeTab === 'list' && (
        <div className="space-y-4">
          
          {/* List Search & Aggregators Filters Header */}
          <div className={`p-4 rounded-xl border grid grid-cols-1 md:grid-cols-3 gap-3 ${
            isDark ? 'bg-slate-800 border-slate-700' : 'bg-white border-slate-200'
          }`}>
            
            {/* Filter Date */}
            <div>
              <label className="block text-[10px] font-semibold text-slate-400 uppercase tracking-widest mb-1">Theo ngày báo cáo</label>
              <input
                id="report-list-filter-date"
                type="date"
                value={selectedDateFilter}
                onChange={(e) => setSelectedDateFilter(e.target.value)}
                className={`w-full px-2.5 py-1.5 rounded-lg border text-xs outline-none ${
                  isDark ? 'bg-slate-900 border-slate-700' : 'bg-slate-50 border-slate-150'
                }`}
              />
            </div>

            {/* Filter Personnel (Only for Managers/Admin) */}
            {isPowerUser ? (
              <div>
                <label className="block text-[10px] font-semibold text-slate-400 uppercase tracking-widest mb-1">Theo nhân sự</label>
                <select
                  id="report-list-filter-user"
                  value={selectedUserFilter}
                  onChange={(e) => setSelectedUserFilter(e.target.value)}
                  className={`w-full px-2.5 py-1.5 rounded-lg border text-xs outline-none ${
                    isDark ? 'bg-slate-900 border-slate-700' : 'bg-slate-50 border-slate-150'
                  }`}
                >
                  <option value="all">👥 Tất cả nhân sự</option>
                  {users.filter(u => u.role === 'staff').map(u => (
                    <option key={u.id} value={u.id}>{u.fullName}</option>
                  ))}
                </select>
              </div>
            ) : (
              <div>
                <label className="block text-[10px] font-semibold text-slate-400 uppercase tracking-widest mb-1">Nhân sự gửi báo cáo</label>
                <div className={`w-full px-2.5 py-1.5 rounded-lg border text-xs font-semibold ${isDark ? 'bg-slate-900/40 border-slate-700' : 'bg-slate-50 border-slate-150'}`}>
                  👤 {currentUser.fullName}
                </div>
              </div>
            )}

            {/* Print trigger */}
            <div className="flex items-end">
              <button
                id="report-print-btn"
                onClick={handlePrintReport}
                className="w-full py-1.5 bg-sky-600 hover:bg-sky-700 text-white rounded-lg text-xs font-bold transition-all shadow-md active:scale-95 flex items-center justify-center gap-1.5"
              >
                <Printer className="h-4 w-4" />
                In / Xuất Báo Cáo Doanh Nghiệp
              </button>
            </div>

          </div>

          {/* Historical compiled lists cards rendering */}
          {filteredReports.length === 0 ? (
            <div className={`p-12 text-center rounded-2xl border ${isDark ? 'bg-slate-800/50 border-slate-700' : 'bg-white border-slate-200'}`}>
              <FileText className="h-10 w-10 text-slate-350 dark:text-slate-600 mx-auto mb-2" />
              <span className="block text-sm font-semibold text-slate-500">Chưa ghi nhận báo cáo nào thỏa điều kiện</span>
              <p className="text-xs text-slate-400 mt-1">Thay đổi cụm ngày hoặc chuyển sang nhân viên khác để rà soát.</p>
            </div>
          ) : (
            <div className="space-y-4 no-print">
              {filteredReports.map(rep => {
                const author = users.find(u => u.id === rep.user_id);
                return (
                  <div 
                    key={rep.id} 
                    className={`p-6 rounded-2xl border shadow-xs transition-all ${
                      isDark ? 'bg-slate-800 border-slate-700 hover:border-slate-600' : 'bg-white border-slate-200 hover:border-slate-300'
                    }`}
                  >
                    
                    {/* Author block and dates */}
                    <div className="flex items-center justify-between pb-3.5 border-b border-light border-dashed border-slate-200 dark:border-slate-700">
                      <div className="flex items-center gap-2">
                        <div className="h-7 w-7 rounded-full bg-blue-100 text-blue-700 dark:bg-blue-900/40 dark:text-blue-300 font-bold flex items-center justify-center text-xs">
                          {author?.fullName.charAt(0) || 'U'}
                        </div>
                        <div>
                          <span className="font-bold block text-sm text-slate-850 dark:text-white leading-none">{author?.fullName || 'Nhân sự ẩn danh'}</span>
                          <span className="text-[10px] text-slate-400 block mt-0.5">{author?.email} • Vị trí: {author?.role.toUpperCase()}</span>
                        </div>
                      </div>
                      <span className="text-xs font-semibold px-2.5 py-1 bg-slate-100 dark:bg-slate-900 rounded-lg flex items-center gap-1 border border-slate-200 dark:border-slate-800">
                        <Calendar className="h-3.5 w-3.5 text-blue-500" />
                        Báo cáo ngày: {rep.report_date}
                      </span>
                    </div>

                    {/* Report structured details segments */}
                    <div className="mt-4 grid grid-cols-1 md:grid-cols-2 gap-4 text-xs">
                      
                      {/* Completed */}
                      <div className="space-y-1">
                        <span className="font-bold text-emerald-600 dark:text-emerald-400 uppercase tracking-wider block text-[10px]">1. Công việc đã hoàn thành:</span>
                        <div className={`p-3 rounded-xl border whitespace-pre-wrap leading-relaxed ${isDark ? 'bg-slate-900/40 border-slate-800' : 'bg-slate-50/50 border-slate-100'}`}>
                          {rep.completed_work}
                        </div>
                      </div>

                      {/* In Progress */}
                      {rep.in_progress_work && (
                        <div className="space-y-1">
                          <span className="font-bold text-sky-600 dark:text-sky-400 uppercase tracking-wider block text-[10px]">2. Chỉ tiêu đang thực hiện:</span>
                          <div className={`p-3 rounded-xl border whitespace-pre-wrap leading-relaxed ${isDark ? 'bg-slate-900/40 border-slate-800' : 'bg-slate-50/50 border-slate-100'}`}>
                            {rep.in_progress_work}
                          </div>
                        </div>
                      )}

                      {/* Pending */}
                      {rep.pending_work && (
                        <div className="space-y-1">
                          <span className="font-bold text-amber-600 dark:text-amber-450 uppercase tracking-wider block text-[10px]">3. Việc còn tồn đọng:</span>
                          <div className={`p-3 rounded-xl border whitespace-pre-wrap leading-relaxed ${isDark ? 'bg-slate-900/40 border-slate-800' : 'bg-slate-50/50 border-slate-100'}`}>
                            {rep.pending_work}
                          </div>
                        </div>
                      )}

                      {/* Blockers */}
                      {rep.blockers && (
                        <div className="space-y-1">
                          <span className="font-bold text-rose-600 dark:text-rose-400 uppercase tracking-wider block text-[10px]">4. Trở ngại / Sự cố dấp phải:</span>
                          <div className={`p-3 rounded-xl border whitespace-pre-wrap leading-relaxed ${isDark ? 'bg-slate-900/40 border-slate-800' : 'bg-slate-50/50 border-slate-100'}`}>
                            {rep.blockers}
                          </div>
                        </div>
                      )}

                      {/* Plan Tomorrow */}
                      {rep.tomorrow_plan && (
                        <div className="space-y-1 md:col-span-2">
                          <span className="font-bold text-blue-600 dark:text-blue-400 uppercase tracking-wider block text-[10px]">5. Dự định hành động ngày mai:</span>
                          <div className={`p-3 rounded-xl border whitespace-pre-wrap leading-relaxed ${isDark ? 'bg-slate-900/40 border-slate-800' : 'bg-slate-50/50 border-slate-100'}`}>
                            {rep.tomorrow_plan}
                          </div>
                        </div>
                      )}

                      {/* Extra Notes */}
                      {rep.notes && (
                        <div className="space-y-0.5 md:col-span-2">
                          <span className="text-slate-400 tracking-wider block font-mono text-[9px] uppercase">Ghi nhận bổ sung:</span>
                          <p className="italic text-slate-500 font-medium pl-1">{rep.notes}</p>
                        </div>
                      )}

                    </div>

                    {/* Footer log timer */}
                    <div className="mt-4 pt-3 border-t text-right text-[10px] text-slate-400">
                      Gửi lúc: {new Date(rep.created_at || '').toLocaleTimeString()} - Cập nhật cuối: {new Date(rep.updated_at || '').toLocaleString()}
                    </div>

                  </div>
                );
              })}
            </div>
          )}

          {/* PRINT-ONLY EMBEDDED SHEET LAYOUTS FOR COMPLIANCE */}
          <div className="hidden print:block p-8 bg-white text-slate-900 text-xs font-sans space-y-6">
            <div className="text-center space-y-1 pb-4 border-b">
              <span className="text-sm font-bold block uppercase tracking-wider">HỆ THỐNG DAILY WORK TRACKER - BÁO CÁO CÔNG TY</span>
              <p className="text-xs">Đồng bộ tự bốc tách báo cáo Zalo nhân sự • Ngày in: {new Date().toLocaleDateString()}</p>
            </div>
            {filteredReports.map(rep => {
              const autor = users.find(u => u.id === rep.user_id);
              return (
                <div key={rep.id} className="p-4 border rounded-lg space-y-3 break-inside-avoid">
                  <div className="flex justify-between border-b pb-1 font-semibold text-sm">
                    <span>Nhân viên: {autor?.fullName}</span>
                    <span>Ngày: {rep.report_date}</span>
                  </div>
                  <div>
                    <strong>1. Công việc hoàn thành:</strong>
                    <p className="bg-slate-50 p-2 rounded whitespace-pre-wrap">{rep.completed_work}</p>
                  </div>
                  {rep.in_progress_work && (
                    <div>
                      <strong>2. Đang thực thi:</strong>
                      <p className="bg-slate-50 p-2 rounded whitespace-pre-wrap">{rep.in_progress_work}</p>
                    </div>
                  )}
                  {rep.tomorrow_plan && (
                    <div>
                      <strong>3. Kế hoạch ngày mai:</strong>
                      <p className="bg-slate-50 p-2 rounded whitespace-pre-wrap">{rep.tomorrow_plan}</p>
                    </div>
                  )}
                </div>
              );
            })}
          </div>

        </div>
      )}

    </div>
  );
}
