/**
 * @license
 * SPDX-License-Identifier: Apache-2.0
 */

import React, { useState } from 'react';
import { Task, User, DailyReport, ActivityLog } from '../types';
import { 
  BarChart2, FileSpreadsheet, Download, RefreshCw, 
  Clock, ShieldAlert, CheckSquare, Layers, Award, Calendar 
} from 'lucide-react';

interface StatisticsViewProps {
  tasks: Task[];
  users: User[];
  reports: DailyReport[];
  activityLogs: ActivityLog[];
  currentUser: User;
  isDark: boolean;
}

export default function StatisticsView({ 
  tasks, users, reports, activityLogs, currentUser, isDark 
}: StatisticsViewProps) {

  const [exportType, setExportType] = useState<'excel' | 'pdf'>('excel');
  const [selectedStaff, setSelectedStaff] = useState('all');
  const [simulationResult, setSimulationResult] = useState<string | null>(null);

  // Filter accounts
  const staffMembers = users.filter(u => u.role === 'staff');

  // Multi-metrics calculations
  const totalTasks = tasks.length;
  const doneTasks = tasks.filter(t => t.status === 'done').length;
  const inProgressTasks = tasks.filter(t => t.status === 'doing').length;
  const pendingTasks = tasks.filter(t => t.status === 'todo').length;
  const delayedTasks = tasks.filter(t => t.status === 'delayed').length;

  const schoolAvgDoneRate = totalTasks > 0 ? Math.round((doneTasks / totalTasks) * 100) : 0;

  // Process activity log statistics
  const currentLogs = activityLogs.slice(0, 50); // limit to recent 50

  // Export report simulation logic
  const handleExportSimulation = () => {
    let text = '';
    const staffObj = users.find(u => u.id === selectedStaff);
    const staffName = staffObj ? staffObj.fullName : 'Tất cả nhân sự';
    const exportedTasks = tasks.filter(t => selectedStaff === 'all' || t.assignee_id === selectedStaff);

    if (exportType === 'excel') {
      text = `BẢNG DANH SÁCH EXCEL KHẢO SÁT HIỆU QUẢ CÔNG VIỆC\n`;
      text += `Nhân sự: ${staffName} | Ngày xuất: 09/06/2026\n`;
      text += `===================================================================================================\n`;
      text += `ID\t| Tên công việc\t\t\t\t| Loại\t| Trạng thái\t| Ngày bắt đầu\t| Deadline\t| Hoàn thành lúc\n`;
      text += `---------------------------------------------------------------------------------------------------\n`;
      exportedTasks.forEach(t => {
        text += `${t.id}\t| ${t.title.padEnd(40, ' ')}\t| ${t.task_type}\t| ${t.status}\t| ${t.start_date}\t| ${t.due_date}\t| ${t.completed_at || 'N/A'}\n`;
      });
      text += `===================================================================================================`;
    } else {
      text = `========================================================================\n`;
      text += `     BÁO CÁO PHÂN TÍCH HIỆU SUẤT NHÂN SỰ CHUYÊN NGHIỆP (PDF)\n`;
      text += `========================================================================\n`;
      text += `Họ và tên: ${staffName}\n`;
      text += `Ngày tổng hợp: 09/06/2026\n\n`;
      text += `Tóm tắt các thông số chủ chốt:\n`;
      text += `- Tổng số công việc được bàn giao: ${exportedTasks.length}\n`;
      text += `- Đã hoàn thành: ${exportedTasks.filter(item => item.status === 'done').length}\n`;
      text += `- Đang triển khai: ${exportedTasks.filter(item => item.status === 'doing').length}\n`;
      text += `- Trễ hạn: ${exportedTasks.filter(item => item.status === 'delayed').length}\n`;
      text += `- Tỷ lệ cam kết hoàn thành đạt: ${exportedTasks.length > 0 ? Math.round((exportedTasks.filter(item => item.status === 'done').length / exportedTasks.length) * 100) : 0}%\n\n`;
      text += `Đánh giá chung của Manager: Nhân sự duy trì tiến trình công việc tương đối tốt, các chỉ số hoạt động bình ổn.\n`;
      text += `========================================================================`;
    }

    setSimulationResult(text);
  };

  return (
    <div className="space-y-6 font-sans">
      
      {/* Header Info */}
      <div className="flex items-center justify-between">
        <div>
          <h1 className="text-xl font-bold tracking-tight">📊 Thống kê hiệu suất & Log hệ thống</h1>
          <p className="text-xs text-slate-500 mt-1 dark:text-slate-400">
            Xem báo cáo đồ họa tổng quát năng suất, phân tích hoạt động của cơ quan và quản trị hành vi
          </p>
        </div>
      </div>

      {/* Overview Analytics Bar Gauge */}
      <div className="grid grid-cols-1 lg:grid-cols-3 gap-6">

        {/* Graph 1: Efficiency Curve */}
        <div className={`p-6 rounded-2xl border ${isDark ? 'bg-slate-800 border-slate-700' : 'bg-white border-slate-200'}`}>
          <h2 className="text-xs font-bold uppercase tracking-wider text-slate-400 mb-4">Tổng quan phân bổ tasks</h2>
          
          <div className="grid grid-cols-4 gap-2 h-44 items-end pt-4 pb-2 border-b">
            {[
              { label: 'Xong', val: doneTasks, pct: totalTasks > 0 ? (doneTasks / totalTasks) : 0, color: 'bg-emerald-500' },
              { label: 'Đang làm', val: inProgressTasks, pct: totalTasks > 0 ? (inProgressTasks / totalTasks) : 0, color: 'bg-sky-500' },
              { label: 'Chờ', val: pendingTasks, pct: totalTasks > 0 ? (pendingTasks / totalTasks) : 0, color: 'bg-indigo-400' },
              { label: 'Trễ', val: delayedTasks, pct: totalTasks > 0 ? (delayedTasks / totalTasks) : 0, color: 'bg-rose-500' },
            ].map(col => (
              <div key={col.label} className="flex flex-col items-center h-full justify-end space-y-2">
                <span className="text-[10px] font-bold">{col.val}</span>
                <div className="w-8 bg-slate-100 dark:bg-slate-705 rounded-t-md overflow-hidden flex-1 flex items-end">
                  <div 
                    className={`w-full rounded-t-md transition-all duration-700 ${col.color}`} 
                    style={{ height: `${Math.max(col.pct * 100, 4)}%` }}
                  />
                </div>
                <span className="text-[10px] text-slate-400 font-medium whitespace-nowrap">{col.label}</span>
              </div>
            ))}
          </div>

          <div className="mt-4 flex items-center justify-between text-xs pt-1">
            <span className="text-slate-400">Hiệu năng trung bình:</span>
            <span className="font-extrabold text-emerald-500">{schoolAvgDoneRate}% đạt yêu cầu</span>
          </div>
        </div>

        {/* Graph 2: Productivity Metric Cards */}
        <div className={`p-6 rounded-2xl border flex flex-col justify-between ${isDark ? 'bg-slate-800 border-slate-700' : 'bg-white border-slate-200'}`}>
          <div>
            <h2 className="text-xs font-bold uppercase tracking-wider text-slate-400 mb-4">Chỉ số cam kết hoạt động</h2>
            
            <div className="space-y-4">
              <div>
                <div className="flex justify-between text-xs mb-1">
                  <span className="font-semibold text-slate-450 dark:text-slate-450 uppercase text-[9px] tracking-wider">Chỉ số kpi hoàn thành công việc của tháng:</span>
                  <span className="font-bold">85%</span>
                </div>
                <div className="h-2 w-full bg-slate-100 dark:bg-slate-700 rounded-full overflow-hidden">
                  <div className="h-full bg-gradient-to-r from-blue-500 to-indigo-500 rounded-full" style={{ width: '85%' }} />
                </div>
              </div>

              <div>
                <div className="flex justify-between text-xs mb-1">
                  <span className="font-semibold text-slate-450 dark:text-slate-450 uppercase text-[9px] tracking-wider">Báo cáo chuẩn giờ đóng sổ (trước 18h00):</span>
                  <span className="font-bold">92%</span>
                </div>
                <div className="h-2 w-full bg-slate-150 dark:bg-slate-700 rounded-full overflow-hidden">
                  <div className="h-full bg-gradient-to-r from-emerald-500 to-teal-500 rounded-full" style={{ width: '92%' }} />
                </div>
              </div>
            </div>
          </div>

          <div className={`mt-4 p-3 rounded-xl border flex items-center gap-2.5 ${isDark ? 'bg-slate-900/60 border-slate-800' : 'bg-slate-50 border-slate-150'}`}>
            <Award className="h-5 w-5 text-amber-500 shrink-0" />
            <div className="text-xs leading-normal text-slate-500 dark:text-slate-400">
              Nhân viên xuất sắc nhất tuần: <strong className="text-slate-800 dark:text-white">Khan</strong> - Hoàn thành 14 tasks lặp và 5 tasks dự án không lỗi phát sinh.
            </div>
          </div>
        </div>

        {/* EXCEL/PDF EXPORTERS */}
        <div className={`p-6 rounded-2xl border flex flex-col justify-between ${isDark ? 'bg-slate-800 border-slate-700' : 'bg-white border-slate-200'}`}>
          <div>
            <h2 className="text-xs font-bold uppercase tracking-wider text-slate-400 mb-3">Xuất báo cáo năng suất nhân sự</h2>
            <p className="text-[11px] text-slate-500 dark:text-slate-400 mb-4">
              Sinh nhanh tệp Excel danh sách công việc hoặc bản phân tích PDF dạng văn bản biên nhận cho tổng giám đốc:
            </p>

            <div className="space-y-3 font-medium text-xs">
              
              {/* Select format */}
              <div className="flex gap-2">
                <button
                  id="stat-fmt-excel"
                  onClick={() => setExportType('excel')}
                  className={`flex-1 py-1.5 rounded-lg border font-bold transition-all ${
                    exportType === 'excel' ? 'bg-blue-50 border-blue-300 text-blue-600 dark:bg-blue-950/20' : 'border-slate-200 dark:border-slate-700'
                  }`}
                >
                  Excel Sheet
                </button>
                <button
                  id="stat-fmt-pdf"
                  onClick={() => setExportType('pdf')}
                  className={`flex-1 py-1.5 rounded-lg border font-bold transition-all ${
                    exportType === 'pdf' ? 'bg-blue-50 border-blue-300 text-blue-600 dark:bg-blue-950/20' : 'border-slate-200 dark:border-slate-700'
                  }`}
                >
                  PDF Document
                </button>
              </div>

              {/* Select assignee */}
              <div>
                <select
                  id="stat-export-user-select"
                  value={selectedStaff}
                  onChange={(e) => setSelectedStaff(e.target.value)}
                  className={`w-full px-2.5 py-1.5 rounded-lg border outline-none ${
                    isDark ? 'bg-slate-900 border-slate-700' : 'bg-slate-50 border-slate-150'
                  }`}
                >
                  <option value="all">📁 Xuất mọi nhân viên</option>
                  {users.map(u => (
                    <option key={u.id} value={u.id}>{u.fullName} ({u.role})</option>
                  ))}
                </select>
              </div>

            </div>
          </div>

          <button
            id="stat-export-run-btn"
            onClick={handleExportSimulation}
            className="w-full mt-4 py-2 bg-blue-600 hover:bg-blue-700 text-white rounded-xl text-xs font-bold shadow-md shadow-blue-500/15 flex items-center justify-center gap-1.5 transition-all"
          >
            <Download className="h-4 w-4" />
            Sinh kết xuất báo cáo nhanh
          </button>
        </div>

      </div>

      {simulationResult && (
        <div className={`p-4 rounded-xl border relative font-mono text-xs overflow-x-auto whitespace-pre ${
          isDark ? 'bg-slate-905 border-slate-700' : 'bg-slate-80 border-slate-200'
        }`}>
          <button 
            onClick={() => setSimulationResult(null)} 
            className="absolute top-2 right-2 p-1 text-rose-500 font-bold hover:bg-rose-50 dark:hover:bg-rose-950/20 rounded font-sans text-[10px]"
          >
            Đóng Xem Trước
          </button>
          {simulationResult}
        </div>
      )}

      {/* ACTIVITY LOGS (AUDITING SYSTEM LOGS) */}
      <div className={`p-6 rounded-2xl border ${isDark ? 'bg-slate-800 border-slate-700' : 'bg-white border-slate-200'}`}>
        <div className="flex items-center justify-between mb-4 pb-2 border-b border-light border-slate-200 dark:border-slate-750">
          <h2 className="text-sm font-bold tracking-tight">🔎 Nhật ký hoạt động doanh nghiệp (Activity Logs)</h2>
          <span className="text-[10px] bg-amber-50 text-amber-800 border border-amber-200 font-mono px-2 py-0.5 rounded">
            Kiểm tra bảo an nghiêm ngặt
          </span>
        </div>

        <p className="text-xs text-slate-500 dark:text-slate-400 mb-4 leading-normal">
          Tự động ghi nhận tất cả hành động thêm, sửa, xóa, nộp báo cáo hoặc giao việc để đảm bảo tính minh bạch, hạn chế việc gian lận tiến độ.
        </p>

        {currentLogs.length === 0 ? (
          <div className="p-8 text-center text-slate-400 italic text-xs">
            Chưa phát hiện hoạt động nào.
          </div>
        ) : (
          <div className="overflow-y-auto max-h-[350px] space-y-2 pr-1">
            {currentLogs.map(log => (
              <div 
                key={log.id} 
                className={`p-3 rounded-xl border flex items-start gap-3 transition-colors ${
                  isDark ? 'bg-slate-900/60 border-slate-800 hover:bg-slate-900' : 'bg-slate-50/50 border-slate-100 hover:bg-slate-50'
                }`}
              >
                <div className="h-6 w-6 shrink-0 bg-blue-100 text-blue-750 dark:bg-blue-900/40 dark:text-blue-300 font-bold flex items-center justify-center rounded-lg text-[10px]">
                  {log.username.charAt(0).toUpperCase()}
                </div>
                
                <div className="flex-1 text-xs space-y-0.5 leading-normal">
                  <div className="flex justify-between items-center text-[11px]">
                    <span className="font-bold text-slate-800 dark:text-slate-100">
                      {log.username} <span className="font-normal text-slate-400">({log.action})</span>
                    </span>
                    <span className="text-[10px] font-mono text-slate-400 flex items-center gap-1">
                      <Clock className="h-3 w-3" />
                      {new Date(log.created_at).toLocaleString()}
                    </span>
                  </div>
                  <p className="text-slate-600 dark:text-slate-400">{log.details}</p>
                </div>
              </div>
            ))}
          </div>
        )}
      </div>

    </div>
  );
}
