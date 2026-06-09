/**
 * @license
 * SPDX-License-Identifier: Apache-2.0
 */

import { Task, User, DailyReport, Project } from '../types';
import { 
  CheckCircle, PlayCircle, AlertTriangle, FileText, 
  Calendar, RotateCcw, TrendingUp, Users, HeartHandshake, Briefcase
} from 'lucide-react';

interface DashboardViewProps {
  tasks: Task[];
  users: User[];
  reports: DailyReport[];
  projects: Project[];
  currentUser: User;
  isDark: boolean;
  onNavigate: (tab: string) => void;
}

export default function DashboardView({ 
  tasks, users, reports, projects, currentUser, isDark, onNavigate 
}: DashboardViewProps) {
  
  const todayStr = '2026-06-09'; // Anchored to company working frame day

  // Filter tasks for today
  const todayTasks = tasks.filter(t => t.start_date <= todayStr && t.due_date >= todayStr);
  
  // Stats counters
  const totalToday = todayTasks.length;
  const doneToday = todayTasks.filter(t => t.status === 'done').length;
  const doingToday = todayTasks.filter(t => t.status === 'doing').length;
  const delayedToday = todayTasks.filter(t => t.status === 'delayed' || (t.status !== 'done' && t.due_date < todayStr)).length;
  const fixedToday = todayTasks.filter(t => t.task_type === 'recurring').length;
  
  // Calculate completion percentage
  const completionRate = totalToday > 0 ? Math.round((doneToday / totalToday) * 100) : 0;

  // Staff report compliance tracking
  const staffUsers = users.filter(u => u.role === 'staff');
  const submittedStaffIds = reports
    .filter(r => r.report_date === todayStr)
    .map(r => r.user_id);
  const pendingReportUsers = staffUsers.filter(u => !submittedStaffIds.includes(u.id));

  // Task Status Distribution (All tasks)
  const statusCounts = {
    todo: tasks.filter(t => t.status === 'todo').length,
    doing: tasks.filter(t => t.status === 'doing').length,
    review: tasks.filter(t => t.status === 'review').length,
    done: tasks.filter(t => t.status === 'done').length,
    delayed: tasks.filter(t => t.status === 'delayed').length,
    paused: tasks.filter(t => t.status === 'paused').length,
  };

  // Task Type Distribution
  const typeCounts = {
    new: tasks.filter(t => t.task_type === 'new').length,
    recurring: tasks.filter(t => t.task_type === 'recurring').length,
    incident: tasks.filter(t => t.task_type === 'incident').length,
    project: tasks.filter(t => t.task_type === 'project').length,
  };

  // Staff accomplishment ranking (percentage done)
  const staffEfficiency = staffUsers.map(st => {
    const stTasks = tasks.filter(t => t.assignee_id === st.id);
    const totalCount = stTasks.length;
    const doneCount = stTasks.filter(t => t.status === 'done').length;
    const pct = totalCount > 0 ? Math.round((doneCount / totalCount) * 100) : 0;
    return {
      name: st.fullName,
      total: totalCount,
      done: doneCount,
      percent: pct
    };
  }).sort((a, b) => b.percent - a.percent);

  return (
    <div className="space-y-6">
      
      {/* Banner introduction card */}
      <div className={`p-6 rounded-2xl border flex flex-col md:flex-row items-start md:items-center justify-between gap-4 transition-colors ${
        isDark ? 'bg-gradient-to-r from-blue-950/40 to-slate-800 border-slate-700' : 'bg-gradient-to-r from-blue-50 to-indigo-50 border-blue-100'
      }`}>
        <div>
          <h1 className="text-xl font-bold tracking-tight">Xin chào, {currentUser.fullName}! 👋</h1>
          <p className={`text-xs mt-1 ${isDark ? 'text-slate-400' : 'text-slate-600'}`}>
            Hôm nay là Ngày báo cáo Zalo: <span className="font-semibold text-blue-600 dark:text-blue-400">09/06/2026</span>. Bạn đăng nhập với quyền <span className="font-semibold uppercase px-1.5 py-0.5 rounded text-[10px] bg-blue-100 text-blue-800 dark:bg-blue-900/40 dark:text-blue-300">{currentUser.role === 'admin' ? 'Admin tối cao' : currentUser.role === 'manager' ? 'Quản lý team' : 'Nhân viên'}</span>.
          </p>
        </div>
        <div className="flex gap-2">
          <button
            id="dash-quick-import-btn"
            onClick={() => onNavigate('zalo-import')}
            className="px-4 py-2 bg-blue-600 hover:bg-blue-700 text-white rounded-xl text-xs font-semibold shadow-md active:scale-95 transition-all flex items-center gap-1.5"
          >
            <RotateCcw className="h-3.5 w-3.5" />
            Nhập nhanh từ Zalo
          </button>
          <button
            id="dash-write-report-btn"
            onClick={() => onNavigate('daily-reports')}
            className={`px-4 py-2 rounded-xl text-xs font-semibold border transition-all ${
              isDark 
                ? 'bg-slate-800 border-slate-700 hover:bg-slate-700 text-white' 
                : 'bg-white border-slate-200 hover:bg-slate-100 text-slate-800'
            }`}
          >
            Gửi báo cáo hôm nay
          </button>
        </div>
      </div>

      {/* Main Stats Grid */}
      <div className="grid grid-cols-2 lg:grid-cols-5 gap-4">
        
        {/* Card 1: Total Today */}
        <div className={`p-4 rounded-2xl border transition-all ${isDark ? 'bg-slate-800 border-slate-700' : 'bg-white border-slate-200'}`}>
          <div className="flex justify-between items-center">
            <span className={`text-[11px] font-semibold tracking-wider uppercase ${isDark ? 'text-slate-400' : 'text-slate-500'}`}>Tổng task hôm nay</span>
            <span className="p-2 bg-slate-100 dark:bg-slate-700/50 text-slate-600 dark:text-slate-300 rounded-xl">
              <Calendar className="h-4 w-4" />
            </span>
          </div>
          <div className="mt-3 flex items-baseline gap-2">
            <span className="text-2xl font-bold">{totalToday}</span>
            <span className="text-xs text-slate-400">công việc</span>
          </div>
        </div>

        {/* Card 2: Done Today */}
        <div className={`p-4 rounded-2xl border transition-all ${isDark ? 'bg-slate-800 border-slate-700' : 'bg-white border-slate-200'}`}>
          <div className="flex justify-between items-center">
            <span className={`text-[11px] font-semibold tracking-wider uppercase ${isDark ? 'text-slate-400' : 'text-slate-500'}`}>Đã hoàn thành</span>
            <span className="p-2 bg-emerald-100 dark:bg-emerald-900/30 text-emerald-600 dark:text-emerald-400 rounded-xl">
              <CheckCircle className="h-4 w-4" />
            </span>
          </div>
          <div className="mt-3 flex items-baseline gap-2">
            <span className="text-2xl font-bold text-emerald-600 dark:text-emerald-450">{doneToday}</span>
            <span className="text-xs text-slate-400">/{totalToday} tasks</span>
          </div>
        </div>

        {/* Card 3: Doing Today */}
        <div className={`p-4 rounded-2xl border transition-all ${isDark ? 'bg-slate-800 border-slate-700' : 'bg-white border-slate-200'}`}>
          <div className="flex justify-between items-center">
            <span className={`text-[11px] font-semibold tracking-wider uppercase ${isDark ? 'text-slate-400' : 'text-slate-500'}`}>Đang triển khai</span>
            <span className="p-2 bg-sky-100 dark:bg-sky-900/30 text-sky-600 dark:text-sky-400 rounded-xl">
              <PlayCircle className="h-4 w-4" />
            </span>
          </div>
          <div className="mt-3 flex items-baseline gap-2">
            <span className="text-2xl font-bold text-sky-600 dark:text-sky-450">{doingToday}</span>
            <span className="text-xs text-slate-400">tasks</span>
          </div>
        </div>

        {/* Card 4: Delayed Today */}
        <div className={`p-4 rounded-2xl border transition-all ${isDark ? 'bg-slate-800 border-slate-700' : 'bg-white border-slate-200'}`}>
          <div className="flex justify-between items-center">
            <span className={`text-[11px] font-semibold tracking-wider uppercase ${isDark ? 'text-slate-400' : 'text-slate-500'}`}>Trễ hạn hôm nay</span>
            <span className="p-2 bg-rose-100 dark:bg-rose-900/30 text-rose-600 dark:text-rose-400 rounded-xl">
              <AlertTriangle className="h-4 w-4" />
            </span>
          </div>
          <div className="mt-3 flex items-baseline gap-2">
            <span className={`text-2xl font-bold ${delayedToday > 0 ? 'text-rose-600 dark:text-rose-450' : 'text-slate-400'}`}>{delayedToday}</span>
            <span className="text-xs text-slate-400">tasks</span>
          </div>
        </div>

        {/* Card 5: Fixed Schedule */}
        <div className={`p-4 rounded-2xl border transition-all ${isDark ? 'bg-slate-800 border-slate-700' : 'bg-white border-slate-200'}`}>
          <div className="flex justify-between items-center">
            <span className={`text-[11px] font-semibold tracking-wider uppercase ${isDark ? 'text-slate-400' : 'text-slate-500'}`}>Công việc cố định</span>
            <span className="p-2 bg-amber-100 dark:bg-amber-900/30 text-amber-600 dark:text-amber-400 rounded-xl">
              <RotateCcw className="h-4 w-4" />
            </span>
          </div>
          <div className="mt-3 flex items-baseline gap-2">
            <span className="text-2xl font-bold text-amber-600 dark:text-amber-450">{fixedToday}</span>
            <span className="text-xs text-slate-400">hôm nay</span>
          </div>
        </div>
      </div>

      {/* Main Visual Charts block */}
      <div className="grid grid-cols-1 lg:grid-cols-3 gap-6">

        {/* Left widget: Completion speed circle gauge */}
        <div className={`p-6 rounded-2xl border flex flex-col items-center justify-center text-center ${isDark ? 'bg-slate-800 border-slate-700' : 'bg-white border-slate-200'}`}>
          <h2 className={`text-xs font-semibold tracking-wide uppercase mb-6 ${isDark ? 'text-slate-400' : 'text-slate-500'}`}>Tỉ lệ hoàn thành hôm nay</h2>
          
          <div className="relative w-36 h-36 flex items-center justify-center">
            {/* SVG gauge wrapper */}
            <svg className="w-full h-full transform -rotate-90">
              <circle
                cx="72"
                cy="72"
                r="64"
                className="stroke-slate-100 dark:stroke-slate-700"
                strokeWidth="10"
                fill="transparent"
              />
              <circle
                cx="72"
                cy="72"
                r="64"
                className="stroke-blue-600 transition-all duration-1000 ease-out"
                strokeWidth="10"
                fill="transparent"
                strokeDasharray={402}
                strokeDashoffset={402 - (402 * completionRate) / 100}
                strokeLinecap="round"
              />
            </svg>
            <div className="absolute text-center">
              <span className="text-3xl font-extrabold tracking-tight">{completionRate}%</span>
              <p className={`text-[10px] mt-0.5 uppercase tracking-wider ${isDark ? 'text-slate-400' : 'text-slate-500'}`}>
                {doneToday} trên {totalToday}
              </p>
            </div>
          </div>

          <div className="mt-6 text-sm text-slate-500 max-w-[200px] text-center dark:text-slate-400">
            {completionRate === 100 ? (
              <span className="text-emerald-500 font-semibold flex items-center justify-center gap-1">
                <HeartHandshake className="h-4 w-4" /> Xuất sắc! Hoàn thành 100%
              </span>
            ) : completionRate > 70 ? (
              <span className="text-blue-500 font-semibold flex items-center justify-center gap-1">
                <TrendingUp className="h-4 w-4" /> Đạt chỉ tiêu hiệu suất tốt
              </span>
            ) : (
              <span>Cần đẩy nhanh tiến độ làm việc để kịp deadline.</span>
            )}
          </div>
        </div>

        {/* Middle widget: Task status visual breakdown bars */}
        <div className={`p-6 rounded-2xl border flex flex-col justify-between ${isDark ? 'bg-slate-800 border-slate-700' : 'bg-white border-slate-200'}`}>
          <h2 className={`text-xs font-semibold tracking-wide uppercase mb-4 ${isDark ? 'text-slate-400' : 'text-slate-500'}`}>Phân bố trạng thái tất cả task</h2>
          
          <div className="space-y-3">
            {[
              { label: 'Chưa làm', count: statusCounts.todo, color: 'bg-slate-400 dark:bg-slate-600' },
              { label: 'Đang làm', count: statusCounts.doing, color: 'bg-sky-500' },
              { label: 'Chờ duyệt', count: statusCounts.review, color: 'bg-amber-500' },
              { label: 'Hoàn thành', count: statusCounts.done, color: 'bg-emerald-500' },
              { label: 'Trễ hạn', count: statusCounts.delayed, color: 'bg-rose-500' },
              { label: 'Tạm dừng', count: statusCounts.paused, color: 'bg-violet-500' },
            ].map(item => {
              const max = Math.max(...Object.values(statusCounts), 1);
              const percent = Math.round((item.count / max) * 100);
              return (
                <div key={item.label} className="space-y-1">
                  <div className="flex justify-between text-xs font-medium">
                    <span className="opacity-90">{item.label}</span>
                    <span className="opacity-75">{item.count} task</span>
                  </div>
                  <div className="h-2 w-full bg-slate-100 dark:bg-slate-700 rounded-full overflow-hidden">
                    <div 
                      className={`h-full rounded-full transition-all duration-500 ${item.color}`} 
                      style={{ width: `${percent}%` }}
                    />
                  </div>
                </div>
              );
            })}
          </div>
        </div>

        {/* Right widget: Personnel report submission log status */}
        <div className={`p-6 rounded-2xl border flex flex-col ${isDark ? 'bg-slate-800 border-slate-700' : 'bg-white border-slate-200'}`}>
          <div className="flex items-center justify-between mb-4">
            <h2 className={`text-xs font-semibold tracking-wide uppercase ${isDark ? 'text-slate-400' : 'text-slate-500'}`}>Thời hạn gửi báo cáo ngày</h2>
            <span className="text-[10px] bg-red-100 text-red-800 dark:bg-red-950/30 dark:text-red-400 px-2 py-0.5 rounded font-mono font-medium">
              Deadline: 18:00
            </span>
          </div>

          <p className="text-xs text-slate-500 dark:text-slate-400 mb-4">
            Nhân viên phải gửi mẫu báo cáo tổng hợp công việc mỗi ngày trước 18:00.
          </p>

          <div className="flex-1 overflow-y-auto space-y-3 pr-1 max-h-[190px]">
            {pendingReportUsers.length === 0 ? (
              <div className="h-full flex flex-col items-center justify-center p-4 text-center">
                <CheckCircle className="h-8 w-8 text-emerald-500 mb-1" />
                <span className="text-xs font-semibold text-emerald-600 dark:text-emerald-400">100% Đã Gửi Báo Cáo</span>
                <p className="text-[10px] text-slate-400">Tất cả nhân sự đã gửi báo cáo hôm nay.</p>
              </div>
            ) : (
              <div>
                <span className="block text-[10px] font-semibold text-rose-500 mb-2 uppercase tracking-wider">Chưa gửi báo cáo hôm nay:</span>
                <div className="space-y-2">
                  {pendingReportUsers.map(st => (
                    <div key={st.id} className={`p-2.5 rounded-xl border flex items-center justify-between text-xs ${isDark ? 'bg-slate-900/50 border-slate-800' : 'bg-slate-50 border-slate-150'}`}>
                      <div className="flex items-center gap-2">
                        <div className="h-6 w-6 rounded-full bg-blue-100 dark:bg-blue-900/40 text-blue-700 dark:text-blue-300 flex items-center justify-center font-bold text-[10px]">
                          {st.fullName.charAt(0)}
                        </div>
                        <div>
                          <span className="font-semibold block">{st.fullName}</span>
                          <span className="text-[10px] text-slate-400">{st.email}</span>
                        </div>
                      </div>
                      <span className="text-[10px] font-semibold text-rose-500 animate-pulse bg-rose-50 dark:bg-rose-950/20 px-1.5 py-0.5 rounded">
                        Đang trễ
                      </span>
                    </div>
                  ))}
                </div>
              </div>
            )}
          </div>
        </div>

      </div>

      {/* Grid: Task types & Staff efficiency ranking */}
      <div className="grid grid-cols-1 lg:grid-cols-2 gap-6">

        {/* Task type distribution */}
        <div className={`p-6 rounded-2xl border ${isDark ? 'bg-slate-800 border-slate-700' : 'bg-white border-slate-200'}`}>
          <h2 className={`text-xs font-semibold tracking-wide uppercase mb-4 ${isDark ? 'text-slate-400' : 'text-slate-500'}`}>Phân khúc loại hình công việc</h2>
          
          <div className="grid grid-cols-2 gap-4">
            {[
              { type: 'Công việc mới', count: typeCounts.new, color: 'bg-emerald-500', desc: 'Có phát sinh chỉnh sửa hoặc request mới' },
              { type: 'Công việc cố định', count: typeCounts.recurring, color: 'bg-amber-500', desc: 'Lặp lại mỗi ngày/hằng tuần' },
              { type: 'Công việc phát sinh', count: typeCounts.incident, color: 'bg-rose-500', desc: 'Hỗ trợ khẩn cấp, khắc phục sự cố' },
              { type: 'Công việc dự án', count: typeCounts.project, color: 'bg-blue-500', desc: 'Kế hoạch cột mốc lớn của công ty' },
            ].map(item => (
              <div 
                key={item.type} 
                className={`p-3 rounded-xl border flex items-start gap-2.5 transition-all ${
                  isDark ? 'bg-slate-900/50 border-slate-800' : 'bg-slate-50/50 border-slate-150'
                }`}
              >
                <span className={`h-3 w-3 shrink-0 rounded-full mt-1.5 ${item.color}`} />
                <div>
                  <span className="text-xs font-semibold block">{item.type}</span>
                  <span className="text-lg font-bold block my-0.5">{item.count} <span className="text-[10px] font-normal text-slate-400">tasks</span></span>
                  <p className="text-[10px] text-slate-400 font-medium leading-tight">{item.desc}</p>
                </div>
              </div>
            ))}
          </div>
        </div>

        {/* Staff efficiency rankings */}
        <div className={`p-6 rounded-2xl border flex flex-col justify-between ${isDark ? 'bg-slate-800 border-slate-700' : 'bg-white border-slate-200'}`}>
          <div>
            <h2 className={`text-xs font-semibold tracking-wide uppercase mb-3 ${isDark ? 'text-slate-400' : 'text-slate-500'}`}>Bảng xếp hạng hiệu năng nhân sự</h2>
            <p className="text-[11px] text-slate-500 dark:text-slate-400 mb-4">
              Thống kê tỉ lệ hoàn thành công việc được giao của tất cả nhân viên.
            </p>
          </div>

          <div className="space-y-3">
            {staffEfficiency.map((st, i) => (
              <div key={st.name} className="flex items-center gap-3">
                <div className={`h-6 w-6 font-bold text-xs flex items-center justify-center rounded-lg ${
                  i === 0 
                    ? 'bg-amber-100 text-amber-700 dark:bg-amber-950/30 dark:text-amber-400 border border-amber-200' 
                    : i === 1 
                      ? 'bg-slate-100 text-slate-600 dark:bg-slate-700/50 dark:text-slate-300' 
                      : 'bg-emerald-100 text-emerald-700 dark:bg-emerald-950/20'
                }`}>
                  #{i + 1}
                </div>
                
                <div className="flex-1 space-y-1">
                  <div className="flex justify-between text-xs">
                    <span className="font-semibold">{st.name}</span>
                    <span className="text-slate-400">{st.done}/{st.total} tasks ({st.percent}%)</span>
                  </div>
                  <div className="h-1.5 w-full bg-slate-100 dark:bg-slate-700 rounded-full overflow-hidden">
                    <div 
                      className={`h-full rounded-full ${
                        st.percent > 75 ? 'bg-emerald-500' : st.percent > 45 ? 'bg-blue-500' : 'bg-rose-500'
                      }`} 
                      style={{ width: `${st.percent}%` }}
                    />
                  </div>
                </div>
              </div>
            ))}
          </div>
        </div>

      </div>

    </div>
  );
}
