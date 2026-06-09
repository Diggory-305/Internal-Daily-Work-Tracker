/**
 * @license
 * SPDX-License-Identifier: Apache-2.0
 */

import React, { useState } from 'react';
import { Task, User, Project, TaskStatus, TaskPriority, TaskType } from '../types';
import { apiService } from '../services/api';
import { 
  CheckCircle, PlayCircle, AlertTriangle, FileText, Search, Plus, 
  Trash2, Edit, Filter, Paperclip, ExternalLink, Calendar, ChevronDown, Check, X
} from 'lucide-react';

interface AllTasksViewProps {
  tasks: Task[];
  users: User[];
  projects: Project[];
  currentUser: User;
  isDark: boolean;
  refreshData: () => Promise<void>;
  filterDateOnly?: string; // If passed, behaves as 'Today Tasks' mode
}

export default function AllTasksView({ 
  tasks, users, projects, currentUser, isDark, refreshData, filterDateOnly 
}: AllTasksViewProps) {
  
  // State for search and filters
  const [searchTerm, setSearchTerm] = useState('');
  const [selectedUser, setSelectedUser] = useState('all');
  const [selectedStatus, setSelectedStatus] = useState('all');
  const [selectedPriority, setSelectedPriority] = useState('all');
  const [selectedType, setSelectedType] = useState('all');
  const [selectedProject, setSelectedProject] = useState('all');
  const [filterDate, setFilterDate] = useState(filterDateOnly || '');

  // Form Drawer & Edit model States
  const [isFormOpen, setIsFormOpen] = useState(false);
  const [editingTask, setEditingTask] = useState<Task | null>(null);
  const [formError, setFormError] = useState<string | null>(null);

  // Form Fields State
  const [title, setTitle] = useState('');
  const [description, setDescription] = useState('');
  const [taskType, setTaskType] = useState<TaskType>('new');
  const [priority, setPriority] = useState<TaskPriority>('medium');
  const [assigneeId, setAssigneeId] = useState('');
  const [projectId, setProjectId] = useState('');
  const [relatedUrl, setRelatedUrl] = useState('');
  const [startDate, setStartDate] = useState(filterDateOnly || '2026-06-09');
  const [dueDate, setDueDate] = useState(filterDateOnly || '2026-06-09');
  const [notes, setNotes] = useState('');

  // Upload state
  const [uploadingForTaskId, setUploadingForTaskId] = useState<string | null>(null);
  const [uploadError, setUploadError] = useState<string | null>(null);

  // Open creation modal
  const openCreateModal = () => {
    setEditingTask(null);
    setTitle('');
    setDescription('');
    setTaskType('new');
    setPriority('medium');
    setAssigneeId(currentUser.role === 'staff' ? currentUser.id : users.filter(u => u.role === 'staff')[0]?.id || '');
    setProjectId('');
    setRelatedUrl('');
    setStartDate(filterDateOnly || '2026-06-09');
    setDueDate(filterDateOnly || '2026-06-09');
    setNotes('');
    setFormError(null);
    setIsFormOpen(true);
  };

  // Open edit modal template
  const openEditModal = (task: Task) => {
    setEditingTask(task);
    setTitle(task.title);
    setDescription(task.description);
    setTaskType(task.task_type);
    setPriority(task.priority);
    setAssigneeId(task.assignee_id);
    setProjectId(task.project_id || '');
    setRelatedUrl(task.related_url || '');
    setStartDate(task.start_date);
    setDueDate(task.due_date);
    setNotes(task.notes || '');
    setFormError(null);
    setIsFormOpen(true);
  };

  // Submit task form
  const handleFormSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!title || !assigneeId || !startDate || !dueDate) {
      setFormError('Vui lòng điền đầy đủ các thông tin bắt buộc.');
      return;
    }

    try {
      const taskPayload = {
        title,
        description,
        task_type: taskType,
        priority,
        assignee_id: assigneeId,
        assigner_id: editingTask ? editingTask.assigner_id : currentUser.id,
        project_id: projectId || null,
        related_url: relatedUrl || null,
        notes: notes || null,
        start_date: startDate,
        due_date: dueDate,
        operatorId: currentUser.id,
        operatorName: currentUser.fullName
      };

      if (editingTask) {
        // Update task with current status too
        await apiService.updateTask(editingTask.id, {
          ...taskPayload,
          status: editingTask.status,
          operatorId: currentUser.id,
          operatorName: currentUser.fullName
        });
      } else {
        await apiService.createTask(taskPayload);
      }

      setIsFormOpen(false);
      await refreshData();
    } catch (err: any) {
      setFormError(err.message || 'Lỗi lưu thông tin công việc.');
    }
  };

  // Delete task action with confirmation
  const handleDeleteTask = async (task: Task) => {
    const confirmDelete = window.confirm(`Bạn có chắc chắn muốn xóa công việc "${task.title}" không?\nHành động này không thể hoàn tác!`);
    if (confirmDelete) {
      try {
        await apiService.deleteTask(task.id, currentUser.id, currentUser.fullName);
        await refreshData();
      } catch (err) {
        alert('Có lỗi xảy ra khi xóa công việc.');
      }
    }
  };

  // Quick switch status selector
  const handleStatusChange = async (taskId: string, newStatus: TaskStatus) => {
    try {
      await apiService.updateTask(taskId, {
        status: newStatus,
        operatorId: currentUser.id,
        operatorName: currentUser.fullName
      });
      await refreshData();
    } catch (err) {
      alert('Không cập nhật được trạng thái.');
    }
  };

  // File uploading processor
  const handleFileUpload = async (taskId: string, e: React.ChangeEvent<HTMLInputElement>) => {
    setUploadError(null);
    const files = e.target.files;
    if (!files || files.length === 0) return;

    const file = files[0];
    setUploadingForTaskId(taskId);

    // Read file base64
    const reader = new FileReader();
    reader.onload = async (event) => {
      const base64 = event.target?.result as string;
      try {
        await apiService.uploadFile(
          taskId,
          file.name,
          base64,
          currentUser.id,
          currentUser.fullName
        );
        alert(`Tải file "${file.name}" lên thành công!`);
        await refreshData();
      } catch (err: any) {
        setUploadError(err.message || 'Lỗi tải lên tệp tin.');
        alert(err.message || 'Lỗi tải file.');
      } finally {
        setUploadingForTaskId(null);
      }
    };
    reader.readAsDataURL(file);
  };

  // Permissions validation
  const canModifyTask = (task: Task) => {
    if (currentUser.role === 'admin' || currentUser.role === 'manager') return true;
    return task.assignee_id === currentUser.id;
  };

  const canCreateTask = currentUser.role === 'admin' || currentUser.role === 'manager' || currentUser.role === 'staff';

  // Apply filters
  const filteredTasks = tasks.filter(t => {
    // 1. If staff, restrict view if not manager/admin
    if (currentUser.role === 'staff' && t.assignee_id !== currentUser.id && t.assigner_id !== currentUser.id) {
      return false;
    }

    // 2. Filter Date Only (Today Tasks Tab mode)
    if (filterDateOnly && (t.start_date > filterDateOnly || t.due_date < filterDateOnly)) {
      return false;
    }

    // 3. Header Filters
    if (filterDate && (t.start_date > filterDate || t.due_date < filterDate)) return false;
    if (selectedUser !== 'all' && t.assignee_id !== selectedUser) return false;
    if (selectedStatus !== 'all' && t.status !== selectedStatus) return false;
    if (selectedPriority !== 'all' && t.priority !== selectedPriority) return false;
    if (selectedType !== 'all' && t.task_type !== selectedType) return false;
    if (selectedProject !== 'all' && t.project_id !== selectedProject) return false;

    // 4. Search Filter
    if (searchTerm) {
      const query = searchTerm.toLowerCase();
      const matchTitle = t.title.toLowerCase().includes(query);
      const matchDesc = t.description?.toLowerCase().includes(query) || false;
      const matchUrl = t.related_url?.toLowerCase().includes(query) || false;
      return matchTitle || matchDesc || matchUrl;
    }

    return true;
  });

  // Translators helper
  const getStatusBadge = (status: TaskStatus) => {
    const maps = {
      todo: { label: 'Chưa làm', style: 'bg-slate-100 text-slate-700 border-slate-300 dark:bg-slate-700/60 dark:text-slate-300 dark:border-slate-600' },
      doing: { label: 'Đang làm', style: 'bg-sky-50 text-sky-700 border-sky-300 dark:bg-sky-950/30 dark:text-sky-400 dark:border-sky-900' },
      review: { label: 'Chờ duyệt', style: 'bg-amber-50 text-amber-700 border-amber-300 dark:bg-amber-950/30 dark:text-amber-450 dark:border-amber-900' },
      done: { label: 'Hoàn thành', style: 'bg-emerald-50 text-emerald-700 border-emerald-300 dark:bg-emerald-950/30 dark:text-emerald-400 dark:border-emerald-900' },
      delayed: { label: 'Trễ hạn', style: 'bg-rose-50 text-rose-700 border-rose-300 dark:bg-rose-950/30 dark:text-rose-400 dark:border-rose-900' },
      paused: { label: 'Tạm dừng', style: 'bg-violet-50 text-violet-700 border-violet-300 dark:bg-violet-950/30 dark:text-violet-400 dark:border-violet-900' },
    };
    return maps[status] || { label: status, style: 'bg-slate-100' };
  };

  const getPriorityBadge = (priority: TaskPriority) => {
    const maps = {
      high: { label: 'Cao', style: 'bg-rose-100 text-rose-800' },
      medium: { label: 'Trung bình', style: 'bg-blue-100 text-blue-800' },
      low: { label: 'Thấp', style: 'bg-slate-100 text-slate-600' },
    };
    return maps[priority] || { label: priority, style: 'bg-slate-100' };
  };

  const getTypeLabels = (type: TaskType) => {
    const maps = {
      new: 'Công việc mới',
      recurring: 'Công việc cố định',
      incident: 'Công việc phát sinh',
      project: 'Công việc dự án'
    };
    return maps[type] || type;
  };

  return (
    <div className="space-y-6">
      
      {/* View Header */}
      <div className="flex items-center justify-between">
        <div>
          <h1 className="text-xl font-bold tracking-tight">
            {filterDateOnly ? '📋 Công việc hôm nay' : '📂 Quản lý toàn bộ công việc'}
          </h1>
          <p className="text-xs text-slate-500 mt-1 dark:text-slate-400">
            {filterDateOnly 
              ? `Danh sách các nhiệm vụ được chỉ định trong ngày: ${filterDateOnly}` 
              : 'Bộ lọc tìm kiếm, cập nhật trạng thái và tải lên tài liệu hoàn thành'
            }
          </p>
        </div>
        {canCreateTask && (
          <button
            id="task-create-btn"
            onClick={openCreateModal}
            className="px-4 py-2 bg-blue-600 hover:bg-blue-700 text-white rounded-xl text-xs font-semibold shadow-md active:scale-95 flex items-center gap-1.5 transition-all"
          >
            <Plus className="h-4 w-4" />
            Tạo Task
          </button>
        )}
      </div>

      {/* Filter and Search Bar */}
      <div className={`p-4 rounded-xl border grid grid-cols-1 md:grid-cols-3 lg:grid-cols-6 gap-3 ${isDark ? 'bg-slate-800 border-slate-700' : 'bg-white border-slate-200'}`}>
        
        {/* Search */}
        <div className="md:col-span-1 lg:col-span-2 relative">
          <span className="absolute left-3 top-1/2 -translate-y-1/2 text-slate-450 dark:text-slate-500">
            <Search className="h-4 w-4" />
          </span>
          <input
            id="task-search-input"
            type="text"
            value={searchTerm}
            onChange={(e) => setSearchTerm(e.target.value)}
            placeholder="Tìm theo tiêu đề, link website..."
            className={`w-full pl-9 pr-4 py-1.5 rounded-lg border text-xs outline-none transition-all ${
              isDark ? 'bg-slate-900 border-slate-700 focus:border-blue-500' : 'bg-slate-50 border-slate-150 focus:border-blue-500'
            }`}
          />
        </div>

        {/* Filter User (Hide if not admin/manager) */}
        {(currentUser.role === 'admin' || currentUser.role === 'manager') && (
          <div>
            <select
              id="task-filter-user"
              value={selectedUser}
              onChange={(e) => setSelectedUser(e.target.value)}
              className={`w-full px-2.5 py-1.5 rounded-lg border text-xs outline-none ${
                isDark ? 'bg-slate-900 border-slate-700' : 'bg-slate-50 border-slate-150'
              }`}
            >
              <option value="all">👤 Tất cả nhân sự</option>
              {users.map(u => (
                <option key={u.id} value={u.id}>{u.fullName} ({u.role})</option>
              ))}
            </select>
          </div>
        )}

        {/* Filter Date */}
        {!filterDateOnly && (
          <div>
            <input
              id="task-filter-date"
              type="date"
              value={filterDate}
              onChange={(e) => setFilterDate(e.target.value)}
              className={`w-full px-2.5 py-1.5 rounded-lg border text-xs outline-none ${
                isDark ? 'bg-slate-900 border-slate-700' : 'bg-slate-50 border-slate-150'
              }`}
            />
          </div>
        )}

        {/* Filter Status */}
        <div>
          <select
            id="task-filter-status"
            value={selectedStatus}
            onChange={(e) => setSelectedStatus(e.target.value)}
            className={`w-full px-2.5 py-1.5 rounded-lg border text-xs outline-none ${
              isDark ? 'bg-slate-900 border-slate-700' : 'bg-slate-50 border-slate-150'
            }`}
          >
            <option value="all">🚦 Tất cả trạng thái</option>
            <option value="todo">Chưa làm</option>
            <option value="doing">Đang làm</option>
            <option value="review">Chờ duyệt</option>
            <option value="done">Hoàn thành</option>
            <option value="delayed">Trễ hạn</option>
            <option value="paused">Tạm dừng</option>
          </select>
        </div>

        {/* Filter Priority */}
        <div>
          <select
            id="task-filter-priority"
            value={selectedPriority}
            onChange={(e) => setSelectedPriority(e.target.value)}
            className={`w-full px-2.5 py-1.5 rounded-lg border text-xs outline-none ${
              isDark ? 'bg-slate-900 border-slate-700' : 'bg-slate-50 border-slate-150'
            }`}
          >
            <option value="all">⚡ Tất cả mức ưu tiên</option>
            <option value="high">Cao</option>
            <option value="medium">Trung bình</option>
            <option value="low">Thấp</option>
          </select>
        </div>

        {/* Filter Type (Only in General view) */}
        {!filterDateOnly && (
          <div>
            <select
              id="task-filter-type"
              value={selectedType}
              onChange={(e) => setSelectedType(e.target.value)}
              className={`w-full px-2.5 py-1.5 rounded-lg border text-xs outline-none ${
                isDark ? 'bg-slate-900 border-slate-700' : 'bg-slate-50 border-slate-150'
              }`}
            >
              <option value="all">🛠️ Tất cả loại việc</option>
              <option value="new">Công việc mới</option>
              <option value="recurring">Công việc cố định</option>
              <option value="incident">Công việc phát sinh</option>
              <option value="project">Công việc dự án</option>
            </select>
          </div>
        )}

      </div>

      {/* Task List Grid */}
      {filteredTasks.length === 0 ? (
        <div className={`p-12 text-center rounded-2xl border ${isDark ? 'bg-slate-800/50 border-slate-700' : 'bg-white border-slate-200'}`}>
          <FileText className="h-10 w-10 text-slate-350 dark:text-slate-600 mx-auto mb-2" />
          <span className="block text-sm font-semibold text-slate-500">Không tìm thấy công việc nào thỏa mãn bộ lọc</span>
          <p className="text-xs text-slate-400 mt-1">Sử dụng thanh tìm kiếm hoặc thay đổi tiêu chuẩn lọc.</p>
        </div>
      ) : (
        <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-4">
          {filteredTasks.map(tk => {
            const assigneeUser = users.find(u => u.id === tk.assignee_id);
            const assignerUser = users.find(u => u.id === tk.assigner_id);
            const taskProj = projects.find(p => p.id === tk.project_id);
            const canEdit = canModifyTask(tk);

            return (
              <div 
                key={tk.id} 
                className={`p-5 rounded-2xl border shadow-sm flex flex-col justify-between transition-all hover:shadow-md ${
                  isDark 
                    ? 'bg-slate-800 border-slate-700 hover:border-slate-600 shadow-slate-950/20' 
                    : 'bg-white border-slate-200 hover:border-slate-300'
                }`}
              >
                <div>
                  
                  {/* Top Badge Info */}
                  <div className="flex items-center justify-between mb-3.5">
                    <span className="text-[10px] font-semibold text-slate-400 uppercase tracking-widest block font-mono">
                      {getTypeLabels(tk.task_type)}
                    </span>
                    <span className={`text-[10px] uppercase font-semibold px-2 py-0.5 rounded border ${getStatusBadge(tk.status).style}`}>
                      {getStatusBadge(tk.status).label}
                    </span>
                  </div>

                  {/* Title and Project Name */}
                  <div className="space-y-1">
                    <h3 className="font-bold text-sm tracking-tight leading-snug line-clamp-2">
                      {tk.title}
                    </h3>
                    {taskProj && (
                      <span className="inline-block text-[10px] font-semibold bg-blue-50 text-blue-600 dark:bg-blue-900/35 dark:text-blue-300 px-1.5 py-0.5 rounded">
                        📁 Dự án: {taskProj.name}
                      </span>
                    )}
                  </div>

                  {/* Description text */}
                  {tk.description && (
                    <p className={`text-xs mt-3 line-clamp-3 leading-relaxed ${isDark ? 'text-slate-400' : 'text-slate-600'}`}>
                      {tk.description}
                    </p>
                  )}

                  {/* Related Links */}
                  {tk.related_url && (
                    <a
                      href={tk.related_url}
                      target="_blank"
                      rel="noopener noreferrer"
                      className="inline-flex items-center gap-1 text-[11px] text-blue-500 font-semibold mt-3 hover:underline"
                    >
                      <ExternalLink className="h-3 w-3" />
                      {tk.related_url}
                    </a>
                  )}

                  {/* Attachments rendering */}
                  {tk.attachments && tk.attachments.length > 0 && (
                    <div className="mt-4 pt-3 border-t border-dashed border-slate-200 dark:border-slate-700">
                      <span className="block text-[10px] font-semibold text-slate-400 mb-1.5 uppercase tracking-wide">
                        Tệp đính kèm ({tk.attachments.length}):
                      </span>
                      <div className="space-y-1">
                        {tk.attachments.map((at, i) => (
                          <a 
                            key={i} 
                            href={`/api/uploads/${encodeURIComponent(at)}`}
                            target="_blank"
                            rel="noopener noreferrer"
                            className={`p-1.5 rounded text-[11px] flex items-center gap-1.5 font-mono hover:underline transition-all ${
                              isDark ? 'bg-slate-900/40 text-slate-300 hover:text-blue-400' : 'bg-slate-50 text-slate-700 hover:text-blue-600'
                            }`}
                          >
                            <Paperclip className="h-3.5 w-3.5 text-blue-500 shrink-0" />
                            <span className="truncate flex-1">{at}</span>
                            <span className="text-[9px] opacity-75">(Bản cứng)</span>
                          </a>
                        ))}
                      </div>
                    </div>
                  )}

                  {/* Safe File selector simulation (Hide for viewers who don't own task) */}
                  {canEdit && tk.status !== 'done' && (
                    <div className="mt-3">
                      <label className="text-[10px] font-semibold text-blue-500 hover:text-blue-600 cursor-pointer inline-flex items-center gap-1">
                        <Plus className="h-3.5 w-3.5" />
                        Đính kèm tệp kết quả (Ảnh/Báo cáo)
                        <input
                          id={`task-upload-${tk.id}`}
                          type="file"
                          className="hidden"
                          onChange={(e) => handleFileUpload(tk.id, e)}
                        />
                      </label>
                      {uploadingForTaskId === tk.id && (
                        <span className="block text-[9px] text-sky-500 animate-pulse mt-0.5 font-mono">Đang tải tệp bảo mật lên máy chủ...</span>
                      )}
                    </div>
                  )}

                </div>

                {/* Bottom meta stats */}
                <div className={`mt-5 pt-3.5 border-t flex flex-col gap-2.5 ${isDark ? 'border-slate-700' : 'border-slate-100'}`}>
                  
                  {/* Priority, Start/Deadline */}
                  <div className="flex items-center justify-between text-xs">
                    <span className="flex items-center gap-1 text-slate-400">
                      <Calendar className="h-3.5 w-3.5" />
                      {tk.start_date} → {tk.due_date}
                    </span>
                    <span className={`px-1.5 py-0.5 rounded text-[10px] font-semibold ${getPriorityBadge(tk.priority).style}`}>
                      Ưu tiên: {getPriorityBadge(tk.priority).label}
                    </span>
                  </div>

                  {/* Assignee / Assigner details */}
                  <div className="flex items-center justify-between">
                    <div className="flex items-center gap-1.5">
                      <div className="h-5 w-5 rounded-full bg-slate-100 dark:bg-slate-700 text-slate-800 dark:text-slate-300 flex items-center justify-center font-bold text-[9px]">
                        {assigneeUser?.fullName.charAt(0) || 'U'}
                      </div>
                      <div className="text-[11px]">
                        <span className="text-slate-400 text-[10px] block">Người làm:</span>
                        <span className="font-semibold block -mt-0.5">{assigneeUser?.fullName || 'Chưa nhận'}</span>
                      </div>
                    </div>

                    <div className="text-right text-[11px]">
                      <span className="text-slate-400 text-[10px] block">Người giao:</span>
                      <span className="text-slate-700 dark:text-slate-300 font-medium block -mt-0.5">{assignerUser?.fullName || 'Hệ thống'}</span>
                    </div>
                  </div>

                  {/* Notes update log */}
                  {tk.notes && (
                    <div className={`p-2 rounded-xl text-[11px] leading-relaxed border ${
                      isDark ? 'bg-slate-900 border-slate-800 text-slate-350' : 'bg-slate-50 border-slate-100 text-slate-600'
                    }`}>
                      <strong className="text-blue-500 block text-[10px] tracking-wide mb-0.5 uppercase">Tiến trình hoạt động:</strong>
                      {tk.notes}
                    </div>
                  )}

                  {/* Fast Action Buttons */}
                  <div className="flex items-center gap-2 pt-2 border-t border-dashed border-slate-200 dark:border-slate-700">
                    
                    {/* Fast Status Change Select */}
                    {canEdit && (
                      <div className="flex-1 relative">
                        <select
                          id={`task-status-select-${tk.id}`}
                          value={tk.status}
                          onChange={(e) => handleStatusChange(tk.id, e.target.value as TaskStatus)}
                          className={`w-full text-[11px] font-semibold px-2 py-1 rounded bg-slate-50 text-slate-800 border focus:border-blue-500 outline-none dark:bg-slate-900 dark:border-slate-700 dark:text-slate-200`}
                        >
                          <option value="todo">Chưa làm</option>
                          <option value="doing">Đang làm</option>
                          <option value="review">Cần duyệt (Manager)</option>
                          <option value="done">Hoàn thành</option>
                          <option value="delayed">Trễ hạn</option>
                          <option value="paused">Tạm dừng</option>
                        </select>
                      </div>
                    )}

                    {/* Admin/Manager update button */}
                    {canEdit && (
                      <button
                        id={`task-edit-btn-${tk.id}`}
                        onClick={() => openEditModal(tk)}
                        className={`p-1.5 rounded border transition-colors ${
                          isDark 
                            ? 'border-slate-700 bg-slate-805 hover:bg-slate-700 text-blue-400' 
                            : 'border-slate-200 bg-white hover:bg-slate-50 text-blue-600'
                        }`}
                        title="Sửa"
                      >
                        <Edit className="h-3.5 w-3.5" />
                      </button>
                    )}

                    {/* Admin delete button */}
                    {(currentUser.role === 'admin' || currentUser.role === 'manager') && (
                      <button
                        id={`task-delete-btn-${tk.id}`}
                        onClick={() => handleDeleteTask(tk)}
                        className="p-1.5 rounded border border-rose-200 bg-rose-50 hover:bg-rose-100 text-rose-600 dark:border-rose-900/30 dark:bg-rose-950/20 dark:text-rose-400 transition-colors"
                        title="Xóa"
                      >
                        <Trash2 className="h-3.5 w-3.5" />
                      </button>
                    )}

                  </div>

                </div>

              </div>
            );
          })}
        </div>
      )}

      {/* Slide Drawer Modal Form */}
      {isFormOpen && (
        <div className="fixed inset-0 bg-black/60 backdrop-blur-xs flex items-center justify-center z-50 p-4 animate-fade-in">
          <div className={`w-full max-w-xl rounded-2xl shadow-xl border overflow-hidden transition-all ${
            isDark ? 'bg-slate-800 border-slate-700' : 'bg-white border-slate-200'
          }`}>
            
            <div className="px-6 py-4 border-b flex items-center justify-between border-slate-200 dark:border-slate-700">
              <h2 className="text-base font-bold tracking-tight">
                {editingTask ? '📝 Cập nhật thông tin công việc' : '➕ Phân công/Tạo công việc mới'}
              </h2>
              <button 
                id="task-form-close-btn"
                onClick={() => setIsFormOpen(false)}
                className="text-slate-400 hover:text-slate-600"
              >
                <X className="h-5 w-5" />
              </button>
            </div>

            <form onSubmit={handleFormSubmit} className="p-6 space-y-4 max-h-[75vh] overflow-y-auto">
              {formError && (
                <div className="p-2.5 text-xs rounded bg-rose-100 border border-rose-200 text-rose-700">
                  {formError}
                </div>
              )}

              {/* Title */}
              <div>
                <label className="block text-xs font-semibold mb-1 uppercase tracking-wider">Tiêu đề công việc *</label>
                <input
                  id="task-form-title"
                  type="text"
                  value={title}
                  onChange={(e) => setTitle(e.target.value)}
                  placeholder="Ví dụ: Tối ưu trang https://a96agency.com/..."
                  className={`w-full px-3 py-2 rounded-lg border text-xs outline-none focus:border-blue-500 ${
                    isDark ? 'bg-slate-900 border-slate-700' : 'bg-slate-50 border-slate-150'
                  }`}
                  required
                />
              </div>

              {/* Task Type and Priority */}
              <div className="grid grid-cols-2 gap-4">
                <div>
                  <label className="block text-xs font-semibold mb-1 uppercase tracking-wider">Loại công việc</label>
                  <select
                    id="task-form-type"
                    value={taskType}
                    onChange={(e) => setTaskType(e.target.value as TaskType)}
                    className={`w-full px-3 py-2 rounded-lg border text-xs outline-none ${
                      isDark ? 'bg-slate-900 border-slate-700' : 'bg-slate-50 border-slate-150'
                    }`}
                  >
                    <option value="new">Công việc mới</option>
                    <option value="recurring">Công việc cố định</option>
                    <option value="incident">Công việc phát sinh</option>
                    <option value="project">Công việc dự án</option>
                  </select>
                </div>
                <div>
                  <label className="block text-xs font-semibold mb-1 uppercase tracking-wider">Độ ưu tiên</label>
                  <select
                    id="task-form-priority"
                    value={priority}
                    onChange={(e) => setPriority(e.target.value as TaskPriority)}
                    className={`w-full px-3 py-2 rounded-lg border text-xs outline-none ${
                      isDark ? 'bg-slate-900 border-slate-700' : 'bg-slate-50 border-slate-150'
                    }`}
                  >
                    <option value="high">Cao (Hạn gấp/QC)</option>
                    <option value="medium">Trung bình</option>
                    <option value="low">Thấp</option>
                  </select>
                </div>
              </div>

              {/* Assignee and Project */}
              <div className="grid grid-cols-2 gap-4">
                <div>
                  <label className="block text-xs font-semibold mb-1 uppercase tracking-wider">Nhân sự thực hiện *</label>
                  <select
                    id="task-form-assignee"
                    value={assigneeId}
                    onChange={(e) => setAssigneeId(e.target.value)}
                    className={`w-full px-3 py-2 rounded-lg border text-xs outline-none ${
                      isDark ? 'bg-slate-900 border-slate-700' : 'bg-slate-50 border-slate-150'
                    }`}
                    required
                  >
                    <option value="">-- Chọn nhân sự --</option>
                    {users.map(u => (
                      <option key={u.id} value={u.id}>{u.fullName} ({u.role})</option>
                    ))}
                  </select>
                </div>
                <div>
                  <label className="block text-xs font-semibold mb-1 uppercase tracking-wider">Dự án</label>
                  <select
                    id="task-form-project"
                    value={projectId}
                    onChange={(e) => setProjectId(e.target.value)}
                    className={`w-full px-3 py-2 rounded-lg border text-xs outline-none ${
                      isDark ? 'bg-slate-900 border-slate-700' : 'bg-slate-50 border-slate-150'
                    }`}
                  >
                    <option value="">-- Không có dự án --</option>
                    {projects.map(p => (
                      <option key={p.id} value={p.id}>{p.name}</option>
                    ))}
                  </select>
                </div>
              </div>

              {/* Related Link Website */}
              <div>
                <label className="block text-xs font-semibold mb-1 uppercase tracking-wider">Website liên kết (nếu có)</label>
                <input
                  id="task-form-url"
                  type="url"
                  value={relatedUrl}
                  onChange={(e) => setRelatedUrl(e.target.value)}
                  placeholder="Nhập đường link (ví dụ: https://quatanglinhphat.com/...)"
                  className={`w-full px-3 py-2 rounded-lg border text-xs outline-none focus:border-blue-500 ${
                    isDark ? 'bg-slate-900 border-slate-700' : 'bg-slate-50 border-slate-150'
                  }`}
                />
              </div>

              {/* Dates */}
              <div className="grid grid-cols-2 gap-4">
                <div>
                  <label className="block text-xs font-semibold mb-1 uppercase tracking-wider">Ngày bắt đầu *</label>
                  <input
                    id="task-form-start"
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
                  <label className="block text-xs font-semibold mb-1 uppercase tracking-wider">Thời hạn (Deadline) *</label>
                  <input
                    id="task-form-due"
                    type="date"
                    value={dueDate}
                    onChange={(e) => setDueDate(e.target.value)}
                    className={`w-full px-3 py-2 rounded-lg border text-xs outline-none focus:border-blue-500 ${
                      isDark ? 'bg-slate-900 border-slate-700' : 'bg-slate-50 border-slate-150'
                    }`}
                    required
                  />
                </div>
              </div>

              {/* Description */}
              <div>
                <label className="block text-xs font-semibold mb-1 uppercase tracking-wider">Mô tả chi tiết yêu cầu</label>
                <textarea
                  id="task-form-desc"
                  rows={2}
                  value={description}
                  onChange={(e) => setDescription(e.target.value)}
                  placeholder="Mô tả cụ thể nội dung cần thực hiện để nhân viên nắm bắt..."
                  className={`w-full px-3 py-2 rounded-lg border text-xs outline-none focus:border-blue-500 ${
                    isDark ? 'bg-slate-900 border-slate-700' : 'bg-slate-50 border-slate-150'
                  }`}
                />
              </div>

              {/* Notes */}
              <div>
                <label className="block text-xs font-semibold mb-1 uppercase tracking-wider">Ghi chú tiến độ hằng ngày</label>
                <textarea
                  id="task-form-notes"
                  rows={1}
                  value={notes}
                  onChange={(e) => setNotes(e.target.value)}
                  placeholder="Ghi chú cập nhật mới nhất cho công việc này..."
                  className={`w-full px-3 py-2 rounded-lg border text-xs outline-none focus:border-blue-500 ${
                    isDark ? 'bg-slate-900 border-slate-700' : 'bg-slate-50 border-slate-150'
                  }`}
                />
              </div>

              {/* Decision Actions */}
              <div className="flex justify-end gap-2.5 pt-4 border-t border-slate-200 dark:border-slate-700">
                <button
                  id="task-form-cancel"
                  type="button"
                  onClick={() => setIsFormOpen(false)}
                  className={`px-4 py-2 border rounded-xl text-xs font-medium ${
                    isDark ? 'border-slate-700 hover:bg-slate-700' : 'border-slate-200 hover:bg-slate-50'
                  }`}
                >
                  Hủy bỏ
                </button>
                <button
                  id="task-form-submit"
                  type="submit"
                  className="px-4 py-2 bg-blue-600 hover:bg-blue-700 text-white rounded-xl text-xs font-bold shadow-md shadow-blue-500/15"
                >
                  {editingTask ? 'Lưu thay đổi' : 'Giao việc ngay'}
                </button>
              </div>

            </form>

          </div>
        </div>
      )}

    </div>
  );
}
