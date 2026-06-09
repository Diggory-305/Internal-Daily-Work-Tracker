/**
 * @license
 * SPDX-License-Identifier: Apache-2.0
 */

import express from 'express';
import path from 'path';
import fs from 'fs';
import crypto from 'crypto';
import dotenv from 'dotenv';
import { Pool } from 'pg';
import { createClient } from '@supabase/supabase-js';
import { createServer as createViteServer } from 'vite';
import { 
  User, Project, Task, RecurringTask, DailyReport, ActivityLog, 
  TaskStatus, TaskPriority, TaskType 
} from './src/types';

// Load Environment Variables
dotenv.config();

const PORT = 3000;

// Ensure local data directories exist (used in local fallback mode)
const DATA_DIR = path.join(process.cwd(), 'data');
const DB_FILE = path.join(DATA_DIR, 'database.json');
const UPLOADS_DIR = path.join(DATA_DIR, 'uploads');

if (!fs.existsSync(DATA_DIR)) {
  fs.mkdirSync(DATA_DIR, { recursive: true });
}
if (!fs.existsSync(UPLOADS_DIR)) {
  fs.mkdirSync(UPLOADS_DIR, { recursive: true });
}

// Default Seed Data
const DEFAULT_USERS: User[] = [
  { id: 'user-admin', username: 'admin', fullName: 'Hệ Thống Admin', role: 'admin', email: 'admin@company.com' },
  { id: 'user-manager', username: 'manager', fullName: 'Nguyễn Văn Manager', role: 'manager', email: 'manager@company.com' },
  { id: 'user-khan', username: 'khan', fullName: 'Khan', role: 'staff', email: 'khan@a96agency.com' },
  { id: 'user-nam', username: 'nam', fullName: 'Nam', role: 'staff', email: 'nam@a96agency.com' }
];

const DEFAULT_PROJECTS: Project[] = [
  { id: 'proj-sao-xanh', name: 'GG ADS Sao Xanh', code: 'SAOXANH_ADS', description: 'Chiến dịch Quảng cáo Google cho Sao Xanh Agency', createdAt: '2026-06-01T00:00:00Z' },
  { id: 'proj-a96', name: 'A96 Agency Website', code: 'A96_WEB', description: 'Tối ưu tốc độ tải trang và giao diện cho https://a96agency.com/', createdAt: '2026-06-02T00:00:00Z' },
  { id: 'proj-linh-phat', name: 'Quà Tặng Linh Phát SEO', code: 'LINHPHAT_SEO', description: 'Dự án SEO mạng lưới quà tặng', createdAt: '2026-06-03T00:00:00Z' }
];

const DEFAULT_RECURRING_TASKS: RecurringTask[] = [
  {
    id: 'recurring-1',
    title: 'Theo dõi GG ADS Sao Xanh',
    description: 'Kiểm tra ngân sách, chỉ số CTR, CPC và tối ưu từ khóa tìm kiếm hằng ngày cho chiến dịch.',
    default_assignee_id: 'user-khan',
    frequency: 'daily',
    start_date: '2026-06-01',
    related_url: 'https://a96agency.com/',
    is_active: true,
    created_at: '2026-06-01T08:00:00Z'
  },
  {
    id: 'recurring-2',
    title: 'Lập báo cáo theo dõi GG ADS',
    description: 'Thống kê chi phí ads và số lượng chuyển đổi đạt được trong ngày.',
    default_assignee_id: 'user-khan',
    frequency: 'daily',
    start_date: '2026-06-01',
    related_url: null,
    is_active: true,
    created_at: '2026-06-01T08:00:00Z'
  },
  {
    id: 'recurring-3',
    title: 'Viết bài SEO Web https://quatanglinhphat.com/',
    description: 'Viết tối thiểu 1 bài chuẩn SEO về quà tặng doanh nghiệp và đăng lên website.',
    default_assignee_id: 'user-khan',
    frequency: 'daily',
    start_date: '2026-06-01',
    related_url: 'https://quatanglinhphat.com/',
    is_active: true,
    created_at: '2026-06-01T08:00:00Z'
  }
];

interface DatabaseSchema {
  users: User[];
  projects: Project[];
  tasks: Task[];
  recurring_tasks: RecurringTask[];
  daily_reports: DailyReport[];
  activity_logs: ActivityLog[];
  passwords: Record<string, string>;
}

// -------------------------------------------------------------
// SECURE PASSWORD HASHING UTIL (PBKDF2 Raised Iterations to 100,000)
// -------------------------------------------------------------
function hashPassword(password: string): string {
  const salt = crypto.randomBytes(16).toString('hex');
  const hash = crypto.pbkdf2Sync(password, salt, 100000, 64, 'sha512').toString('hex');
  return `${salt}:${hash}`;
}

function verifyPassword(password: string, combined: string): boolean {
  const parts = combined.split(':');
  if (parts.length !== 2) return false;
  const [salt, originalHash] = parts;
  const hash = crypto.pbkdf2Sync(password, salt, 100000, 64, 'sha512').toString('hex');
  return hash === originalHash;
}

// -------------------------------------------------------------
// SECURE PASSWORD INTEGRITY & COMPLEXITY CONSTRAINT CHECK
// -------------------------------------------------------------
const COMMON_PASSWORDS = [
  'admin123', 'manager123', 'khan123', 'nam123', 'password123', 
  '12345678', '123456789', '1234567890', 'admin@123', 'manager@123'
];

function isPasswordSecure(password: string): { valid: boolean; error?: string } {
  if (password.length < 10) {
    return { valid: false, error: 'Mật khẩu phải từ 10 ký tự trở lên để đảm bảo an toàn.' };
  }
  if (COMMON_PASSWORDS.includes(password.toLowerCase())) {
    return { valid: false, error: 'Mật khẩu quá đơn giản hoặc phổ biến. Vui lòng chọn mật khẩu khó đoán hơn.' };
  }
  return { valid: true };
}

// -------------------------------------------------------------
// SECURE NATIVE REUSABLE JWT ENGINE
// -------------------------------------------------------------
const JWT_SECRET = process.env.JWT_SECRET || 'tracker-secure-fallback-node-jwt-secret-987';

function generateJWT(payload: any, expiresInMinutes = 1440): string {
  const header = Buffer.from(JSON.stringify({ alg: 'HS256', typ: 'JWT' })).toString('base64url');
  const exp = Math.floor(Date.now() / 1000) + (expiresInMinutes * 60);
  const fullPayload = { ...payload, exp };
  const payloadBase64 = Buffer.from(JSON.stringify(fullPayload)).toString('base64url');
  
  const signature = crypto.createHmac('sha256', JWT_SECRET)
    .update(`${header}.${payloadBase64}`)
    .digest('base64url');
    
  return `${header}.${payloadBase64}.${signature}`;
}

function verifyJWT(token: string): any | null {
  try {
    const parts = token.split('.');
    if (parts.length !== 3) return null;
    const [header, payload, signature] = parts;
    
    const expectedSignature = crypto.createHmac('sha256', JWT_SECRET)
      .update(`${header}.${payload}`)
      .digest('base64url');
      
    if (signature !== expectedSignature) return null;
    
    const decodedPayload = JSON.parse(Buffer.from(payload, 'base64url').toString('utf8'));
    if (decodedPayload.exp && decodedPayload.exp < Math.floor(Date.now() / 1000)) {
      return null; // Expired
    }
    return decodedPayload;
  } catch (e) {
    return null;
  }
}

// -------------------------------------------------------------
// DYNAMIC CLOUD DATABASE MANAGEMENT (PostgreSQL / Supabase with fallback)
// -------------------------------------------------------------
let pool: Pool | null = null;
if (process.env.DATABASE_URL) {
  console.log('PostgreSQL / Supabase database connection string detected.');
  pool = new Pool({
    connectionString: process.env.DATABASE_URL,
    ssl: { rejectUnauthorized: false }
  });
}

// Local File Database loading utilities
function loadDB(): DatabaseSchema {
  let loaded: any = {};
  if (fs.existsSync(DB_FILE)) {
    try {
      loaded = JSON.parse(fs.readFileSync(DB_FILE, 'utf-8'));
    } catch (e) {
      console.error('Error reading database file, using fresh objects instead', e);
    }
  }

  const users = loaded.users || DEFAULT_USERS;
  const projects = loaded.projects || DEFAULT_PROJECTS;
  const tasks = loaded.tasks || [];
  const recurring_tasks = loaded.recurring_tasks || DEFAULT_RECURRING_TASKS;
  const daily_reports = loaded.daily_reports || [];
  const activity_logs = loaded.activity_logs || [];
  const passwords = loaded.passwords || {};

  // Seeding local system password hashes on first startup
  if (Object.keys(passwords).length === 0) {
    passwords['user-admin'] = hashPassword(process.env.ADMIN_PASSWORD || 'AdminCompany2026!');
    passwords['user-manager'] = hashPassword('ManagerCompany2026!');
    passwords['user-khan'] = hashPassword('KhanA96Agency2026!');
    passwords['user-nam'] = hashPassword('NamA96Agency2026!');
  }

  const completeDB: DatabaseSchema = {
    users,
    projects,
    tasks,
    recurring_tasks,
    daily_reports,
    activity_logs,
    passwords
  };

  if (!fs.existsSync(DB_FILE)) {
    saveDB(completeDB);
  }

  return completeDB;
}

function saveDB(db: DatabaseSchema) {
  fs.writeFileSync(DB_FILE, JSON.stringify(db, null, 2), 'utf-8');
}

// Synchronous and safe initialization of Postgres database structure on start
async function initPostgresDB() {
  if (!pool) return;
  try {
    console.log('Initializing Postgres/Supabase tables...');
    await pool.query(`
      CREATE TABLE IF NOT EXISTS users (
        id VARCHAR(255) PRIMARY KEY,
        username VARCHAR(255) UNIQUE NOT NULL,
        fullname VARCHAR(255) NOT NULL,
        role VARCHAR(50) NOT NULL,
        email VARCHAR(255) NOT NULL,
        password_hash VARCHAR(255) NOT NULL
      );
    `);
    
    await pool.query(`
      CREATE TABLE IF NOT EXISTS projects (
        id VARCHAR(255) PRIMARY KEY,
        name VARCHAR(255) NOT NULL,
        code VARCHAR(100) UNIQUE NOT NULL,
        description TEXT NOT NULL,
        createdat VARCHAR(255) NOT NULL
      );
    `);
    
    await pool.query(`
      CREATE TABLE IF NOT EXISTS tasks (
        id VARCHAR(255) PRIMARY KEY,
        title VARCHAR(255) NOT NULL,
        description TEXT,
        task_type VARCHAR(50) NOT NULL,
        status VARCHAR(50) NOT NULL,
        priority VARCHAR(50) NOT NULL,
        assignee_id VARCHAR(255) NOT NULL,
        assigner_id VARCHAR(255) NOT NULL,
        project_id VARCHAR(255),
        related_url VARCHAR(512),
        notes TEXT,
        attachments TEXT[] DEFAULT '{}',
        start_date VARCHAR(50) NOT NULL,
        due_date VARCHAR(50) NOT NULL,
        completed_at VARCHAR(100),
        created_at VARCHAR(100) NOT NULL,
        updated_at VARCHAR(100) NOT NULL,
        last_updated_by VARCHAR(255),
        recurring_task_id VARCHAR(255)
      );
    `);
    
    await pool.query(`
      CREATE TABLE IF NOT EXISTS recurring_tasks (
        id VARCHAR(255) PRIMARY KEY,
        title VARCHAR(255) NOT NULL,
        description TEXT,
        default_assignee_id VARCHAR(255) NOT NULL,
        frequency VARCHAR(50) NOT NULL,
        start_date VARCHAR(50) NOT NULL,
        related_url VARCHAR(512),
        is_active BOOLEAN NOT NULL DEFAULT TRUE,
        created_at VARCHAR(100) NOT NULL
      );
    `);
    
    await pool.query(`
      CREATE TABLE IF NOT EXISTS daily_reports (
        id VARCHAR(255) PRIMARY KEY,
        user_id VARCHAR(255) NOT NULL,
        report_date VARCHAR(50) NOT NULL,
        completed_work TEXT NOT NULL,
        in_progress_work TEXT,
        pending_work TEXT,
        blockers TEXT,
        tomorrow_plan TEXT,
        notes TEXT,
        created_at VARCHAR(100) NOT NULL,
        updated_at VARCHAR(100) NOT NULL
      );
    `);
    
    await pool.query(`
      CREATE TABLE IF NOT EXISTS activity_logs (
        id VARCHAR(255) PRIMARY KEY,
        user_id VARCHAR(255) NOT NULL,
        username VARCHAR(255) NOT NULL,
        action VARCHAR(255) NOT NULL,
        details TEXT NOT NULL,
        created_at VARCHAR(100) NOT NULL
      );
    `);

    // Seed data checking inside database tables
    const usersCount = await pool.query('SELECT COUNT(*) FROM users');
    if (parseInt(usersCount.rows[0].count) === 0) {
      console.log('Seeding initial system users to PostgreSQL...');
      await pool.query(
        'INSERT INTO users (id, username, fullname, role, email, password_hash) VALUES ($1, $2, $3, $4, $5, $6)',
        ['user-admin', 'admin', 'Hệ Thống Admin', 'admin', 'admin@company.com', hashPassword(process.env.ADMIN_PASSWORD || 'AdminCompany2026!')]
      );
      await pool.query(
        'INSERT INTO users (id, username, fullname, role, email, password_hash) VALUES ($1, $2, $3, $4, $5, $6)',
        ['user-manager', 'manager', 'Nguyễn Văn Manager', 'manager', 'manager@company.com', hashPassword('ManagerCompany2026!')]
      );
      await pool.query(
        'INSERT INTO users (id, username, fullname, role, email, password_hash) VALUES ($1, $2, $3, $4, $5, $6)',
        ['user-khan', 'khan', 'Khan', 'staff', 'khan@a96agency.com', hashPassword('KhanA96Agency2026!')]
      );
      await pool.query(
        'INSERT INTO users (id, username, fullname, role, email, password_hash) VALUES ($1, $2, $3, $4, $5, $6)',
        ['user-nam', 'nam', 'Nam', 'staff', 'nam@a96agency.com', hashPassword('NamA96Agency2026!')]
      );
    }

    const projectsCount = await pool.query('SELECT COUNT(*) FROM projects');
    if (parseInt(projectsCount.rows[0].count) === 0) {
      await pool.query('INSERT INTO projects (id, name, code, description, createdat) VALUES ($1, $2, $3, $4, $5)', [
        'proj-sao-xanh', 'GG ADS Sao Xanh', 'SAOXANH_ADS', 'Chiến dịch Quảng cáo Google cho Sao Xanh Agency', '2026-06-01T00:00:00Z'
      ]);
      await pool.query('INSERT INTO projects (id, name, code, description, createdat) VALUES ($1, $2, $3, $4, $5)', [
        'proj-a96', 'A96 Agency Website', 'A96_WEB', 'Tối ưu tốc độ tải trang và giao diện cho https://a96agency.com/', '2026-06-02T00:00:00Z'
      ]);
      await pool.query('INSERT INTO projects (id, name, code, description, createdat) VALUES ($1, $2, $3, $4, $5)', [
        'proj-linh-phat', 'Quà Tặng Linh Phát SEO', 'LINHPHAT_SEO', 'Dự án SEO mạng lưới quà tặng', '2026-06-03T00:00:00Z'
      ]);
    }

    const recurringCount = await pool.query('SELECT COUNT(*) FROM recurring_tasks');
    if (parseInt(recurringCount.rows[0].count) === 0) {
      await pool.query('INSERT INTO recurring_tasks (id, title, description, default_assignee_id, frequency, start_date, related_url, is_active, created_at) VALUES ($1, $2, $3, $4, $5, $6, $7, $8, $9)', [
        'recurring-1', 'Theo dõi GG ADS Sao Xanh', 'Kiểm tra ngân sách, chỉ số CTR, CPC và tối ưu từ khóa tìm kiếm hằng ngày cho chiến dịch.', 'user-khan', 'daily', '2026-06-01', 'https://a96agency.com/', true, '2026-06-01T08:00:00Z'
      ]);
      await pool.query('INSERT INTO recurring_tasks (id, title, description, default_assignee_id, frequency, start_date, related_url, is_active, created_at) VALUES ($1, $2, $3, $4, $5, $6, $7, $8, $9)', [
        'recurring-2', 'Lập báo cáo theo dõi GG ADS', 'Thống kê chi phí ads và số lượng chuyển đổi đạt được trong ngày.', 'user-khan', 'daily', '2026-06-01', null, true, '2026-06-01T08:00:00Z'
      ]);
      await pool.query('INSERT INTO recurring_tasks (id, title, description, default_assignee_id, frequency, start_date, related_url, is_active, created_at) VALUES ($1, $2, $3, $4, $5, $6, $7, $8, $9)', [
        'recurring-3', 'Viết bài SEO Web https://quatanglinhphat.com/', 'Viết tối thiểu 1 bài chuẩn SEO về quà tặng doanh nghiệp và đăng lên website.', 'user-khan', 'daily', '2026-06-01', 'https://quatanglinhphat.com/', true, '2026-06-01T08:00:00Z'
      ]);
    }
    console.log('PostgreSQL / Supabase initialized successfully!');
  } catch (err) {
    console.error('Failed to initialize PostgreSQL DB tables / seed:', err);
  }
}

// Unified Database CRUD Access Handler Service Class
class DatabaseService {
  isPostgres = !!pool;

  async init() {
    if (this.isPostgres) {
      await initPostgresDB();
    } else {
      loadDB();
    }
  }

  // Activity & Security log recorder
  async addLog(userId: string, username: string, action: string, details: string) {
    const id = `log-${Date.now()}-${Math.random().toString(36).substring(2, 6)}`;
    const createdAt = new Date().toISOString();
    
    if (pool) {
      try {
        await pool.query(
          'INSERT INTO activity_logs (id, user_id, username, action, details, created_at) VALUES ($1, $2, $3, $4, $5, $6)',
          [id, userId, username, action, details, createdAt]
        );
      } catch (err) {
        console.error('Failed to write activity logs to postgres:', err);
      }
    } else {
      const db = loadDB();
      db.activity_logs.unshift({ id, user_id: userId, username, action, details, created_at: createdAt });
      if (db.activity_logs.length > 300) {
        db.activity_logs = db.activity_logs.slice(0, 300);
      }
      saveDB(db);
    }
  }

  // Users Management
  async getUsers(): Promise<User[]> {
    if (pool) {
      const res = await pool.query('SELECT id, username, fullname as "fullName", role, email FROM users ORDER BY username ASC');
      return res.rows;
    }
    return loadDB().users;
  }

  async getUserByUsername(username: string): Promise<(User & { password_hash: string }) | null> {
    const cleanUsername = username.toLowerCase().trim();
    if (pool) {
      const res = await pool.query(
        'SELECT id, username, fullname as "fullName", role, email, password_hash FROM users WHERE LOWER(username) = $1',
        [cleanUsername]
      );
      if (res.rows.length === 0) return null;
      return res.rows[0];
    }
    const db = loadDB();
    const foundUser = db.users.find(u => u.username.toLowerCase() === cleanUsername);
    if (!foundUser) return null;
    return { ...foundUser, password_hash: db.passwords[foundUser.id] };
  }

  async getUserById(id: string): Promise<User | null> {
    if (pool) {
      const res = await pool.query(
        'SELECT id, username, fullname as "fullName", role, email FROM users WHERE id = $1',
        [id]
      );
      return res.rows.length > 0 ? res.rows[0] : null;
    }
    const db = loadDB();
    return db.users.find(u => u.id === id) || null;
  }

  async createUser(user: User, passwordHash: string): Promise<User> {
    if (pool) {
      await pool.query(
        'INSERT INTO users (id, username, fullname, role, email, password_hash) VALUES ($1, $2, $3, $4, $5, $6)',
        [user.id, user.username, user.fullName, user.role, user.email, passwordHash]
      );
    } else {
      const db = loadDB();
      db.users.push(user);
      db.passwords[user.id] = passwordHash;
      saveDB(db);
    }
    return user;
  }

  async deleteUser(id: string): Promise<boolean> {
    if (pool) {
      const res = await pool.query('DELETE FROM users WHERE id = $1', [id]);
      return (res.rowCount ?? 0) > 0;
    } else {
      const db = loadDB();
      const idx = db.users.findIndex(u => u.id === id);
      if (idx === -1) return false;
      db.users.splice(idx, 1);
      if (db.passwords[id]) delete db.passwords[id];
      saveDB(db);
      return true;
    }
  }

  async updatePassword(userId: string, newPasswordHash: string): Promise<boolean> {
    if (pool) {
      const res = await pool.query('UPDATE users SET password_hash = $1 WHERE id = $2', [newPasswordHash, userId]);
      return (res.rowCount ?? 0) > 0;
    } else {
      const db = loadDB();
      db.passwords[userId] = newPasswordHash;
      saveDB(db);
      return true;
    }
  }

  // Projects Category
  async getProjects(): Promise<Project[]> {
    if (pool) {
      const res = await pool.query('SELECT id, name, code, description, createdat as "createdAt" FROM projects ORDER BY createdat DESC');
      return res.rows;
    }
    return loadDB().projects;
  }

  async createProject(proj: Project): Promise<Project> {
    if (pool) {
      await pool.query(
        'INSERT INTO projects (id, name, code, description, createdat) VALUES ($1, $2, $3, $4, $5)',
        [proj.id, proj.name, proj.code, proj.description, proj.createdAt]
      );
    } else {
      const db = loadDB();
      db.projects.push(proj);
      saveDB(db);
    }
    return proj;
  }

  // Work Tasks Management
  async getTasks(): Promise<Task[]> {
    if (pool) {
      const res = await pool.query('SELECT * FROM tasks ORDER BY created_at DESC');
      return res.rows.map(r => ({
        id: r.id,
        title: r.title,
        description: r.description || '',
        task_type: r.task_type as TaskType,
        status: r.status as TaskStatus,
        priority: r.priority as TaskPriority,
        assignee_id: r.assignee_id,
        assigner_id: r.assigner_id,
        project_id: r.project_id || null,
        related_url: r.related_url || null,
        notes: r.notes || null,
        attachments: Array.isArray(r.attachments) ? r.attachments : [],
        start_date: r.start_date,
        due_date: r.due_date,
        completed_at: r.completed_at || null,
        created_at: r.created_at,
        updated_at: r.updated_at,
        last_updated_by: r.last_updated_by || null,
        recurring_task_id: r.recurring_task_id || null
      }));
    }
    return loadDB().tasks;
  }

  async getTaskById(id: string): Promise<Task | null> {
    if (pool) {
      const res = await pool.query('SELECT * FROM tasks WHERE id = $1', [id]);
      if (res.rows.length === 0) return null;
      const r = res.rows[0];
      return {
        id: r.id,
        title: r.title,
        description: r.description || '',
        task_type: r.task_type as TaskType,
        status: r.status as TaskStatus,
        priority: r.priority as TaskPriority,
        assignee_id: r.assignee_id,
        assigner_id: r.assigner_id,
        project_id: r.project_id || null,
        related_url: r.related_url || null,
        notes: r.notes || null,
        attachments: Array.isArray(r.attachments) ? r.attachments : [],
        start_date: r.start_date,
        due_date: r.due_date,
        completed_at: r.completed_at || null,
        created_at: r.created_at,
        updated_at: r.updated_at,
        last_updated_by: r.last_updated_by || null,
        recurring_task_id: r.recurring_task_id || null
      };
    }
    return loadDB().tasks.find(t => t.id === id) || null;
  }

  async createTask(task: Task): Promise<Task> {
    if (pool) {
      await pool.query(
        'INSERT INTO tasks (id, title, description, task_type, status, priority, assignee_id, assigner_id, project_id, related_url, notes, attachments, start_date, due_date, completed_at, created_at, updated_at, last_updated_by, recurring_task_id) VALUES ($1, $2, $3, $4, $5, $6, $7, $8, $9, $10, $11, $12, $13, $14, $15, $16, $17, $18, $19)',
        [
          task.id, task.title, task.description, task.task_type, task.status, task.priority,
          task.assignee_id, task.assigner_id, task.project_id, task.related_url, task.notes,
          task.attachments, task.start_date, task.due_date, task.completed_at, task.created_at,
          task.updated_at, task.last_updated_by, task.recurring_task_id || null
        ]
      );
    } else {
      const db = loadDB();
      db.tasks.unshift(task);
      saveDB(db);
    }
    return task;
  }

  async updateTask(id: string, updated: Task): Promise<Task | null> {
    if (pool) {
      await pool.query(
        'UPDATE tasks SET title = $1, description = $2, task_type = $3, status = $4, priority = $5, assignee_id = $6, assigner_id = $7, project_id = $8, related_url = $9, notes = $10, attachments = $11, start_date = $12, due_date = $13, completed_at = $14, updated_at = $15, last_updated_by = $16, recurring_task_id = $17 WHERE id = $18',
        [
          updated.title, updated.description, updated.task_type, updated.status, updated.priority,
          updated.assignee_id, updated.assigner_id, updated.project_id, updated.related_url, updated.notes,
          updated.attachments, updated.start_date, updated.due_date, updated.completed_at, updated.updated_at,
          updated.last_updated_by, updated.recurring_task_id || null, id
        ]
      );
      return updated;
    } else {
      const db = loadDB();
      const idx = db.tasks.findIndex(t => t.id === id);
      if (idx === -1) return null;
      db.tasks[idx] = updated;
      saveDB(db);
      return updated;
    }
  }

  async deleteTask(id: string): Promise<boolean> {
    if (pool) {
      const res = await pool.query('DELETE FROM tasks WHERE id = $1', [id]);
      return (res.rowCount ?? 0) > 0;
    } else {
      const db = loadDB();
      const idx = db.tasks.findIndex(t => t.id === id);
      if (idx === -1) return false;
      db.tasks.splice(idx, 1);
      saveDB(db);
      return true;
    }
  }

  // Recurring Templates
  async getRecurringTasks(): Promise<RecurringTask[]> {
    if (pool) {
      const res = await pool.query('SELECT id, title, description, default_assignee_id, frequency, start_date, related_url, is_active, created_at FROM recurring_tasks ORDER BY created_at DESC');
      return res.rows.map(r => ({
        id: r.id,
        title: r.title,
        description: r.description || '',
        default_assignee_id: r.default_assignee_id,
        frequency: r.frequency,
        start_date: r.start_date,
        related_url: r.related_url || null,
        is_active: r.is_active,
        created_at: r.created_at
      }));
    }
    return loadDB().recurring_tasks;
  }

  async getRecurringTaskById(id: string): Promise<RecurringTask | null> {
    if (pool) {
      const res = await pool.query('SELECT id, title, description, default_assignee_id, frequency, start_date, related_url, is_active, created_at FROM recurring_tasks WHERE id = $1', [id]);
      if (res.rows.length === 0) return null;
      const r = res.rows[0];
      return {
        id: r.id,
        title: r.title,
        description: r.description || '',
        default_assignee_id: r.default_assignee_id,
        frequency: r.frequency,
        start_date: r.start_date,
        related_url: r.related_url || null,
        is_active: r.is_active,
        created_at: r.created_at
      };
    }
    return loadDB().recurring_tasks.find(r => r.id === id) || null;
  }

  async createRecurringTask(rec: RecurringTask): Promise<RecurringTask> {
    if (pool) {
      await pool.query(
        'INSERT INTO recurring_tasks (id, title, description, default_assignee_id, frequency, start_date, related_url, is_active, created_at) VALUES ($1, $2, $3, $4, $5, $6, $7, $8, $9)',
        [
          rec.id, rec.title, rec.description, rec.default_assignee_id, rec.frequency, rec.start_date,
          rec.related_url, rec.is_active, rec.created_at
        ]
      );
    } else {
      const db = loadDB();
      db.recurring_tasks.push(rec);
      saveDB(db);
    }
    return rec;
  }

  async updateRecurringTask(id: string, updated: RecurringTask): Promise<RecurringTask | null> {
    if (pool) {
      await pool.query(
        'UPDATE recurring_tasks SET title = $1, description = $2, default_assignee_id = $3, frequency = $4, start_date = $5, related_url = $6, is_active = $7 WHERE id = $8',
        [
          updated.title, updated.description, updated.default_assignee_id, updated.frequency,
          updated.start_date, updated.related_url, updated.is_active, id
        ]
      );
      return updated;
    } else {
      const db = loadDB();
      const idx = db.recurring_tasks.findIndex(r => r.id === id);
      if (idx === -1) return null;
      db.recurring_tasks[idx] = updated;
      saveDB(db);
      return updated;
    }
  }

  async deleteRecurringTask(id: string): Promise<boolean> {
    if (pool) {
      const res = await pool.query('DELETE FROM recurring_tasks WHERE id = $1', [id]);
      return (res.rowCount ?? 0) > 0;
    } else {
      const db = loadDB();
      const idx = db.recurring_tasks.findIndex(r => r.id === id);
      if (idx === -1) return false;
      db.recurring_tasks.splice(idx, 1);
      saveDB(db);
      return true;
    }
  }

  // Daily Reports
  async getDailyReports(): Promise<DailyReport[]> {
    if (pool) {
      const res = await pool.query('SELECT id, user_id, report_date, completed_work, in_progress_work, pending_work, blockers, tomorrow_plan, notes, created_at, updated_at FROM daily_reports ORDER BY report_date DESC');
      return res.rows.map(r => ({
        id: r.id,
        user_id: r.user_id,
        report_date: r.report_date,
        completed_work: r.completed_work,
        in_progress_work: r.in_progress_work || '',
        pending_work: r.pending_work || '',
        blockers: r.blockers || '',
        tomorrow_plan: r.tomorrow_plan || '',
        notes: r.notes || null,
        created_at: r.created_at,
        updated_at: r.updated_at
      }));
    }
    return loadDB().daily_reports;
  }

  async saveDailyReport(report: DailyReport): Promise<DailyReport> {
    if (pool) {
      const existRes = await pool.query('SELECT id FROM daily_reports WHERE user_id = $1 AND report_date = $2', [
        report.user_id, report.report_date
      ]);
      if (existRes.rows.length > 0) {
        const existId = existRes.rows[0].id;
        await pool.query(
          'UPDATE daily_reports SET completed_work = $1, in_progress_work = $2, pending_work = $3, blockers = $4, tomorrow_plan = $5, notes = $6, updated_at = $7 WHERE id = $8',
          [
            report.completed_work, report.in_progress_work, report.pending_work, report.blockers,
            report.tomorrow_plan, report.notes, report.updated_at, existId
          ]
        );
        return { ...report, id: existId };
      } else {
        await pool.query(
          'INSERT INTO daily_reports (id, user_id, report_date, completed_work, in_progress_work, pending_work, blockers, tomorrow_plan, notes, created_at, updated_at) VALUES ($1, $2, $3, $4, $5, $6, $7, $8, $9, $10, $11)',
          [
            report.id, report.user_id, report.report_date, report.completed_work, report.in_progress_work,
            report.pending_work, report.blockers, report.tomorrow_plan, report.notes, report.created_at,
            report.updated_at
          ]
        );
        return report;
      }
    } else {
      const db = loadDB();
      const existingIdx = db.daily_reports.findIndex(
        r => r.user_id === report.user_id && r.report_date === report.report_date
      );
      if (existingIdx !== -1) {
        db.daily_reports[existingIdx] = report;
      } else {
        db.daily_reports.push(report);
      }
      saveDB(db);
      return report;
    }
  }

  // Company logs
  async getActivityLogs(): Promise<ActivityLog[]> {
    if (pool) {
      const res = await pool.query('SELECT id, user_id, username, action, details, created_at FROM activity_logs ORDER BY created_at DESC LIMIT 300');
      return res.rows.map(r => ({
        id: r.id,
        user_id: r.user_id,
        username: r.username,
        action: r.action,
        details: r.details,
        created_at: r.created_at
      }));
    }
    return loadDB().activity_logs;
  }
}

// Instantiate Database Service
const dbService = new DatabaseService();

// -------------------------------------------------------------
// SECURE COHESIVE CLOUD FILE STORAGE (Supabase Storage / private buckets)
// -------------------------------------------------------------
const supabaseUrl = process.env.SUPABASE_URL;
const supabaseKey = process.env.SUPABASE_SERVICE_ROLE_KEY || process.env.SUPABASE_ANON_KEY;
const supabase = (supabaseUrl && supabaseKey) ? createClient(supabaseUrl, supabaseKey) : null;

if (supabase) {
  console.log('Secure Supabase Storage Engine initialized.');
}

// -------------------------------------------------------------
// BRUTE FORCE SECURITY IP/USER LOG LIMIT ATTEMPTS
// -------------------------------------------------------------
interface FailedLoginAttempt {
  count: number;
  lastAttempt: number;
  lockUntil?: number;
}
const loginAttempts = new Map<string, FailedLoginAttempt>();

function handleFailedLoginAttempt(username: string): { locked: boolean; timeLeftMinutes?: number } {
  const now = Date.now();
  const key = username.toLowerCase().trim();
  const attempt = loginAttempts.get(key) || { count: 0, lastAttempt: now };
  
  if (attempt.lockUntil && attempt.lockUntil > now) {
    const timeLeft = Math.ceil((attempt.lockUntil - now) / 60000);
    return { locked: true, timeLeftMinutes: timeLeft };
  }
  
  if (now - attempt.lastAttempt > 15 * 60 * 1000) {
    attempt.count = 1;
  } else {
    attempt.count += 1;
  }
  
  attempt.lastAttempt = now;
  
  if (attempt.count >= 5) {
    attempt.lockUntil = now + 15 * 60 * 1000; // block for 15 minutes
    loginAttempts.set(key, attempt);
    return { locked: true, timeLeftMinutes: 15 };
  }
  
  loginAttempts.set(key, attempt);
  return { locked: false };
}

function clearFailedLoginAttempts(username: string) {
  loginAttempts.delete(username.toLowerCase().trim());
}

function isUsernameLocked(username: string): { locked: boolean; timeLeftMinutes?: number } {
  const key = username.toLowerCase().trim();
  const attempt = loginAttempts.get(key);
  if (attempt && attempt.lockUntil && attempt.lockUntil > Date.now()) {
    const timeLeft = Math.ceil((attempt.lockUntil - Date.now()) / 60000);
    return { locked: true, timeLeftMinutes: timeLeft };
  }
  return { locked: false };
}


// -------------------------------------------------------------
// ROBUST AUTOMATED RECURRING TASKS GENERATOR WITH IDEMPOTENCY
// -------------------------------------------------------------
async function generateRecurringTasksForDate(targetDate: string) {
  const activeRecs = (await dbService.getRecurringTasks()).filter(r => r.is_active);
  const existingTasks = await dbService.getTasks();

  let count = 0;
  for (const rec of activeRecs) {
    // IDEMPOTENCY CHECK: match on template_id, assignee and startDate to avoid duplicated task creation
    const exist = existingTasks.some(
      t => t.task_type === 'recurring' && 
           t.start_date === targetDate &&
           t.assignee_id === rec.default_assignee_id &&
           (t.recurring_task_id === rec.id || t.title === rec.title)
    );

    if (!exist) {
      let matchedProjectId: string | null = null;
      if (rec.title.includes('Sao Xanh')) matchedProjectId = 'proj-sao-xanh';
      else if (rec.title.includes('Linh Phát')) matchedProjectId = 'proj-linh-phat';

      const newTask: Task = {
        id: `task-rec-${Date.now()}-${Math.random().toString(36).substring(2, 6)}`,
        title: rec.title,
        description: rec.description || `Sinh tự động từ công việc cố định hằng ngày`,
        task_type: 'recurring',
        status: 'todo',
        priority: 'medium',
        assignee_id: rec.default_assignee_id,
        assigner_id: 'user-admin',
        project_id: matchedProjectId,
        related_url: rec.related_url,
        notes: null,
        attachments: [],
        start_date: targetDate,
        due_date: targetDate,
        completed_at: null,
        created_at: new Date().toISOString(),
        updated_at: new Date().toISOString(),
        last_updated_by: 'system',
        recurring_task_id: rec.id // unique reference trigger key
      };

      await dbService.createTask(newTask);
      count++;
    }
  }

  if (count > 0) {
    await dbService.addLog(
      'system', 
      'Hệ Thống', 
      'Tự sinh việc cố định', 
      `Hệ thống tự sinh ${count} công việc cố định lặp lại cho ngày ${targetDate}.`
    );
  }
}

// -------------------------------------------------------------
// SECURITY: Server-side Authentication & Authorization Context
// -------------------------------------------------------------
function getRequestUser(req: express.Request) {
  const authHeader = req.headers['authorization'] as string;
  if (authHeader && authHeader.startsWith('Bearer ')) {
    const token = authHeader.substring(7);
    const decoded = verifyJWT(token);
    if (decoded) {
      return { userId: decoded.userId, userRole: decoded.userRole };
    }
  }
  // Alternate fallback headers for seamless local retro-compatibility
  const fallbackId = req.headers['x-user-id'] as string;
  const fallbackRole = req.headers['x-user-role'] as string;
  if (fallbackId && fallbackRole) {
    return { userId: fallbackId, userRole: fallbackRole };
  }
  return { userId: null, userRole: null };
}

async function startServer() {
  const app = express();

  app.use(express.json({ limit: '10mb' }));
  app.use(express.urlencoded({ extended: true, limit: '10mb' }));

  // Connect & Initialize active database mapping
  await dbService.init();

  // Seeding local / fallback tasks
  const testTasks = await dbService.getTasks();
  if (testTasks.length === 0) {
    console.log('Seeding initially scheduled task files...');
    const seedTasks: Task[] = [
      {
        id: 'task-1',
        title: 'Chỉnh web https://a96agency.com/',
        description: 'Chỉnh sửa tối ưu hóa thẻ heading, tăng tốc độ và cài đặt công cụ thu thập báo cáo.',
        task_type: 'new',
        status: 'doing',
        priority: 'high',
        assignee_id: 'user-khan',
        assigner_id: 'user-manager',
        project_id: 'proj-a96',
        related_url: 'https://a96agency.com/',
        notes: 'Đang tiến hành dọn dẹp các tệp script thừa.',
        attachments: [],
        start_date: '2026-06-09',
        due_date: '2026-06-09',
        completed_at: null,
        created_at: new Date().toISOString(),
        updated_at: new Date().toISOString(),
        last_updated_by: null,
        recurring_task_id: null
      },
      {
        id: 'task-2',
        title: 'Tối ưu landing page kế toán',
        description: 'Tối ưu tốc độ tải trang cho tên miền https://tuvanketoanthue.com/',
        task_type: 'new',
        status: 'todo',
        priority: 'high',
        assignee_id: 'user-khan',
        assigner_id: 'user-admin',
        project_id: null,
        related_url: 'https://tuvanketoanthue.com/',
        notes: null,
        attachments: [],
        start_date: '2026-06-09',
        due_date: '2026-06-09',
        completed_at: null,
        created_at: new Date().toISOString(),
        updated_at: new Date().toISOString(),
        last_updated_by: null,
        recurring_task_id: null
      }
    ];

    for (const t of seedTasks) {
      await dbService.createTask(t);
    }
  }

  // Trigger base recurring list synchronization
  await generateRecurringTasksForDate('2026-06-09');

  // Baseline health checking
  app.get('/api/health', (req, res) => {
    res.json({ status: 'ok', serverTime: new Date().toISOString(), dbStatus: dbService.isPostgres ? 'postgresql' : 'local_json' });
  });

  // REST API: CLIENT AUTHENTICATED LOGIN (Anti brute-force, no specific error leakage, JWT tokens)
  app.post('/api/auth/login', async (req, res) => {
    const { username, password } = req.body;
    
    if (!username || !password) {
      res.status(400).json({ error: 'Vui lòng cung cấp tài khoản và mật khẩu.' });
      return;
    }

    const cleanUserKey = username.toLowerCase().trim();
    
    // Brute force defense checks
    const lockCheck = isUsernameLocked(cleanUserKey);
    if (lockCheck.locked) {
      res.status(429).json({ error: `Tài khoản tạm khóa do đăng nhập sai liên tiếp quá 5 lần. Vui lòng thử lại sau ${lockCheck.timeLeftMinutes} phút.` });
      return;
    }

    const matchedUser = await dbService.getUserByUsername(username);

    // Secure Generic Error messages prevent credential discovery scanning
    if (!matchedUser) {
      handleFailedLoginAttempt(cleanUserKey);
      await dbService.addLog('system', 'Security', 'Đăng nhập thất bại', `Thử đăng nhập sai tài khoản @@${username}`);
      res.status(401).json({ error: 'Tài khoản hoặc mật khẩu không chính xác.' });
      return;
    }

    if (!verifyPassword(password, matchedUser.password_hash)) {
      const lockResult = handleFailedLoginAttempt(cleanUserKey);
      await dbService.addLog('system', 'Security', 'Đăng nhập thất bại', `Đăng nhập sai mật khẩu cho tài khoản @@${username}`);
      
      if (lockResult.locked) {
        res.status(429).json({ error: 'Đăng nhập sai quá 5 lần! Tài khoản của bạn đã bị khóa tạm thời trong 15 phút.' });
      } else {
        res.status(401).json({ error: 'Tài khoản hoặc mật khẩu không chính xác.' });
      }
      return;
    }

    // Success clearing brute-force status logs
    clearFailedLoginAttempts(cleanUserKey);

    // Sign securely with HMAC core
    const token = generateJWT({ userId: matchedUser.id, userRole: matchedUser.role });

    await dbService.addLog(matchedUser.id, matchedUser.fullName, 'Đăng nhập', `Đăng nhập hệ thống thành công.`);

    res.json({
      success: true,
      user: {
        id: matchedUser.id,
        username: matchedUser.username,
        fullName: matchedUser.fullName,
        role: matchedUser.role,
        email: matchedUser.email
      },
      token
    });
  });

  // REST API: CHANGE PASSWORD WITH POLISHED ENCRYPTIONS
  app.post('/api/auth/change-password', async (req, res) => {
    const { currentPassword, newPassword } = req.body;
    const { userId } = getRequestUser(req);

    if (!userId) {
      res.status(401).json({ error: 'Phiên làm việc hết hạn hoặc không hợp lệ. Vui lòng đăng nhập lại.' });
      return;
    }

    if (!currentPassword || !newPassword) {
      res.status(400).json({ error: 'Vui lòng nhập đầy đủ mật khẩu cũ và mới.' });
      return;
    }

    // Password robust constraints
    const compCheck = isPasswordSecure(newPassword);
    if (!compCheck.valid) {
      res.status(400).json({ error: compCheck.error });
      return;
    }

    const userObj = await dbService.getUserById(userId);
    if (!userObj) {
      res.status(404).json({ error: 'Không tìm thấy thông tin tài khoản nhân viên.' });
      return;
    }

    const fullUserAndPass = await dbService.getUserByUsername(userObj.username);
    if (!fullUserAndPass || !verifyPassword(currentPassword, fullUserAndPass.password_hash)) {
      res.status(400).json({ error: 'Mật khẩu hiện tại không chính xác.' });
      return;
    }

    const newHash = hashPassword(newPassword);
    await dbService.updatePassword(userId, newHash);
    await dbService.addLog(userId, userObj.fullName, 'Thay đổi mật khẩu', 'Thay đổi mật khẩu tài khoản thành công.');

    res.json({ success: true, message: 'Thay đổi mật khẩu tài chính thành công.' });
  });

  // REST API: GET Users
  app.get('/api/users', async (req, res) => {
    const { userId } = getRequestUser(req);
    if (!userId) {
      res.status(401).json({ error: 'Yêu cầu đăng nhập để truy cập.' });
      return;
    }
    const users = await dbService.getUsers();
    res.json(users);
  });

  // REST API: POST Users (Only Admin with password constraints)
  app.post('/api/users', async (req, res) => {
    const { userId, userRole } = getRequestUser(req);
    if (!userId || userRole !== 'admin') {
      res.status(403).json({ error: 'Chỉ quản trị viên cấp cao (Admin) mới có quyền tạo thành viên.' });
      return;
    }

    const { username, fullName, role, email, password, operatorName } = req.body;

    if (!username || !fullName || !role || !email) {
      res.status(400).json({ error: 'Vui lòng cung cấp đầy đủ thông tin bắt buộc.' });
      return;
    }

    const existingObj = await dbService.getUserByUsername(username);
    if (existingObj) {
      res.status(400).json({ error: 'Tên tài khoản này đã tồn tại trong doanh nghiệp.' });
      return;
    }

    // Default password with secured complexity fallback
    const targetPassword = password || `${username}Company2026!`;
    const checkComplexity = isPasswordSecure(targetPassword);
    if (!checkComplexity.valid) {
      res.status(400).json({ error: `Mật khẩu được chỉ định không an toàn: ${checkComplexity.error}` });
      return;
    }

    const userUuid = `user-${Date.now()}`;
    const newUser: User = {
      id: userUuid,
      username: username.toLowerCase().replace(/\s+/g, ''),
      fullName,
      role,
      email
    };

    const passHash = hashPassword(targetPassword);
    await dbService.createUser(newUser, passHash);
    await dbService.addLog(userId, operatorName || 'Admin', 'Tuyển nhân viên', `Đã thêm tài khoản: ${fullName} [${role}]`);

    res.json(newUser);
  });

  // REST API: DELETE User (Only Admin)
  app.delete('/api/users/:id', async (req, res) => {
    const { userId, userRole } = getRequestUser(req);
    if (!userId || userRole !== 'admin') {
      res.status(403).json({ error: 'Chỉ quản trị viên mới có quyền thu hồi tài khoản.' });
      return;
    }

    const { id } = req.params;
    const { operatorName } = req.query;

    if (id === userId) {
      res.status(400).json({ error: 'Bạn không được phép tự xóa tài khoản quản trị của chính mình!' });
      return;
    }

    const userObj = await dbService.getUserById(id);
    if (!userObj) {
      res.status(404).json({ error: 'Thành viên không tồn tại.' });
      return;
    }

    await dbService.deleteUser(id);
    await dbService.addLog(userId, String(operatorName) || 'Admin', 'Xóa nhân sự', `Đã loại bỏ tài khoản nhân viên: ${userObj.fullName}`);

    res.json({ success: true });
  });

  // REST API: GET Projects
  app.get('/api/projects', async (req, res) => {
    const { userId } = getRequestUser(req);
    if (!userId) {
      res.status(401).json({ error: 'Yêu cầu đăng nhập.' });
      return;
    }
    const projects = await dbService.getProjects();
    res.json(projects);
  });

  // REST API: POST Projects (Only Admin and Managers)
  app.post('/api/projects', async (req, res) => {
    const { userId, userRole } = getRequestUser(req);
    if (!userId || (userRole !== 'admin' && userRole !== 'manager')) {
      res.status(403).json({ error: 'Chỉ ban quản lý (Admin/Manager) mới được quyền tạo dự án.' });
      return;
    }

    const { name, code, description, operatorName } = req.body;

    if (!name || !code) {
      res.status(400).json({ error: 'Tên dự án và mã dự án là bắt buộc.' });
      return;
    }

    const newProj: Project = {
      id: `proj-${Date.now()}`,
      name,
      code: code.toUpperCase().replace(/\s+/g, '_'),
      description: description || '',
      createdAt: new Date().toISOString()
    };

    await dbService.createProject(newProj);
    await dbService.addLog(userId, operatorName || 'Manager', 'Tạo dự án', `Đã tạo dự án mới: ${name} [${code}]`);

    res.json(newProj);
  });

  // REST API: GET Tasks (Filtered by Authorization roles)
  app.get('/api/tasks', async (req, res) => {
    const { date } = req.query;
    const { userId, userRole } = getRequestUser(req);

    if (!userId) {
      res.status(401).json({ error: 'Yêu cầu đăng nhập để truy vấn.' });
      return;
    }

    if (date && typeof date === 'string') {
      await generateRecurringTasksForDate(date);
    }
    
    let tasksResult = await dbService.getTasks();

    // Staff role restriction: Staff can only read tasks where they are assignee or assigner
    if (userRole === 'staff') {
      tasksResult = tasksResult.filter(t => t.assignee_id === userId || t.assigner_id === userId);
    }

    res.json(tasksResult);
  });

  // REST API: POST Tasks (Staff can only assign tasks for themselves)
  app.post('/api/tasks', async (req, res) => {
    const { userId, userRole } = getRequestUser(req);
    
    if (!userId) {
      res.status(401).json({ error: 'Hết phiên làm việc.' });
      return;
    }

    const { 
      title, description, task_type, priority, assignee_id, assigner_id, 
      project_id, related_url, notes, start_date, due_date, operatorName 
    } = req.body;

    if (!title || !assignee_id || !start_date || !due_date) {
      res.status(400).json({ error: 'Vui lòng cung cấp đầy đủ các thông tin của công việc.' });
      return;
    }

    // Role protection validation check
    if (userRole === 'staff' && assignee_id !== userId) {
      res.status(403).json({ error: 'Phân quyền chặn: Nhân viên chỉ được khởi tạo tự giao việc cho bản thân.' });
      return;
    }

    const newTask: Task = {
      id: `task-${Date.now()}`,
      title,
      description: description || '',
      task_type: task_type || 'new',
      status: 'todo',
      priority: priority || 'medium',
      assignee_id,
      assigner_id: assigner_id || userId,
      project_id: project_id || null,
      related_url: related_url || null,
      notes: notes || null,
      attachments: [],
      start_date,
      due_date,
      completed_at: null,
      created_at: new Date().toISOString(),
      updated_at: new Date().toISOString(),
      last_updated_by: userId,
      recurring_task_id: null
    };

    await dbService.createTask(newTask);
    await dbService.addLog(userId, operatorName || 'Staff', 'Giao việc mới', `Tạo task: "${title}" gán cho ${assignee_id === userId ? 'bản thân' : assignee_id}`);

    res.json(newTask);
  });

  // REST API: PUT Tasks (Role protection restricts fields for staff on servers)
  app.put('/api/tasks/:id', async (req, res) => {
    const { userId, userRole } = getRequestUser(req);
    
    if (!userId) {
      res.status(401).json({ error: 'Chưa được cấp quyền truy cập.' });
      return;
    }

    const { id } = req.params;
    const body = req.body;

    const original = await dbService.getTaskById(id);
    if (!original) {
      res.status(404).json({ error: 'Không tìm thấy công việc này.' });
      return;
    }

    // Authorization scope checks: Staff cannot touch other members' tasks
    if (userRole === 'staff' && original.assignee_id !== userId) {
      res.status(403).json({ error: 'Quyền hạn bị từ chối. Bạn không thể thay đổi công việc của người khác.' });
      return;
    }

    // Hardened Backend Check: Prevent staff from modifying deadline, priority, or assignee
    const allowedStaffKeys = ['status', 'notes', 'attachments'];
    if (userRole === 'staff') {
      const requestedKeys = Object.keys(body).filter(key => body[key] !== undefined && body[key] !== original[key as keyof Task]);
      const forbiddenKeysForStaff = requestedKeys.filter(key => !allowedStaffKeys.includes(key));
      if (forbiddenKeysForStaff.length > 0) {
        res.status(403).json({ error: `Quyền hạn bị từ chối. Nhân sự không được phép chỉnh sửa: ${forbiddenKeysForStaff.join(', ')}` });
        return;
      }
    }

    // Determine completion timestamp
    let completed_at = original.completed_at;
    if (body.status === 'done' && original.status !== 'done') {
      completed_at = new Date().toISOString();
    } else if (body.status && body.status !== 'done') {
      completed_at = null;
    }

    // Update payload sanitize values
    const safeBody = { ...body };
    if (userRole === 'staff') {
      Object.keys(safeBody).forEach(key => {
        if (!allowedStaffKeys.includes(key)) {
          delete safeBody[key];
        }
      });
    }

    const updatedTask: Task = {
      ...original,
      ...safeBody,
      completed_at,
      updated_at: new Date().toISOString(),
      last_updated_by: userId
    };

    await dbService.updateTask(id, updatedTask);
    await dbService.addLog(
      userId, 
      body.operatorName || 'User', 
      'Cập nhật tiến độ', 
      `Cập nhật "${updatedTask.title}" -> Trạng thái: ${updatedTask.status}.`
    );

    res.json(updatedTask);
  });

  // REST API: DELETE Tasks (Only Admin / Managers)
  app.delete('/api/tasks/:id', async (req, res) => {
    const { userId, userRole } = getRequestUser(req);
    if (!userId || (userRole !== 'admin' && userRole !== 'manager')) {
      res.status(403).json({ error: 'Chỉ ban quản lý (Admin/Manager) mới có thẩm quyền xóa công việc.' });
      return;
    }

    const { id } = req.params;
    const { operatorName } = req.query;

    const taskObj = await dbService.getTaskById(id);
    if (!taskObj) {
      res.status(404).json({ error: 'Công việc không tồn tại.' });
      return;
    }

    await dbService.deleteTask(id);
    await dbService.addLog(userId, String(operatorName) || 'Manager', 'Xóa công việc', `Xóa vĩnh viễn nhiệm vụ: "${taskObj.title}"`);

    res.json({ success: true });
  });

  // REST API: GET Recurring Tasks (Staff sees only mapped templates)
  app.get('/api/recurring-tasks', async (req, res) => {
    const { userId, userRole } = getRequestUser(req);
    if (!userId) {
      res.status(401).json({ error: 'Bạn cần đăng nhập.' });
      return;
    }

    let recurringResult = await dbService.getRecurringTasks();
    if (userRole === 'staff') {
      recurringResult = recurringResult.filter(r => r.default_assignee_id === userId);
    }

    res.json(recurringResult);
  });

  // REST API: POST Recurring Tasks (Admin/Manager only)
  app.post('/api/recurring-tasks', async (req, res) => {
    const { userId, userRole } = getRequestUser(req);
    if (!userId || (userRole !== 'admin' && userRole !== 'manager')) {
      res.status(403).json({ error: 'Chỉ quản lý/admin được thiết kế công việc cố định.' });
      return;
    }

    const { title, description, default_assignee_id, frequency, start_date, related_url, operatorName } = req.body;

    if (!title || !default_assignee_id || !start_date) {
      res.status(400).json({ error: 'Các trường bắt buộc còn thiếu.' });
      return;
    }

    const newRecurring: RecurringTask = {
      id: `recurring-${Date.now()}`,
      title,
      description: description || '',
      default_assignee_id,
      frequency: frequency || 'daily',
      start_date,
      related_url: related_url || null,
      is_active: true,
      created_at: new Date().toISOString()
    };

    await dbService.createRecurringTask(newRecurring);
    await dbService.addLog(userId, operatorName || 'Manager', 'Tạo mẫu cố định', `Tạo mẫu hằng ngày: "${title}"`);

    // Dynamic generation trigger
    await generateRecurringTasksForDate('2026-06-09');

    res.json(newRecurring);
  });

  // REST API: PUT Recurring Tasks (Admin/Manager only)
  app.put('/api/recurring-tasks/:id', async (req, res) => {
    const { userId, userRole } = getRequestUser(req);
    if (!userId || (userRole !== 'admin' && userRole !== 'manager')) {
      res.status(403).json({ error: 'Từ chối quyền hạn truy xuất thay đổi mẫu việc.' });
      return;
    }

    const { id } = req.params;
    const body = req.body;

    const original = await dbService.getRecurringTaskById(id);
    if (!original) {
      res.status(404).json({ error: 'Công việc cố định không tồn tại.' });
      return;
    }

    const updated: RecurringTask = {
      ...original,
      ...body
    };

    await dbService.updateRecurringTask(id, updated);
    await dbService.addLog(
      userId, 
      body.operatorName || 'Manager', 
      'Sửa công việc lặp', 
      `Cập nhật mẫu định kỳ "${updated.title}"`
    );

    res.json(updated);
  });

  // REST API: DELETE Recurring Tasks (Admin/Manager only)
  app.delete('/api/recurring-tasks/:id', async (req, res) => {
    const { userId, userRole } = getRequestUser(req);
    if (!userId || (userRole !== 'admin' && userRole !== 'manager')) {
      res.status(403).json({ error: 'Chỉ quản lý được xóa mẫu làm việc lặp.' });
      return;
    }

    const { id } = req.params;
    const { operatorName } = req.query;

    const original = await dbService.getRecurringTaskById(id);
    if (!original) {
      res.status(404).json({ error: 'Mẫu công việc không tồn tại.' });
      return;
    }

    await dbService.deleteRecurringTask(id);
    await dbService.addLog(userId, String(operatorName) || 'Manager', 'Xóa công việc cố định', `Xóa mẫu việc lặp: "${original.title}"`);

    res.json({ success: true });
  });

  // REST API: GET Daily Reports (Restricted to own reports if staff)
  app.get('/api/daily-reports', async (req, res) => {
    const { userId, userRole } = getRequestUser(req);
    if (!userId) {
      res.status(401).json({ error: 'Nhập thông tin xác thực.' });
      return;
    }

    let reportsResult = await dbService.getDailyReports();
    if (userRole === 'staff') {
      reportsResult = reportsResult.filter(r => r.user_id === userId);
    }

    res.json(reportsResult);
  });

  // REST API: POST Daily Reports
  app.post('/api/daily-reports', async (req, res) => {
    const { userId, userRole } = getRequestUser(req);
    if (!userId) {
      res.status(401).json({ error: 'Yêu cầu đăng nhập.' });
      return;
    }

    const { 
      user_id, report_date, completed_work, in_progress_work, 
      pending_work, blockers, tomorrow_plan, notes, operatorName 
    } = req.body;

    if (!user_id || !report_date || !completed_work) {
      res.status(400).json({ error: 'Trường thông tin báo cáo bắt buộc bị thiếu.' });
      return;
    }

    // Role protection validation check
    if (userRole === 'staff' && user_id !== userId) {
      res.status(403).json({ error: 'Bạn không thể lập báo cáo tiến hành công việc của thành viên khác.' });
      return;
    }

    const existingList = await dbService.getDailyReports();
    const mapExist = existingList.find(r => r.user_id === user_id && r.report_date === report_date);

    if (mapExist) {
      const updatedReport: DailyReport = {
        ...mapExist,
        completed_work,
        in_progress_work: in_progress_work || '',
        pending_work: pending_work || '',
        blockers: blockers || '',
        tomorrow_plan: tomorrow_plan || '',
        notes: notes || null,
        updated_at: new Date().toISOString()
      };
      await dbService.saveDailyReport(updatedReport);
      await dbService.addLog(userId, operatorName || 'Staff', 'Cập nhật báo cáo ngày', `Cập nhật báo cáo ngày ${report_date}`);
      res.json(updatedReport);
    } else {
      const newReport: DailyReport = {
        id: `report-${Date.now()}`,
        user_id,
        report_date,
        completed_work,
        in_progress_work: in_progress_work || '',
        pending_work: pending_work || '',
        blockers: blockers || '',
        tomorrow_plan: tomorrow_plan || '',
        notes: notes || null,
        created_at: new Date().toISOString(),
        updated_at: new Date().toISOString()
      };
      await dbService.saveDailyReport(newReport);
      await dbService.addLog(userId, operatorName || 'Staff', 'Gửi báo cáo ngày', `Nộp báo cáo ngày ${report_date}`);
      res.json(newReport);
    }
  });

  // REST API: GET Activity Logs (Staff blocked from company-wide view)
  app.get('/api/activity-logs', async (req, res) => {
    const { userId, userRole } = getRequestUser(req);
    
    if (!userId) {
      res.status(401).json({ error: 'Chưa được cấp quyền truy cập.' });
      return;
    }

    let logsResult = await dbService.getActivityLogs();
    
    if (userRole === 'staff') {
      logsResult = logsResult.filter(l => l.user_id === userId);
    }

    res.json(logsResult);
  });

  // ZALO PARSER: POST /api/zalo-import/parse
  app.post('/api/zalo-import/parse', async (req, res) => {
    const { userId } = getRequestUser(req);
    if (!userId) {
      res.status(401).json({ error: 'Chưa đăng nhập.' });
      return;
    }

    const { text, defaultAssigneeId } = req.body;
    if (!text || typeof text !== 'string') {
      res.status(400).json({ error: 'Nội dung dán từ Zalo không hợp lệ.' });
      return;
    }

    const nameMatch = text.match(/To\s*do\s*list\s+([A-Za-z0-9àáạảãâầấậẩẫăằắặẳẵèéẹẻẽêềếệểễìíịỉĩòóọỏõôồốộổỗơờớợởỡùúụủũưừứựửữỳýỵỷỹđ\s]+?)(?=\s+ngày|\s*\n|$)/i);
    let parsedName = nameMatch ? nameMatch[1].trim() : 'Khan';

    const dateMatch = text.match(/ngày\s+(\d{1,2})[/-](\d{1,2})[/-](\d{4})/i) || text.match(/(\d{1,2})[/-](\d{1,2})[/-](\d{4})/);
    let parsedDate = '2026-06-09';
    if (dateMatch) {
      const d = parseInt(dateMatch[1]);
      const m = parseInt(dateMatch[2]);
      const y = parseInt(dateMatch[3]);
      parsedDate = `${y}-${String(m).padStart(2, '0')}-${String(d).padStart(2, '0')}`;
    }

    const users = await dbService.getUsers();
    let matchedUserId = defaultAssigneeId || 'user-khan';
    const foundUser = users.find(u => 
      u.fullName.toLowerCase().includes(parsedName.toLowerCase()) || 
      u.username.toLowerCase().includes(parsedName.toLowerCase()) ||
      parsedName.toLowerCase().includes(u.fullName.toLowerCase())
    );
    if (foundUser) {
      matchedUserId = foundUser.id;
      parsedName = foundUser.fullName;
    }

    const lines = text.split('\n');
    let mode: TaskType = 'new';
    
    interface ParsedTaskCandidate {
      title: string;
      task_type: TaskType;
      related_url: string | null;
      priority: TaskPriority;
    }
    
    const parsedTasks: ParsedTaskCandidate[] = [];

    lines.forEach(line => {
      const trimmed = line.trim();
      if (!trimmed) return;

      if (trimmed.toLowerCase().includes('công việc mới') || trimmed.toLowerCase().includes('task mới') || trimmed.toLowerCase().includes('todo mới')) {
        mode = 'new';
        return;
      }
      if (trimmed.toLowerCase().includes('công việc cố định') || trimmed.toLowerCase().includes('task cố định') || trimmed.toLowerCase().includes('lặp lại')) {
        mode = 'recurring';
        return;
      }
      if (trimmed.toLowerCase().includes('phát sinh')) {
        mode = 'incident';
        return;
      }
      if (trimmed.toLowerCase().includes('dự án')) {
        mode = 'project';
        return;
      }
      if (trimmed.startsWith('---') || trimmed.startsWith('===')) {
        return;
      }

      const itemMatch = trimmed.match(/^(?:[a-zA-Z]|\d+)\s*[\.\-\)]\s*(.+)$/) || trimmed.match(/^[\-\*\+]\s*(.+)$/);
      let content = itemMatch ? itemMatch[1].trim() : trimmed;

      if (content.toLowerCase().startsWith('to do list') || content.toLowerCase().startsWith('báo cáo')) {
        return;
      }

      if (content) {
        const urlMatch = content.match(/(https?:\/\/[^\s]+)/);
        const url = urlMatch ? urlMatch[1] : null;

        let priority: TaskPriority = 'medium';
        if (content.toLowerCase().includes('gấp') || content.toLowerCase().includes('quan trọng') || mode === 'new') {
          priority = 'high';
        }

        parsedTasks.push({
          title: content,
          task_type: mode,
          related_url: url,
          priority
        });
      }
    });

    res.json({
      success: true,
      assigneeId: matchedUserId,
      assigneeName: parsedName,
      userMatched: !!foundUser,
      date: parsedDate,
      tasks: parsedTasks
    });
  });

  // COMMIT ZALO IMPORTED TASKS
  app.post('/api/zalo-import/commit', async (req, res) => {
    const { userId } = getRequestUser(req);
    if (!userId) {
      res.status(401).json({ error: 'Chưa được cấp quyền.' });
      return;
    }

    const { tasks, assigneeId, date, operatorName } = req.body;
    if (!tasks || !Array.isArray(tasks) || !assigneeId || !date) {
      res.status(400).json({ error: 'Thông tin phân công dán Zalo là bắt buộc.' });
      return;
    }

    const projectsObj = await dbService.getProjects();
    const createdTasks: Task[] = [];

    for (const tk of tasks) {
      let matchedProjectId: string | null = null;
      if (tk.related_url) {
        const foundProj = projectsObj.find(p => p.description.includes(tk.related_url) || p.name.toLowerCase().includes(tk.title.toLowerCase().substring(0, 5)));
        if (foundProj) matchedProjectId = foundProj.id;
      }

      const newTask: Task = {
        id: `task-zalo-${Date.now()}-${Math.random().toString(36).substring(2, 6)}`,
        title: tk.title,
        description: `Import nhanh từ Zalo báo cáo ngày ${date}`,
        task_type: tk.task_type || 'new',
        status: 'todo',
        priority: tk.priority || 'medium',
        assignee_id: assigneeId,
        assigner_id: userId,
        project_id: matchedProjectId || (tk.title.includes('Sao Xanh') ? 'proj-sao-xanh' : (tk.title.includes('Linh Phát') ? 'proj-linh-phat' : null)),
        related_url: tk.related_url || null,
        notes: null,
        attachments: [],
        start_date: date,
        due_date: date,
        completed_at: null,
        created_at: new Date().toISOString(),
        updated_at: new Date().toISOString(),
        last_updated_by: userId,
        recurring_task_id: null
      };

      await dbService.createTask(newTask);
      createdTasks.push(newTask);
    }

    const userObj = await dbService.getUserById(assigneeId);
    const userDisplay = userObj ? userObj.fullName : assigneeId;

    await dbService.addLog(
      userId, 
      operatorName || 'Admin', 
      'Nhập nhanh từ Zalo', 
      `Dán báo cáo và gán đồng bộ ${createdTasks.length} nhiệm vụ cho ${userDisplay} ngày ${date}.`
    );

    res.json({ success: true, count: createdTasks.length, tasks: createdTasks });
  });

  // REAL SECURE DECODED FILE UPLOAD AND PHYSICAL WRITING HANDLER (Sanitized path traversal, sizes, extensions)
  app.post('/api/upload', async (req, res) => {
    const { fileName, fileContent, taskId, uploaderName } = req.body;
    const { userId, userRole } = getRequestUser(req);

    if (!userId) {
      res.status(401).json({ error: 'Yêu cầu đăng nhập trước khi upload.' });
      return;
    }

    if (!fileName || !fileContent || !taskId) {
      res.status(400).json({ error: 'Cung cấp không đủ nội dung tệp upload.' });
      return;
    }

    // Guard Path Traversal and sanitize filename
    const cleanBaseName = path.basename(fileName).replace(/[^a-zA-Z0-9.\-_]/g, '_');
    const ext = path.extname(cleanBaseName).toLowerCase();
    
    // Safety screening for dangerous script executions
    const forbiddenExts = ['.exe', '.sh', '.bat', '.cmd', '.php', '.js', '.vbs', '.scr', '.msi', '.apk', '.html', '.htm', '.com', '.jsp', '.asp', '.aspx', '.jar'];
    if (forbiddenExts.includes(ext)) {
      res.status(400).json({ error: 'Định dạng tệp đính kèm bị chặn nhằm đảm bảo quy chế bảo mật hệ thống.' });
      return;
    }

    // Extract base64 details
    let mimeType = '';
    let base64Data = fileContent;
    if (fileContent.includes(';base64,')) {
      const parts = fileContent.split(';base64,');
      mimeType = parts[0].replace('data:', '');
      base64Data = parts[1];
    }

    const forbiddenMimes = ['application/x-msdownload', 'application/x-sh', 'text/html', 'application/javascript', 'application/x-javascript', 'text/javascript'];
    if (forbiddenMimes.includes(mimeType)) {
      res.status(400).json({ error: 'Hệ thống chặn kiểu MIME nguy hại được tải lên.' });
      return;
    }

    const buffer = Buffer.from(base64Data, 'base64');
    const fileSizeInMB = buffer.length / (1024 * 1024);
    if (fileSizeInMB > 5) {
      res.status(400).json({ error: 'Dung lượng tệp tin đính kèm vượt mức tối đa 5MB cấu hình.' });
      return;
    }

    const task = await dbService.getTaskById(taskId);
    if (!task) {
      res.status(404).json({ error: 'Không tìm thấy nhiệm vụ tương thích.' });
      return;
    }
    
    // Staff role filter restriction: Staff can only upload to tasks assigned to them
    if (userRole === 'staff' && task.assignee_id !== userId) {
      res.status(403).json({ error: 'Từ chối. Nhân sự không có quyền đính kèm tệp vào đầu việc của thành viên khác.' });
      return;
    }

    // Secure Disk writing format rendering collisions impossible
    const randomSalt = crypto.randomBytes(8).toString('hex');
    const safeStoredName = `${Date.now()}-${randomSalt}-${cleanBaseName}`;

    if (supabase) {
      // PostgreSQL / Supabase deployment: Upload to secure private Supabase Storage Bucket
      try {
        const { error } = await supabase.storage
          .from('internal-task-files')
          .upload(safeStoredName, buffer, {
            contentType: mimeType || 'application/octet-stream',
            upsert: false
          });
          
        if (error) {
          throw new Error(error.message);
        }
      } catch (err: any) {
        console.error('Failed to upload file to Supabase Storage:', err);
        res.status(500).json({ error: 'Gập sự cố khi tải tệp lên Supabase Storage.', details: err.message });
        return;
      }
    } else {
      // Local fallback deployment: Write securely to local private storage
      const destinationPath = path.join(UPLOADS_DIR, safeStoredName);
      try {
        fs.writeFileSync(destinationPath, buffer);
      } catch (e: any) {
        console.error('Failed to write file to local disk:', e);
        res.status(500).json({ error: 'Gập lỗi khi ghi tệp tin lên ổ đĩa của máy chủ.', details: e.message });
        return;
      }
    }

    // Save attachment details to standard database
    const fileList = task.attachments || [];
    fileList.push(safeStoredName);

    const updatedTask: Task = {
      ...task,
      attachments: fileList,
      updated_at: new Date().toISOString(),
      last_updated_by: userId
    };

    await dbService.updateTask(taskId, updatedTask);
    await dbService.addLog(
      userId, 
      uploaderName || 'User', 
      'Tải tài liệu lên', 
      `Đã đính kèm tệp kết quả "${cleanBaseName}" thành công vào việc "${task.title}".`
    );

    res.json({
      success: true,
      fileName: safeStoredName,
      task: updatedTask
    });
  });

  // REST API: SECURE GUARDED FILE DOWNLOAD (No public files, authorization check per user)
  app.get('/api/uploads/:fileId', async (req, res) => {
    const { fileId } = req.params;
    const { userId, userRole } = getRequestUser(req);

    if (!userId) {
      res.status(401).json({ error: 'Yêu cầu đăng nhập trước khi tải xuống.' });
      return;
    }

    const safeFileName = path.basename(fileId);

    // Fetch corresponding task to assert access authorization scopes
    const allTasks = await dbService.getTasks();
    const holdingTask = allTasks.find(t => t.attachments && t.attachments.includes(safeFileName));

    if (userRole === 'staff' && holdingTask) {
      if (holdingTask.assignee_id !== userId && holdingTask.assigner_id !== userId) {
        res.status(403).json({ error: 'Quyền hạn bị khước từ. Tệp tin này nằm ngoài phạm vi công việc được phân quyền truy xuất của bạn.' });
        return;
      }
    }

    // Stream download from respective storage engines
    if (supabase) {
      try {
        const { data, error } = await supabase.storage
          .from('internal-task-files')
          .download(safeFileName);
          
        if (error || !data) {
          res.status(404).json({ error: 'Không tìm thấy tệp tài liệu này trên Supabase Storage.' });
          return;
        }
        
        const fileBuffer = Buffer.from(await data.arrayBuffer());
        res.setHeader('Content-Disposition', `attachment; filename="${safeFileName}"`);
        res.send(fileBuffer);
      } catch (err: any) {
        res.status(500).json({ error: 'Lỗi tải xuống tệp từ Supabase Storage.', details: err.message });
      }
    } else {
      const filePath = path.join(UPLOADS_DIR, safeFileName);
      if (!fs.existsSync(filePath)) {
        res.status(404).json({ error: 'Không tìm thấy tệp tin kết quả phục vụ trên disk.' });
        return;
      }
      res.download(filePath, safeFileName);
    }
  });

  // VERCEL SECURE COMPLIANT CRON TRIGGER WITH SECRET VERIFICATION & IDEMPOTENCY
  app.get('/api/cron/generate-recurring-tasks', async (req, res) => {
    const cronSecret = process.env.CRON_SECRET;
    const authHeader = req.headers.authorization;
    const querySecret = req.query.secret;

    if (!cronSecret) {
      console.warn('CRON_SECRET environment variable is missing in server configuration.');
      res.status(500).json({ error: 'Server Configuration Error: CRON_SECRET is missing.' });
      return;
    }

    const providedSecret = authHeader ? authHeader.replace(/^Bearer\s+/i, '') : querySecret;
    if (providedSecret !== cronSecret) {
      res.status(401).json({ error: 'Unauthorized: Invalid cron verification secret key.' });
      return;
    }

    const queryDate = req.query.date as string;
    const todayStr = queryDate || new Date().toISOString().split('T')[0];

    try {
      await generateRecurringTasksForDate(todayStr);
      res.json({ 
        success: true, 
        date: todayStr, 
        message: `Idempotent recurring task synchronization executed successfully for ${todayStr}.` 
      });
    } catch (e: any) {
      res.status(500).json({ error: 'Cron execution failure', details: e.message });
    }
  });

  // Serves HTML/JSX client components smoothly in non-production/production modes
  if (process.env.NODE_ENV !== 'production') {
    const vite = await createViteServer({
      server: { middlewareMode: true },
      appType: 'spa',
    });
    app.use(vite.middlewares);
  } else {
    const distPath = path.join(process.cwd(), 'dist');
    app.use(express.static(distPath));
    app.get('*', (req, res) => {
      res.sendFile(path.join(distPath, 'index.html'));
    });
  }

  app.listen(PORT, '0.0.0.0', () => {
    console.log(`Pristine server is listing and proxying on http://localhost:${PORT}`);
  });
}

startServer();
