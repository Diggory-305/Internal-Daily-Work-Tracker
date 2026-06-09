/**
 * @license
 * SPDX-License-Identifier: Apache-2.0
 */

import { User, Project, Task, RecurringTask, DailyReport, ActivityLog } from '../types';

const API_BASE = '/api';

const getAuthHeaders = (): Record<string, string> => {
  const headers: Record<string, string> = { 'Content-Type': 'application/json' };
  const token = localStorage.getItem('internal_tracker_token');
  if (token) {
    headers['Authorization'] = `Bearer ${token}`;
  } else {
    // Fallback for seamless retro-compatibility in local cache
    const savedUser = localStorage.getItem('internal_tracker_user');
    if (savedUser) {
      try {
        const user = JSON.parse(savedUser);
        if (user && user.id) {
          headers['x-user-id'] = user.id;
          headers['x-user-role'] = user.role;
        }
      } catch (e) {}
    }
  }
  return headers;
};

async function fetchWithAuth(url: string, init: RequestInit = {}): Promise<Response> {
  const authHeaders = getAuthHeaders();
  const options = {
    ...init,
    headers: {
      ...authHeaders,
      ...(init.headers || {})
    }
  };
  return fetch(url, options);
}

export const apiService = {
  // Authentication
  async login(username: string, password: string): Promise<{ success: boolean; user: User; token: string; error?: string }> {
    const res = await fetch(`${API_BASE}/auth/login`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ username, password })
    });
    if (!res.ok) {
      const err = await res.json();
      throw new Error(err.error || 'Đăng nhập không thành công');
    }
    return res.json();
  },

  async changePassword(currentPassword: string, newPassword: string): Promise<{ success: boolean; error?: string; message?: string }> {
    const res = await fetchWithAuth(`${API_BASE}/auth/change-password`, {
      method: 'POST',
      body: JSON.stringify({ currentPassword, newPassword })
    });
    if (!res.ok) {
      const err = await res.json();
      throw new Error(err.error || 'Gặp sự cố khi đổi mật khẩu');
    }
    return res.json();
  },

  // Users
  async getUsers(): Promise<User[]> {
    const res = await fetchWithAuth(`${API_BASE}/users`);
    if (!res.ok) {
      const err = await res.json().catch(() => ({}));
      throw new Error(err.error || 'Lỗi tải danh sách người dùng.');
    }
    const data = await res.json();
    return Array.isArray(data) ? data : [];
  },

  async createUser(data: Partial<User> & { password?: string; operatorId: string; operatorName: string }): Promise<User> {
    const res = await fetchWithAuth(`${API_BASE}/users`, {
      method: 'POST',
      body: JSON.stringify(data)
    });
    if (!res.ok) {
      const err = await res.json();
      throw new Error(err.error || 'Lỗi thêm nhân viên');
    }
    return res.json();
  },

  async deleteUser(id: string, operatorId: string, operatorName: string): Promise<boolean> {
    const res = await fetchWithAuth(`${API_BASE}/users/${id}?operatorId=${operatorId}&operatorName=${operatorName}`, {
      method: 'DELETE'
    });
    return res.ok;
  },

  // Projects
  async getProjects(): Promise<Project[]> {
    const res = await fetchWithAuth(`${API_BASE}/projects`);
    if (!res.ok) {
      const err = await res.json().catch(() => ({}));
      throw new Error(err.error || 'Lỗi tải danh sách dự án.');
    }
    const data = await res.json();
    return Array.isArray(data) ? data : [];
  },

  async createProject(data: Partial<Project> & { operatorId: string; operatorName: string }): Promise<Project> {
    const res = await fetchWithAuth(`${API_BASE}/projects`, {
      method: 'POST',
      body: JSON.stringify(data)
    });
    if (!res.ok) {
      const err = await res.json().catch(() => ({}));
      throw new Error(err.error || 'Lỗi tạo dự án mới.');
    }
    return res.json();
  },

  // Tasks
  async getTasks(date?: string): Promise<Task[]> {
    const url = date ? `${API_BASE}/tasks?date=${date}` : `${API_BASE}/tasks`;
    const res = await fetchWithAuth(url);
    if (!res.ok) {
      const err = await res.json().catch(() => ({}));
      throw new Error(err.error || 'Lỗi tải danh sách công việc.');
    }
    const data = await res.json();
    return Array.isArray(data) ? data : [];
  },

  async createTask(data: Partial<Task> & { operatorId: string; operatorName: string }): Promise<Task> {
    const res = await fetchWithAuth(`${API_BASE}/tasks`, {
      method: 'POST',
      body: JSON.stringify(data)
    });
    if (!res.ok) {
      const err = await res.json();
      throw new Error(err.error || 'Lỗi tạo công việc');
    }
    return res.json();
  },

  async updateTask(id: string, data: Partial<Task> & { operatorId: string; operatorName: string }): Promise<Task> {
    const res = await fetchWithAuth(`${API_BASE}/tasks/${id}`, {
      method: 'PUT',
      body: JSON.stringify(data)
    });
    if (!res.ok) {
      const err = await res.json().catch(() => ({}));
      throw new Error(err.error || 'Lỗi cập nhật công việc.');
    }
    return res.json();
  },

  async deleteTask(id: string, operatorId: string, operatorName: string): Promise<boolean> {
    const res = await fetchWithAuth(`${API_BASE}/tasks/${id}?operatorId=${operatorId}&operatorName=${operatorName}`, {
      method: 'DELETE'
    });
    return res.ok;
  },

  // Recurring Tasks
  async getRecurringTasks(): Promise<RecurringTask[]> {
    const res = await fetchWithAuth(`${API_BASE}/recurring-tasks`);
    if (!res.ok) {
      const err = await res.json().catch(() => ({}));
      throw new Error(err.error || 'Lỗi tải danh sách công việc cố định.');
    }
    const data = await res.json();
    return Array.isArray(data) ? data : [];
  },

  async createRecurringTask(data: Partial<RecurringTask> & { operatorId: string; operatorName: string }): Promise<RecurringTask> {
    const res = await fetchWithAuth(`${API_BASE}/recurring-tasks`, {
      method: 'POST',
      body: JSON.stringify(data)
    });
    if (!res.ok) {
      const err = await res.json();
      throw new Error(err.error || 'Lỗi tạo công việc cố định');
    }
    return res.json();
  },

  async updateRecurringTask(id: string, data: Partial<RecurringTask> & { operatorId: string; operatorName: string }): Promise<RecurringTask> {
    const res = await fetchWithAuth(`${API_BASE}/recurring-tasks/${id}`, {
      method: 'PUT',
      body: JSON.stringify(data)
    });
    if (!res.ok) {
      const err = await res.json().catch(() => ({}));
      throw new Error(err.error || 'Lỗi cập nhật công việc cố định.');
    }
    return res.json();
  },

  async deleteRecurringTask(id: string, operatorId: string, operatorName: string): Promise<boolean> {
    const res = await fetchWithAuth(`${API_BASE}/recurring-tasks/${id}?operatorId=${operatorId}&operatorName=${operatorName}`, {
      method: 'DELETE'
    });
    return res.ok;
  },

  // Daily Reports
  async getDailyReports(): Promise<DailyReport[]> {
    const res = await fetchWithAuth(`${API_BASE}/daily-reports`);
    if (!res.ok) {
      const err = await res.json().catch(() => ({}));
      throw new Error(err.error || 'Lỗi tải danh sách báo cáo ngày.');
    }
    const data = await res.json();
    return Array.isArray(data) ? data : [];
  },

  async submitDailyReport(data: Partial<DailyReport> & { operatorName: string }): Promise<DailyReport> {
    const res = await fetchWithAuth(`${API_BASE}/daily-reports`, {
      method: 'POST',
      body: JSON.stringify(data)
    });
    if (!res.ok) {
      const err = await res.json().catch(() => ({}));
      throw new Error(err.error || 'Lỗi gửi báo cáo ngày.');
    }
    return res.json();
  },

  // Activity Logs
  async getActivityLogs(): Promise<ActivityLog[]> {
    const res = await fetchWithAuth(`${API_BASE}/activity-logs`);
    if (!res.ok) {
      const err = await res.json().catch(() => ({}));
      throw new Error(err.error || 'Lỗi tải lịch sử hoạt động.');
    }
    const data = await res.json();
    return Array.isArray(data) ? data : [];
  },

  // Zalo Import Parses
  async parseZaloText(text: string, defaultAssigneeId: string): Promise<{
    success: boolean;
    assigneeId: string;
    assigneeName: string;
    userMatched: boolean;
    date: string;
    tasks: Array<{ title: string; task_type: string; related_url: string | null; priority: string }>;
  }> {
    const res = await fetchWithAuth(`${API_BASE}/zalo-import/parse`, {
      method: 'POST',
      body: JSON.stringify({ text, defaultAssigneeId })
    });
    return res.json();
  },

  async commitZaloTasks(data: {
    tasks: any[];
    assigneeId: string;
    date: string;
    operatorId: string;
    operatorName: string;
  }): Promise<any> {
    const res = await fetchWithAuth(`${API_BASE}/zalo-import/commit`, {
      method: 'POST',
      body: JSON.stringify(data)
    });
    return res.json();
  },

  // safe upload file
  async uploadFile(taskId: string, fileName: string, fileContent: string, uploaderId: string, uploaderName: string): Promise<any> {
    const res = await fetchWithAuth(`${API_BASE}/upload`, {
      method: 'POST',
      body: JSON.stringify({ taskId, fileName, fileContent, uploaderId, uploaderName })
    });
    if (!res.ok) {
      const err = await res.json();
      throw new Error(err.error || 'Lỗi tải lên tệp tin');
    }
    return res.json();
  }
};
