/**
 * @license
 * SPDX-License-Identifier: Apache-2.0
 */

import React, { useState, useEffect, useCallback } from 'react';
import { 
  ClipboardList, Calendar, RotateCcw, FolderCheck, FileText, 
  Users, Layers, Settings, LogOut, Sun, Moon, BarChart, X
} from 'lucide-react';

import { User, Task, Project, RecurringTask, DailyReport, ActivityLog } from './types';
import { apiService } from './services/api';

import Login from './components/Login';
import DashboardView from './components/DashboardView';
import AllTasksView from './components/AllTasksView';
import RecurringTasksView from './components/RecurringTasksView';
import DailyReportsView from './components/DailyReportsView';
import ZaloImportView from './components/ZaloImportView';
import PersonnelView from './components/PersonnelView';
import ProjectsView from './components/ProjectsView';
import StatisticsView from './components/StatisticsView';

export default function App() {
  // Theme & User Auth
  const [currentUser, setCurrentUser] = useState<User | null>(null);
  const [isDark, setIsDark] = useState<boolean>(() => {
    const saved = localStorage.getItem('theme_dark');
    return saved === 'true';
  });

  // Sidebar navigation routes:
  // 'dashboard' | 'today-tasks' | 'all-tasks' | 'recurring-tasks' | 'daily-reports' | 'personnel' | 'projects' | 'zalo-import' | 'statistics' | 'settings'
  const [activeTab, setActiveTab] = useState<string>('dashboard');

  // Master States
  const [users, setUsers] = useState<User[]>([]);
  const [projects, setProjects] = useState<Project[]>([]);
  const [tasks, setTasks] = useState<Task[]>([]);
  const [recurringTasks, setRecurringTasks] = useState<RecurringTask[]>([]);
  const [reports, setReports] = useState<DailyReport[]>([]);
  const [activityLogs, setActivityLogs] = useState<ActivityLog[]>([]);

  const [loading, setLoading] = useState<boolean>(false);
  const [errorNotice, setErrorNotice] = useState<string | null>(null);

  // Password Change States
  const [isChangePasswordOpen, setIsChangePasswordOpen] = useState(false);
  const [oldPassword, setOldPassword] = useState('');
  const [newPassword, setNewPassword] = useState('');
  const [changePasswordError, setChangePasswordError] = useState<string | null>(null);
  const [changePasswordSuccess, setChangePasswordSuccess] = useState<string | null>(null);
  const [changing, setChanging] = useState(false);

  const handleChangePasswordSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!oldPassword || !newPassword) {
      setChangePasswordError('Vui lòng điền đầy đủ mật khẩu cũ và mới.');
      return;
    }
    if (newPassword.length < 6) {
      setChangePasswordError('Mật khẩu mới phải từ 6 ký tự trở lên.');
      return;
    }
    setChanging(true);
    setChangePasswordError(null);
    setChangePasswordSuccess(null);
    try {
      const response = await apiService.changePassword(oldPassword, newPassword);
      if (response.success) {
        setChangePasswordSuccess('Thay đổi mật khẩu hệ thống thành công!');
        setOldPassword('');
        setNewPassword('');
        setTimeout(() => {
          setIsChangePasswordOpen(false);
          setChangePasswordSuccess(null);
        }, 1500);
      } else {
        setChangePasswordError(response.error || 'Có lỗi xảy ra.');
      }
    } catch (err: any) {
      setChangePasswordError(err.message || 'Lỗi kết nối hoặc mật khẩu hiện tại không khớp.');
    } finally {
      setChanging(false);
    }
  };

  // Load Auth state from cached localStorage
  useEffect(() => {
    const savedUser = localStorage.getItem('internal_tracker_user');
    if (savedUser) {
      try {
        const parsed = JSON.parse(savedUser) as User;
        setCurrentUser(parsed);
      } catch (err) {
        localStorage.removeItem('internal_tracker_user');
      }
    }
  }, []);

  // Sync isDark into layout className
  useEffect(() => {
    const root = document.documentElement;
    if (isDark) {
      root.classList.add('dark-mode');
    } else {
      root.classList.remove('dark-mode');
    }
    localStorage.setItem('theme_dark', isDark ? 'true' : 'false');
  }, [isDark]);

  // Unified data reload caller
  const fetchData = useCallback(async () => {
    if (!currentUser) return;
    setLoading(true);
    setErrorNotice(null);
    try {
      // Anchoring fetch matching today target formatted strings
      const today = '2026-06-09';
      const [u, p, t, r, d, l] = await Promise.all([
        apiService.getUsers(),
        apiService.getProjects(),
        apiService.getTasks(today),
        apiService.getRecurringTasks(),
        apiService.getDailyReports(),
        apiService.getActivityLogs()
      ]);

      setUsers(u);
      setProjects(p);
      setTasks(t);
      setRecurringTasks(r);
      setReports(d);
      setActivityLogs(l);
    } catch (err: any) {
      setErrorNotice('Gặp sự cố khi đồng bộ hóa dữ liệu từ máy chủ.');
    } finally {
      setLoading(false);
    }
  }, [currentUser]);

  // Periodic polling to keep database synced across viewers
  useEffect(() => {
    if (!currentUser) return;
    fetchData();
    const interval = setInterval(fetchData, 8000); // refresh every 8 seconds
    return () => clearInterval(interval);
  }, [currentUser, fetchData]);

  // Logout chèn activity logger
  const handleLogout = () => {
    if (currentUser) {
      localStorage.removeItem('internal_tracker_user');
      localStorage.removeItem('internal_tracker_token');
      setCurrentUser(null);
      setActiveTab('dashboard');
    }
  };

  const handleLoginSuccess = (user: User, token: string) => {
    localStorage.setItem('internal_tracker_user', JSON.stringify(user));
    localStorage.setItem('internal_tracker_token', token);
    setCurrentUser(user);
    setActiveTab('dashboard');
  };

  if (!currentUser) {
    return <Login onLoginSuccess={handleLoginSuccess} isDark={isDark} />;
  }

  // Guard sidebar view access based on Roles
  // Admin: full access
  // Manager: no user management creation, limited personnel
  // Staff: limited to own task items, reports, dashboard and zalo imports
  const canAccessPersonnel = currentUser.role === 'admin' || currentUser.role === 'manager';
  const canAccessProjects = currentUser.role === 'admin' || currentUser.role === 'manager';

  // Translators for user role tags in sidebar
  const getRoleBadgeVietnamese = (roleString: string) => {
    if (roleString === 'admin') return 'Quản trị viên';
    if (roleString === 'manager') return 'Quản lý team';
    return 'Nhân sự';
  };

  return (
    <div className={`min-h-screen flex transition-colors duration-300 font-sans ${isDark ? 'bg-slate-900 text-slate-100' : 'bg-slate-50 text-slate-900'}`}>
      
      {/* LEFT PERSISTENT SIDEBAR NAVIGATION */}
      <aside className={`w-64 border-r hidden md:flex flex-col flex-shrink-0 transition-colors ${
        isDark ? 'bg-slate-800 border-slate-700 shadow-slate-950/20' : 'bg-white border-slate-205 shadow-sm'
      }`}>
        
        {/* Workspace Brand Title */}
        <div className="p-6 border-b border-light flex items-center gap-2.5 border-slate-200 dark:border-slate-700">
          <div className="p-2 bg-blue-600 rounded-xl text-white">
            <ClipboardList className="h-5 w-5" />
          </div>
          <div>
            <span className="font-bold block tracking-tight text-xs uppercase text-blue-600 dark:text-blue-400">Company Internal</span>
            <h1 className="font-extrabold text-sm tracking-tight -mt-0.5 whitespace-nowrap">Daily Work Tracker</h1>
          </div>
        </div>

        {/* User Card */}
        <div className={`mx-4 my-2.5 p-3.5 rounded-xl border flex items-center gap-3 ${
          isDark ? 'bg-slate-900/60 border-slate-750' : 'bg-slate-50 border-slate-100'
        }`}>
          <div className="h-8 w-8 rounded-full bg-blue-500 text-white flex items-center justify-center font-bold text-xs ring-2 ring-blue-500/10">
            {currentUser.fullName.charAt(0)}
          </div>
          <div className="overflow-hidden">
            <span className="font-bold text-xs block truncate leading-tight">{currentUser.fullName}</span>
            <span className="text-[10px] text-slate-400 font-semibold uppercase block mt-0.5 tracking-wider">
              {getRoleBadgeVietnamese(currentUser.role)}
            </span>
          </div>
        </div>

        {/* Navigation Menu Links */}
        <nav className="flex-1 px-3 py-4 space-y-1 overflow-y-auto text-xs font-semibold">
          
          {/* 1. Dashboard */}
          <button
            id="side-tab-dashboard"
            onClick={() => setActiveTab('dashboard')}
            className={`w-full py-2.5 px-3.5 rounded-xl flex items-center gap-2.5 transition-all outline-none ${
              activeTab === 'dashboard'
                ? 'bg-blue-600 text-white shadow-md shadow-blue-600/15'
                : 'text-slate-500 hover:bg-slate-100 dark:text-slate-400 dark:hover:bg-slate-700/60 hover:text-slate-900 dark:hover:text-white'
            }`}
          >
            <BarChart className="h-4.5 w-4.5 shrink-0" />
            <span>Dashboard tổng quan</span>
          </button>

          {/* 2. Today's Tasks */}
          <button
            id="side-tab-today-tasks"
            onClick={() => setActiveTab('today-tasks')}
            className={`w-full py-2.5 px-3.5 rounded-xl flex items-center gap-2.5 transition-all outline-none ${
              activeTab === 'today-tasks'
                ? 'bg-blue-600 text-white shadow-md shadow-blue-600/15'
                : 'text-slate-500 hover:bg-slate-100 dark:text-slate-400 dark:hover:bg-slate-700/60 hover:text-slate-900 dark:hover:text-white'
            }`}
          >
            <Calendar className="h-4.5 w-4.5 shrink-0" />
            <span>Công việc hôm nay</span>
            {tasks.filter(t => t.start_date === '2026-06-09' && t.status !== 'done' && (currentUser.role !== 'staff' || t.assignee_id === currentUser.id)).length > 0 && (
              <span className="ml-auto h-2 w-2 rounded-full bg-rose-500 animate-pulse" />
            )}
          </button>

          {/* 3. All Tasks */}
          <button
            id="side-tab-all-tasks"
            onClick={() => setActiveTab('all-tasks')}
            className={`w-full py-2.5 px-3.5 rounded-xl flex items-center gap-2.5 transition-all outline-none ${
              activeTab === 'all-tasks'
                ? 'bg-blue-600 text-white shadow-md shadow-blue-600/15'
                : 'text-slate-500 hover:bg-slate-100 dark:text-slate-400 dark:hover:bg-slate-700/60 hover:text-slate-900 dark:hover:text-white'
            }`}
          >
            <FolderCheck className="h-4.5 w-4.5 shrink-0" />
            <span>Tất cả công việc</span>
          </button>

          {/* 4. Recurring Tasks */}
          {canAccessProjects && (
            <button
              id="side-tab-recurring"
              onClick={() => setActiveTab('recurring-tasks')}
              className={`w-full py-2.5 px-3.5 rounded-xl flex items-center gap-2.5 transition-all outline-none ${
                activeTab === 'recurring-tasks'
                  ? 'bg-blue-600 text-white shadow-md shadow-blue-600/15'
                  : 'text-slate-500 hover:bg-slate-100 dark:text-slate-400 dark:hover:bg-slate-700/60 hover:text-slate-900 dark:hover:text-white'
              }`}
            >
              <RotateCcw className="h-4.5 w-4.5 shrink-0" />
              <span>Công việc cố định</span>
            </button>
          )}

          {/* 5. Daily Reports */}
          <button
            id="side-tab-reports"
            onClick={() => setActiveTab('daily-reports')}
            className={`w-full py-2.5 px-3.5 rounded-xl flex items-center gap-2.5 transition-all outline-none ${
              activeTab === 'daily-reports'
                ? 'bg-blue-600 text-white shadow-md shadow-blue-600/15'
                : 'text-slate-500 hover:bg-slate-100 dark:text-slate-400 dark:hover:bg-slate-700/60 hover:text-slate-900 dark:hover:text-white'
            }`}
          >
            <FileText className="h-4.5 w-4.5 shrink-0" />
            <span>Báo cáo ngày</span>
          </button>

          {/* 6. Personnel directory */}
          {canAccessPersonnel && (
            <button
              id="side-tab-personnel"
              onClick={() => setActiveTab('personnel')}
              className={`w-full py-2.5 px-3.5 rounded-xl flex items-center gap-2.5 transition-all outline-none ${
                activeTab === 'personnel'
                  ? 'bg-blue-600 text-white shadow-md shadow-blue-600/15'
                  : 'text-slate-500 hover:bg-slate-100 dark:text-slate-400 dark:hover:bg-slate-700/60 hover:text-slate-900 dark:hover:text-white'
              }`}
            >
              <Users className="h-4.5 w-4.5 shrink-0" />
              <span>Quản lý nhân sự</span>
            </button>
          )}

          {/* 7. Active Campaigns / projects */}
          {canAccessProjects && (
            <button
              id="side-tab-projects"
              onClick={() => setActiveTab('projects')}
              className={`w-full py-2.5 px-3.5 rounded-xl flex items-center gap-2.5 transition-all outline-none ${
                activeTab === 'projects'
                  ? 'bg-blue-600 text-white shadow-md shadow-blue-600/15'
                  : 'text-slate-500 hover:bg-slate-100 dark:text-slate-400 dark:hover:bg-slate-700/60 hover:text-slate-900 dark:hover:text-white'
              }`}
            >
              <Layers className="h-4.5 w-4.5 shrink-0" />
              <span>Dự án vận hành</span>
            </button>
          )}

          {/* 8. Zalo Quick Import Paste */}
          <button
            id="side-tab-zalo"
            onClick={() => setActiveTab('zalo-import')}
            className={`w-full py-2.5 px-3.5 rounded-xl flex items-center gap-2.5 transition-all outline-none ${
              activeTab === 'zalo-import'
                ? 'bg-blue-600 text-white shadow-md shadow-blue-600/15'
                : 'text-slate-500 hover:bg-slate-100 dark:text-slate-400 dark:hover:bg-slate-700/60 hover:text-slate-900 dark:hover:text-white'
            }`}
          >
            <RotateCcw className="h-4.5 w-4.5 shrink-0" />
            <span>Nhập nhanh từ Zalo</span>
          </button>

          {/* 9. Metrics Statistics */}
          <button
            id="side-tab-statistics"
            onClick={() => setActiveTab('statistics')}
            className={`w-full py-2.5 px-3.5 rounded-xl flex items-center gap-2.5 transition-all outline-none ${
              activeTab === 'statistics'
                ? 'bg-blue-600 text-white shadow-md shadow-blue-600/15'
                : 'text-slate-500 hover:bg-slate-100 dark:text-slate-400 dark:hover:bg-slate-700/60 hover:text-slate-900 dark:hover:text-white'
            }`}
          >
            <Sun className="h-4.5 w-4.5 shrink-0" />
            <span>Thống kê hiệu quả</span>
          </button>

        </nav>

        {/* BOTTOM UTILITY ROW */}
        <div className="p-4 border-t border-slate-200 dark:border-slate-700 space-y-2">
          
          {/* Light / Dark Mode Toggle */}
          <button
            id="theme-toggle-btn"
            onClick={() => setIsDark(!isDark)}
            className={`w-full py-2 px-3.5 rounded-xl text-xs font-semibold flex items-center justify-between border cursor-pointer outline-none transition-all ${
              isDark 
                ? 'border-slate-700 hover:bg-slate-700/50 text-slate-350' 
                : 'border-slate-200 hover:bg-slate-50 text-slate-655'
            }`}
          >
            <span className="flex items-center gap-2">
              {isDark ? <Moon className="h-4 w-4 text-blue-400" /> : <Sun className="h-4 w-4 text-amber-500" />}
              <span>{isDark ? 'Giao diện: Tối' : 'Giao diện: Sáng'}</span>
            </span>
            <span className="h-1.5 w-1.5 rounded-full bg-blue-500" />
          </button>

          {/* Change Password option */}
          <button
            id="change-password-btn"
            onClick={() => setIsChangePasswordOpen(true)}
            className={`w-full py-2 px-3.5 rounded-xl text-xs font-semibold flex items-center gap-2 cursor-pointer transition-colors outline-none text-slate-500 hover:bg-slate-100 dark:text-slate-300 dark:hover:bg-slate-700/40 hover:text-slate-900 dark:hover:text-white mb-1.5`}
          >
            <Settings className="h-4 w-4 text-blue-500" />
            <span>Đổi mật khẩu truy cập</span>
          </button>

          {/* Secure Sign out */}
          <button
            id="logout-btn"
            onClick={handleLogout}
            className={`w-full py-2 px-3.5 rounded-xl text-xs font-semibold flex items-center gap-2 cursor-pointer transition-colors outline-none text-rose-500 hover:bg-rose-50 dark:hover:bg-rose-950/20`}
          >
            <LogOut className="h-4 w-4" />
            <span>Đăng xuất tài khoản</span>
          </button>

        </div>

      </aside>

      {/* MOBILE HEADER FOR RESPONSIVE PHONES */}
      <div className="flex-1 flex flex-col min-w-0 overflow-hidden">
        
        <header className={`md:hidden px-4 py-3 border-b flex items-center justify-between transition-colors ${
          isDark ? 'bg-slate-850 border-slate-755' : 'bg-white border-slate-200'
        }`}>
          <div className="flex items-center gap-2">
            <ClipboardList className="h-5 w-5 text-blue-500" />
            <span className="font-extrabold text-sm tracking-tight">Internal Work Tracker</span>
          </div>
          
          {/* Mini mobile dropdown selection navigation layout */}
          <select
            id="mobile-nav-select"
            value={activeTab}
            onChange={(e) => setActiveTab(e.target.value)}
            className={`px-2 py-1 rounded text-xs font-semibold border ${
              isDark ? 'bg-slate-900 border-slate-700 text-white' : 'bg-slate-50 border-slate-200 text-slate-800'
            }`}
          >
            <option value="dashboard">Dashboard</option>
            <option value="today-tasks">Công việc hôm nay</option>
            <option value="all-tasks">Tất cả công việc</option>
            {canAccessProjects && <option value="recurring-tasks">Công việc cố định</option>}
            <option value="daily-reports">Báo cáo ngày</option>
            {canAccessPersonnel && <option value="personnel">Quản lý nhân sự</option>}
            {canAccessProjects && <option value="projects">Dự án vận hành</option>}
            <option value="zalo-import">Nhập từ Zalo</option>
            <option value="statistics">Thống kê</option>
          </select>
        </header>

        {/* MAIN BODY CORE CONTENT SECTION WITH TRANSITION */}
        <main className="flex-1 overflow-y-auto p-4 md:p-8 space-y-4">
          
          {errorNotice && (
            <div className="p-3 text-xs rounded-xl bg-orange-50 border border-orange-200 text-orange-700 flex items-center justify-between">
              <span>⚠️ {errorNotice}</span>
              <button 
                onClick={fetchData} 
                className="font-bold underline text-[10px] uppercase ml-4"
              >
                Đồng bộ lại
              </button>
            </div>
          )}

          {/* Active view element delegation */}
          <div className="animate-fade-in duration-300">
            {activeTab === 'dashboard' && (
              <DashboardView 
                tasks={tasks}
                users={users}
                reports={reports}
                projects={projects}
                currentUser={currentUser}
                isDark={isDark}
                onNavigate={setActiveTab}
              />
            )}

            {activeTab === 'today-tasks' && (
              <AllTasksView 
                tasks={tasks}
                users={users}
                projects={projects}
                currentUser={currentUser}
                isDark={isDark}
                refreshData={fetchData}
                filterDateOnly="2026-06-09" // Anchored working date
              />
            )}

            {activeTab === 'all-tasks' && (
              <AllTasksView 
                tasks={tasks}
                users={users}
                projects={projects}
                currentUser={currentUser}
                isDark={isDark}
                refreshData={fetchData}
              />
            )}

            {activeTab === 'recurring-tasks' && (
              <RecurringTasksView 
                recurringTasks={recurringTasks}
                users={users}
                currentUser={currentUser}
                isDark={isDark}
                refreshData={fetchData}
              />
            )}

            {activeTab === 'daily-reports' && (
              <DailyReportsView 
                reports={reports}
                users={users}
                tasks={tasks}
                currentUser={currentUser}
                isDark={isDark}
                refreshData={fetchData}
              />
            )}

            {activeTab === 'zalo-import' && (
              <ZaloImportView 
                users={users}
                currentUser={currentUser}
                isDark={isDark}
                refreshData={fetchData}
                onNavigate={setActiveTab}
              />
            )}

            {activeTab === 'personnel' && (
              <PersonnelView 
                users={users}
                currentUser={currentUser}
                isDark={isDark}
                refreshData={fetchData}
              />
            )}

            {activeTab === 'projects' && (
              <ProjectsView 
                projects={projects}
                tasks={tasks}
                users={users}
                currentUser={currentUser}
                isDark={isDark}
                refreshData={fetchData}
              />
            )}

            {activeTab === 'statistics' && (
              <StatisticsView 
                tasks={tasks}
                users={users}
                reports={reports}
                activityLogs={activityLogs}
                currentUser={currentUser}
                isDark={isDark}
              />
            )}
          </div>

        </main>
      </div>

      {/* Change Password Modal overlay popup */}
      {isChangePasswordOpen && (
        <div className="fixed inset-0 bg-black/60 backdrop-blur-xs flex items-center justify-center z-50 p-4 animate-fade-in font-sans">
          <div className={`w-full max-w-sm rounded-2xl shadow-xl border overflow-hidden transition-all ${
            isDark ? 'bg-slate-800 border-slate-700 text-white shadow-slate-950/40' : 'bg-white border-slate-205 text-slate-900 shadow-slate-200/20'
          }`}>
            <div className="px-5 py-4 border-b flex items-center justify-between border-slate-200 dark:border-slate-700">
              <span className="font-bold text-xs tracking-tight flex items-center gap-2 uppercase">
                <Settings className="h-4 w-4 text-blue-500" />
                Đổi mật khẩu bảo mật
              </span>
              <button 
                id="close-change-pass"
                onClick={() => {
                  setIsChangePasswordOpen(false);
                  setOldPassword('');
                  setNewPassword('');
                  setChangePasswordError(null);
                  setChangePasswordSuccess(null);
                }} 
                className="text-slate-400 hover:text-slate-600 outline-none p-1 rounded hover:bg-slate-100 dark:hover:bg-slate-700 transition-colors"
              >
                <X className="h-4 w-4" />
              </button>
            </div>

            <form onSubmit={handleChangePasswordSubmit} className="p-5 space-y-4 text-xs font-sans">
              {changePasswordError && (
                <div id="change-pass-error" className="p-2.5 rounded-xl bg-rose-50 border border-rose-200 text-rose-700 leading-normal font-semibold">
                  {changePasswordError}
                </div>
              )}
              {changePasswordSuccess && (
                <div id="change-pass-success" className="p-2.5 rounded-xl bg-emerald-50 border border-emerald-200 text-emerald-700 leading-normal font-bold">
                  {changePasswordSuccess}
                </div>
              )}

              <div>
                <label className="block font-bold mb-1 uppercase tracking-wider text-[10px] text-slate-400">Mật khẩu hiện tại *</label>
                <input
                  id="old-password-input"
                  type="password"
                  value={oldPassword}
                  onChange={(e) => setOldPassword(e.target.value)}
                  placeholder="Nhập mật khẩu đang sử dụng"
                  className={`w-full px-3 py-2 rounded-lg border outline-none focus:border-blue-500 ${
                    isDark ? 'bg-slate-900 border-slate-700 text-slate-100' : 'bg-white border-slate-150 text-slate-950'
                  }`}
                  required
                />
              </div>

              <div>
                <label className="block font-bold mb-1 uppercase tracking-wider text-[10px] text-slate-400">Mật khẩu mới *</label>
                <input
                  id="new-password-input"
                  type="password"
                  value={newPassword}
                  onChange={(e) => setNewPassword(e.target.value)}
                  placeholder="Tối thiểu 6 ký tự để bảo mật"
                  className={`w-full px-3 py-2 rounded-lg border outline-none focus:border-blue-500 ${
                    isDark ? 'bg-slate-900 border-slate-700 text-slate-100' : 'bg-white border-slate-150 text-slate-950'
                  }`}
                  required
                />
              </div>

              <div className="flex justify-end gap-2 pt-3 border-t border-slate-150 dark:border-slate-700">
                <button
                  id="cancel-change-pass"
                  type="button"
                  onClick={() => {
                    setIsChangePasswordOpen(false);
                    setOldPassword('');
                    setNewPassword('');
                    setChangePasswordError(null);
                    setChangePasswordSuccess(null);
                  }}
                  className={`px-3.5 py-2 border rounded-xl font-medium ${
                    isDark ? 'border-slate-700 hover:bg-slate-700 text-xs' : 'border-slate-200 hover:bg-slate-50 text-xs'
                  }`}
                >
                  Hủy bỏ
                </button>
                <button
                  id="submit-change-pass"
                  type="submit"
                  disabled={changing}
                  className="px-4 py-2 bg-blue-600 hover:bg-blue-700 text-white rounded-xl font-bold shadow-md shadow-blue-500/10 text-xs flex items-center gap-1.5 transition-all outline-none"
                >
                  {changing ? 'Đang cập nhật...' : 'Xác nhận đổi'}
                </button>
              </div>
            </form>
          </div>
        </div>
      )}

    </div>
  );
}
