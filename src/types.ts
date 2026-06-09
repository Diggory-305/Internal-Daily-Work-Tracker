/**
 * @license
 * SPDX-License-Identifier: Apache-2.0
 */

export type UserRole = 'admin' | 'manager' | 'staff';

export interface User {
  id: string;
  username: string;
  fullName: string;
  role: UserRole;
  email: string;
}

export interface Project {
  id: string;
  name: string;
  code: string;
  description: string;
  createdAt: string;
}

export type TaskType = 'new' | 'recurring' | 'incident' | 'project';
export type TaskStatus = 'todo' | 'doing' | 'review' | 'done' | 'delayed' | 'paused';
export type TaskPriority = 'high' | 'medium' | 'low';

export interface Task {
  id: string;
  title: string;
  description: string;
  task_type: TaskType;
  status: TaskStatus;
  priority: TaskPriority;
  assignee_id: string;
  assigner_id: string;
  project_id: string | null;
  related_url: string | null;
  notes: string | null;
  attachments: string[];
  start_date: string;
  due_date: string;
  completed_at: string | null;
  created_at: string;
  updated_at: string;
  last_updated_by: string | null;
  recurring_task_id?: string | null;
}

export interface RecurringTask {
  id: string;
  title: string;
  description: string;
  default_assignee_id: string;
  frequency: 'daily' | 'weekly' | 'monthly';
  start_date: string;
  related_url: string | null;
  is_active: boolean;
  created_at: string;
}

export interface DailyReport {
  id: string;
  user_id: string;
  report_date: string;
  completed_work: string;
  in_progress_work: string;
  pending_work: string;
  blockers: string;
  tomorrow_plan: string;
  notes: string | null;
  created_at: string;
  updated_at: string;
}

export interface ActivityLog {
  id: string;
  user_id: string;
  username: string;
  action: string;
  details: string;
  created_at: string;
}
