/**
 * @license
 * SPDX-License-Identifier: Apache-2.0
 */

import React, { useState } from 'react';
import { User, TaskType, TaskPriority } from '../types';
import { apiService } from '../services/api';
import { 
  Clipboard, RotateCcw, AlertCircle, FileText, CheckCircle2, 
  UserPlus, Calendar, ArrowRight, Table, Sparkles, X, Check, HelpCircle
} from 'lucide-react';

interface ZaloImportViewProps {
  users: User[];
  currentUser: User;
  isDark: boolean;
  refreshData: () => Promise<void>;
  onNavigate: (tab: string) => void;
}

export default function ZaloImportView({ 
  users, currentUser, isDark, refreshData, onNavigate 
}: ZaloImportViewProps) {

  const [rawText, setRawText] = useState('');
  const [loading, setLoading] = useState(false);
  const [parsedResult, setParsedResult] = useState<{
    success: boolean;
    assigneeId: string;
    assigneeName: string;
    date: string;
    tasks: Array<{ title: string; task_type: TaskType; related_url: string | null; priority: TaskPriority }>;
  } | null>(null);

  const [parseError, setParseError] = useState<string | null>(null);
  const [successCount, setSuccessCount] = useState<number | null>(null);

  // Pre-seed sample copy from request
  const handleLoadSample = () => {
    setRawText(`To do list Khan ngày 9/6/2026
Công việc mới:
1. Chỉnh web https://a96agency.com/
2. Chỉnh web https://tuvanketoanthue.com/

---
Công việc cố định:
1. Theo dõi GG ADS Sao Xanh
2. Lập báo cáo theo dõi GG ADS
3. Viết bài SEO Web https://quatanglinhphat.com/`);
  };

  // Trigger analysis call
  const handleAnalyze = async () => {
    if (!rawText.trim()) {
      setParseError('Vui lòng dán nội dung báo cáo Zalo vào ô nhập liệu.');
      return;
    }
    setLoading(true);
    setParseError(null);
    setSuccessCount(null);

    try {
      const response = await apiService.parseZaloText(rawText, currentUser.id);
      if (response.success) {
        setParsedResult({
          ...response,
          // Coerce tasks to match proper casted types
          tasks: response.tasks.map(t => ({
            title: t.title,
            task_type: t.task_type as TaskType,
            related_url: t.related_url,
            priority: t.priority as TaskPriority
          }))
        });
      } else {
        setParseError('Có lỗi xảy ra khi phân tích cú pháp chuỗi Zalo.');
      }
    } catch (err) {
      setParseError('Lỗi kết nối máy chủ phân tích báo cáo.');
    } finally {
      setLoading(false);
    }
  };

  // Change single parsed task parameter locally
  const handleLocalTaskChange = (index: number, field: string, value: any) => {
    if (!parsedResult) return;
    const copiedTasks = [...parsedResult.tasks];
    copiedTasks[index] = {
      ...copiedTasks[index],
      [field]: value
    };
    setParsedResult({
      ...parsedResult,
      tasks: copiedTasks
    });
  };

  // Delete candidate task before commits
  const handleRemoveCandidate = (index: number) => {
    if (!parsedResult) return;
    const copiedTasks = parsedResult.tasks.filter((_, i) => i !== index);
    setParsedResult({
      ...parsedResult,
      tasks: copiedTasks
    });
  };

  // Save the staging tasks to the database
  const handleCommitTasks = async () => {
    if (!parsedResult || parsedResult.tasks.length === 0) return;
    setLoading(true);

    try {
      const result = await apiService.commitZaloTasks({
        tasks: parsedResult.tasks,
        assigneeId: parsedResult.assigneeId,
        date: parsedResult.date,
        operatorId: currentUser.id,
        operatorName: currentUser.fullName
      });

      if (result.success) {
        setSuccessCount(result.count);
        setParsedResult(null);
        setRawText('');
        await refreshData();
        // Redirect to task list after commit
        setTimeout(() => {
          onNavigate('today-tasks');
        }, 1500);
      } else {
        setParseError('Không thể đồng bộ các công việc đã chọn vào cơ sở dữ liệu.');
      }
    } catch (err) {
      setParseError('Gặp sự cố kết nối khi khởi tạo việc.');
    } finally {
      setLoading(false);
    }
  };

  return (
    <div className="space-y-6">

      {/* Header View */}
      <div className="flex items-center justify-between">
        <div>
          <h1 className="text-xl font-bold tracking-tight">💬 Nhập nhanh báo cáo từ Zalo</h1>
          <p className="text-xs text-slate-500 mt-1 dark:text-slate-400">
            Dán nguyên văn tin nhắn Todo list trên Zalo để hệ thống tự động bốc tách, nhận diện link và gán việc tự động
          </p>
        </div>
      </div>

      {/* Split pane input and confirmation preview */}
      <div className="grid grid-cols-1 lg:grid-cols-2 gap-6">
        
        {/* TEXT INTAKE AREA */}
        <div className={`p-6 rounded-2xl border flex flex-col justify-between ${isDark ? 'bg-slate-800 border-slate-700' : 'bg-white border-slate-200'}`}>
          <div>
            <div className="flex items-center justify-between mb-3">
              <span className="font-bold text-xs uppercase tracking-wide text-slate-450 dark:text-slate-400">Dán tin nhắn Zalo vào đây</span>
              <button
                id="zalo-load-sample-btn"
                type="button"
                onClick={handleLoadSample}
                className="text-[11px] font-semibold text-blue-500 hover:text-blue-600 flex items-center gap-1 active:scale-95 transition-all text-xs"
              >
                <Sparkles className="h-3 w-3" />
                Dùng tin nhắn mẫu ngày 9/6
              </button>
            </div>

            <textarea
              id="zalo-raw-textarea"
              rows={12}
              value={rawText}
              onChange={(e) => setRawText(e.target.value)}
              placeholder={`Ví dụ tin nhắn Zalo hợp lệ:\n\nTo do list Khan ngày 9/6/2026\nCông việc mới:\n1. Chỉnh web https://a96agency.com/\n2. Chỉnh web https://tuvanketoanthue.com/\n\n---\nCông việc cố định:\n1. Theo dõi GG ADS Sao Xanh\n2. Lập báo cáo theo dõi GG ADS\n3. Viết bài SEO Web https://quatanglinhphat.com/`}
              className={`w-full p-4 rounded-xl border text-xs leading-relaxed outline-none font-mono focus:border-blue-500 transition-all ${
                isDark ? 'bg-slate-900 border-slate-700 focus:ring-1 focus:ring-blue-500 text-slate-200' : 'bg-slate-50 border-slate-150 focus:ring-1 focus:ring-blue-500 text-slate-950'
              }`}
            />
          </div>

          <div className="mt-4 pt-4 border-t border-slate-100 dark:border-slate-700 flex justify-end gap-2 text-xs">
            {parseError && (
              <span className="text-rose-500 font-semibold self-center flex-1 mr-4 flex items-center gap-1">
                <AlertCircle className="h-4 w-4 shrink-0" />
                {parseError}
              </span>
            )}
            {successCount !== null && (
              <span className="text-emerald-500 font-bold self-center flex-1 mr-4 flex items-center gap-1">
                <CheckCircle2 className="h-5 w-5 shrink-0" />
                Đồng bộ thành công {successCount} nhiệm vụ! Chuyển trang...
              </span>
            )}

            <button
              id="zalo-analyze-btn"
              onClick={handleAnalyze}
              disabled={loading || !rawText.trim()}
              className={`px-5 py-2.5 bg-blue-600 hover:bg-blue-700 text-white rounded-xl font-bold shadow-md shadow-blue-500/15 flex items-center gap-1.5 transition-all ${
                loading ? 'opacity-55 cursor-not-allowed' : 'active:scale-95'
              }`}
            >
              {loading ? 'Đang giải mã...' : 'Phân tích báo cáo Zalo'}
              <ArrowRight className="h-4 w-4" />
            </button>
          </div>
        </div>

        {/* PARSED STAGING CONFIRMATION BOARD */}
        <div className="space-y-4">
          
          {!parsedResult ? (
            <div className={`p-8 text-center rounded-2xl border h-full flex flex-col items-center justify-center ${isDark ? 'bg-slate-800/45 border-slate-700' : 'bg-slate-50/50 border-slate-155'}`}>
              <Clipboard className="h-12 w-12 text-slate-400 mb-2.5" />
              <span className="font-bold text-sm text-slate-550 block">Chưa có kết quả bốc tách báo cáo</span>
              <p className="text-xs text-slate-400 mt-1 max-w-[280px] leading-relaxed mx-auto">
                Bấm nút phân tích sau khi viết hoặc dán Todo list từ Zalo để mở bảng duyệt công việc bán tự động.
              </p>
            </div>
          ) : (
            <div className={`p-6 rounded-2xl border shadow-md flex flex-col justify-between ${isDark ? 'bg-slate-800 border-slate-700' : 'bg-white border-slate-200'}`}>
              
              <div>
                
                {/* Meta details */}
                <div className="flex items-center justify-between pb-3 mb-4 border-b border-light border-slate-200 dark:border-slate-700">
                  <span className="font-bold text-xs flex items-center gap-2">
                    <Table className="h-4 w-4 text-blue-500" />
                    Bảng phê duyệt nạp công việc
                  </span>
                  <span className="text-[10px] bg-blue-105 text-blue-800 font-semibold px-2 py-0.5 rounded uppercase font-mono">
                    Tìm thấy: {parsedResult.tasks.length} task
                  </span>
                </div>

                {!parsedResult.userMatched && (
                  <div className="p-3.5 mb-4 text-xs rounded-xl border border-rose-200 bg-rose-50/70 text-rose-700 dark:bg-rose-950/20 dark:border-rose-900/30 dark:text-rose-400 leading-relaxed flex items-start gap-2 animate-fade-in shadow-xs">
                    <AlertCircle className="h-4.5 w-4.5 shrink-0 mt-0.5 text-rose-500" />
                    <div>
                      <strong className="font-bold">⚠️ Không khớp tên thành viên:</strong> Không tìm thấy nhân sự nào tên <span className="underline font-bold">"{parsedResult.assigneeName}"</span> trong danh bạ. Hệ thống đã chọn tài khoản mặc định, vui lòng rà soát và chọn đúng người giao việc trong ô bên dưới.
                    </div>
                  </div>
                )}

                {/* Date & Assignee selectors review */}
                <div className="grid grid-cols-2 gap-4 text-xs mb-5">
                  <div>
                    <label className="block text-[10px] font-bold uppercase tracking-wider text-slate-400 mb-1">Nhân sự thực hiện</label>
                    <select
                      id="zalo-parsed-assignee-select"
                      value={parsedResult.assigneeId}
                      onChange={(e) => setParsedResult({ ...parsedResult, assigneeId: e.target.value })}
                      className={`w-full px-2.5 py-1.5 rounded-lg border outline-none ${
                        isDark ? 'bg-slate-900 border-slate-700' : 'bg-slate-50 border-slate-150'
                      }`}
                    >
                      {users.map(u => (
                        <option key={u.id} value={u.id}>{u.fullName} ({u.role})</option>
                      ))}
                    </select>
                  </div>
                  <div>
                    <label className="block text-[10px] font-bold uppercase tracking-wider text-slate-400 mb-1">Ngày lập đầu việc</label>
                    <input
                      id="zalo-parsed-date-input"
                      type="date"
                      value={parsedResult.date}
                      onChange={(e) => setParsedResult({ ...parsedResult, date: e.target.value })}
                      className={`w-full px-2.5 py-1.5 rounded-lg border outline-none focus:border-blue-500 ${
                        isDark ? 'bg-slate-900 border-slate-700' : 'bg-slate-50 border-slate-150'
                      }`}
                    />
                  </div>
                </div>

                {/* Tasks loop staging */}
                <span className="block text-[10px] font-bold uppercase tracking-wider text-slate-400 mb-2.5">Danh sách các task đã bốc tách:</span>
                
                <div className="space-y-3 pr-1 overflow-y-auto max-h-[350px]">
                  {parsedResult.tasks.map((cand, i) => (
                    <div 
                      key={i} 
                      className={`p-3.5 rounded-xl border relative group transition-all ${
                        isDark ? 'bg-slate-900/50 border-slate-800' : 'bg-slate-50/60 border-slate-150'
                      }`}
                    >
                      
                      {/* Delete item button */}
                      <button
                        id={`zalo-cand-remove-${i}`}
                        onClick={() => handleRemoveCandidate(i)}
                        className="absolute right-2 top-2 p-1 rounded hover:bg-rose-100 text-slate-400 hover:text-rose-500 transition-colors"
                        title="Loại bỏ task này khỏi danh sách tải"
                      >
                        <X className="h-4 w-4" />
                      </button>

                      {/* Title input */}
                      <div className="space-y-1.5 text-xs pr-6">
                        <textarea
                          id={`zalo-cand-title-${i}`}
                          rows={1}
                          value={cand.title}
                          onChange={(e) => handleLocalTaskChange(i, 'title', e.target.value)}
                          className="w-full bg-transparent font-bold outline-none leading-snug border-b border-transparent focus:border-blue-500 focus:bg-slate-100 dark:focus:bg-slate-850 p-0.5 rounded"
                        />
                        
                        {/* Render URL if matching */}
                        {cand.related_url && (
                          <div className="flex items-center gap-1.5 text-[10px] text-blue-500 font-semibold font-mono">
                            <ArrowRight className="h-3 w-3" />
                            <span>Tự động khớp liên kết:</span>
                            <span className="truncate max-w-[170px] underline">{cand.related_url}</span>
                          </div>
                        )}
                      </div>

                      {/* Select type and priority for candidate rows */}
                      <div className="grid grid-cols-2 gap-2 mt-3 text-[10px]">
                        <div>
                          <label className="block text-slate-400 font-semibold uppercase tracking-wider mb-0.5">Loại task:</label>
                          <select
                            id={`zalo-cand-type-${i}`}
                            value={cand.task_type}
                            onChange={(e) => handleLocalTaskChange(i, 'task_type', e.target.value)}
                            className={`w-full px-1.5 py-1 rounded border ${isDark ? 'bg-slate-800 border-slate-700' : 'bg-white border-slate-200'}`}
                          >
                            <option value="new">Công việc mới</option>
                            <option value="recurring">Công việc cố định</option>
                            <option value="incident">Công việc phát sinh</option>
                            <option value="project">Công việc dự án</option>
                          </select>
                        </div>
                        <div>
                          <label className="block text-slate-400 font-semibold uppercase tracking-wider mb-0.5">Ưu tiên:</label>
                          <select
                            id={`zalo-cand-priority-${i}`}
                            value={cand.priority}
                            onChange={(e) => handleLocalTaskChange(i, 'priority', e.target.value)}
                            className={`w-full px-1.5 py-1 rounded border ${isDark ? 'bg-slate-800 border-slate-700' : 'bg-white border-slate-200'}`}
                          >
                            <option value="high">Cao</option>
                            <option value="medium">Trung bình</option>
                            <option value="low">Thấp</option>
                          </select>
                        </div>
                      </div>

                    </div>
                  ))}
                </div>

              </div>

              {/* Action Commit buttons */}
              <div className="mt-6 pt-4 border-t border-slate-100 dark:border-slate-700 flex justify-end gap-2 text-xs">
                <button
                  id="zalo-discard-btn"
                  onClick={() => setParsedResult(null)}
                  className={`px-4 py-2 border rounded-xl font-medium ${
                    isDark ? 'border-slate-700 hover:bg-slate-750' : 'border-slate-200 hover:bg-slate-50'
                  }`}
                >
                  Hủy kết quả dán
                </button>
                <button
                  id="zalo-commit-btn"
                  onClick={handleCommitTasks}
                  disabled={loading || parsedResult.tasks.length === 0}
                  className="px-5 py-2 bg-emerald-650 hover:bg-emerald-700 text-white rounded-xl font-bold shadow-md shadow-emerald-600/10 flex items-center gap-1.5 transition-all active:scale-95"
                >
                  <Check className="h-4 w-4" />
                  Xác nhận & Đồng bộ Việc
                </button>
              </div>

            </div>
          )}

        </div>

      </div>

    </div>
  );
}
