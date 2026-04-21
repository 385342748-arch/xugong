import React, { useState, useEffect } from 'react';
import { motion, AnimatePresence } from 'framer-motion';
import { Clock, MapPin, User, DollarSign, Calendar, Trash2, Edit2, X, Filter, ChevronDown, ChevronUp } from 'lucide-react';
import { supabase } from '../supabase/client';
import { Project, WorkRecord } from '../types';
import { format } from 'date-fns';
import { zhCN } from 'date-fns/locale';

export default function Records() {
  const [records, setRecords] = useState<WorkRecord[]>([]);
  const [projects, setProjects] = useState<Project[]>([]);
  const [selectedProject, setSelectedProject] = useState<string>('');
  const [selectedDate, setSelectedDate] = useState<string>('');
  const [editingRecord, setEditingRecord] = useState<WorkRecord | null>(null);
  const [showFilters, setShowFilters] = useState(false);
  const [editForm, setEditForm] = useState({
    start_time: '',
    end_time: '',
    hourly_rate: 0,
    daily_rate: 0,
  });

  useEffect(() => {
    fetchProjects();
    fetchRecords();
  }, [selectedProject, selectedDate]);

  async function fetchProjects() {
    const { data } = await supabase.from('projects').select('*').order('created_at', { ascending: false });
    if (data) setProjects(data);
  }

  async function fetchRecords() {
    const { data: { user } } = await supabase.auth.getUser();
    const { data: roleData } = await supabase.from('user_roles').select('role').eq('user_id', user?.id).single();
    const isAdmin = roleData?.role === 'admin';

    let query = supabase.from('work_records').select('*').order('start_time', { ascending: false });
    if (user && !isAdmin) {
      query = query.eq('user_id', user.id);
    }
    if (selectedProject) query = query.eq('project_id', selectedProject);
    if (selectedDate) {
      const startOfDay = new Date(selectedDate);
      const endOfDay = new Date(selectedDate);
      endOfDay.setDate(endOfDay.getDate() + 1);
      query = query.gte('start_time', startOfDay.toISOString()).lt('start_time', endOfDay.toISOString());
    }
    const { data } = await query;
    if (data) setRecords(data);
  }

  async function deleteRecord(id: string) {
    if (!confirm('确定要删除这条记录吗？')) return;
    await supabase.from('work_records').delete().eq('id', id);
    fetchRecords();
  }

  function startEdit(record: WorkRecord) {
    setEditingRecord(record);
    setEditForm({
      start_time: record.start_time.slice(0, 16),
      end_time: record.end_time ? record.end_time.slice(0, 16) : '',
      hourly_rate: record.hourly_rate || 0,
      daily_rate: record.daily_rate || 0,
    });
  }

  async function saveEdit() {
    if (!editingRecord) return;
    const start = new Date(editForm.start_time);
    const end = editForm.end_time ? new Date(editForm.end_time) : null;
    const hours = end ? (end.getTime() - start.getTime()) / (1000 * 60 * 60) : 0;
    const amount = editForm.daily_rate > 0 ? editForm.daily_rate : hours * editForm.hourly_rate;
    await supabase.from('work_records').update({
      start_time: editForm.start_time,
      end_time: editForm.end_time || null,
      hourly_rate: editForm.hourly_rate,
      daily_rate: editForm.daily_rate,
      total_hours: Math.round(hours * 100) / 100,
      total_amount: Math.round(amount * 100) / 100,
      status: end ? 'completed' : 'working',
    }).eq('id', editingRecord.id);
    setEditingRecord(null);
    fetchRecords();
  }

  const projectMap = new Map(projects.map(p => [p.id, p]));

  return (
    <div className="p-4 md:p-8 bg-slate-50 min-h-screen">
      <div className="mb-4 md:mb-6">
        <h1 className="text-xl md:text-2xl font-bold text-slate-800">工时记录</h1>
        <p className="text-slate-500 mt-1 text-sm">让工作变得更细致</p>
      </div>

      <div className="bg-white rounded-xl shadow-sm border border-slate-200 mb-4 md:mb-6 overflow-hidden">
        <button
          onClick={() => setShowFilters(!showFilters)}
          className="w-full flex items-center justify-between p-4 md:hidden"
        >
          <div className="flex items-center gap-2 text-slate-600">
            <Filter className="w-4 h-4" />
            <span className="text-sm font-medium">筛选条件</span>
            {(selectedProject || selectedDate) && (
              <span className="px-2 py-0.5 bg-blue-100 text-blue-600 text-xs rounded-full">已选</span>
            )}
          </div>
          {showFilters ? <ChevronUp className="w-5 h-5 text-slate-400" /> : <ChevronDown className="w-5 h-5 text-slate-400" />}
        </button>

        <AnimatePresence>
          {(showFilters || window.innerWidth >= 768) && (
            <motion.div
              initial={{ height: 0, opacity: 0 }}
              animate={{ height: 'auto', opacity: 1 }}
              exit={{ height: 0, opacity: 0 }}
              className="p-4 border-t border-slate-100 md:border-t-0"
            >
              <div className="flex flex-col md:flex-row gap-3">
                <select
                  value={selectedProject}
                  onChange={(e) => setSelectedProject(e.target.value)}
                  className="w-full md:w-auto px-4 py-2.5 bg-slate-50 border border-slate-200 rounded-lg text-sm focus:ring-2 focus:ring-blue-500 focus:border-transparent"
                >
                  <option value="">所有项目</option>
                  {projects.map(p => <option key={p.id} value={p.id}>{p.name}</option>)}
                </select>
                <input
                  type="date"
                  value={selectedDate}
                  onChange={(e) => setSelectedDate(e.target.value)}
                  className="w-full md:w-auto px-4 py-2.5 bg-slate-50 border border-slate-200 rounded-lg text-sm focus:ring-2 focus:ring-blue-500 focus:border-transparent"
                />
                {(selectedProject || selectedDate) && (
                  <button
                    onClick={() => { setSelectedProject(''); setSelectedDate(''); }}
                    className="px-4 py-2.5 text-sm text-slate-500 hover:text-slate-700 hover:bg-slate-100 rounded-lg transition-colors"
                  >
                    清除
                  </button>
                )}
              </div>
            </motion.div>
          )}
        </AnimatePresence>
      </div>

      <div className="md:bg-white md:rounded-xl md:shadow-sm md:border md:border-slate-200 md:overflow-hidden">
        <div className="hidden md:block">
          <table className="w-full">
            <thead className="bg-slate-50">
              <tr>
                <th className="px-6 py-4 text-left text-sm font-medium text-slate-600">工人</th>
                <th className="px-6 py-4 text-left text-sm font-medium text-slate-600">项目</th>
                <th className="px-6 py-4 text-left text-sm font-medium text-slate-600">时间</th>
                <th className="px-6 py-4 text-left text-sm font-medium text-slate-600">工时</th>
                <th className="px-6 py-4 text-left text-sm font-medium text-slate-600">金额</th>
                <th className="px-6 py-4 text-left text-sm font-medium text-slate-600">状态</th>
                <th className="px-6 py-4 text-left text-sm font-medium text-slate-600">操作</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-slate-100">
              {records.map((record) => (
                <tr key={record.id} className="hover:bg-slate-50 transition-colors">
                  <td className="px-6 py-4">
                    <div className="flex items-center gap-2">
                      <div className="w-8 h-8 bg-blue-100 rounded-full flex items-center justify-center">
                        <User className="w-4 h-4 text-blue-600" />
                      </div>
                      <span className="font-medium text-slate-800">{record.worker_name}</span>
                    </div>
                  </td>
                  <td className="px-6 py-4 text-slate-600">{projectMap.get(record.project_id || '')?.name || '-'}</td>
                  <td className="px-6 py-4">
                    <div className="text-sm text-slate-600">
                      {format(new Date(record.start_time), 'MM-dd HH:mm', { locale: zhCN })}
                      {record.end_time && ` ~ ${format(new Date(record.end_time), 'HH:mm', { locale: zhCN })}`}
                    </div>
                  </td>
                  <td className="px-6 py-4">
                    <span className="font-medium text-slate-800">{record.total_hours || 0}h</span>
                  </td>
                  <td className="px-6 py-4">
                    <span className="font-medium text-green-600">¥{record.total_amount || 0}</span>
                  </td>
                  <td className="px-6 py-4">
                    <span className={`px-3 py-1 rounded-full text-xs font-medium ${
                      record.status === 'completed' 
                        ? 'bg-green-100 text-green-700' 
                        : 'bg-amber-100 text-amber-700'
                    }`}>
                      {record.status === 'completed' ? '已完成' : '进行中'}
                    </span>
                  </td>
                  <td className="px-6 py-4">
                    <div className="flex gap-2">
                      <button onClick={() => startEdit(record)} className="p-2 text-blue-600 hover:bg-blue-50 rounded-lg transition-colors">
                        <Edit2 className="w-4 h-4" />
                      </button>
                      <button onClick={() => deleteRecord(record.id)} className="p-2 text-red-600 hover:bg-red-50 rounded-lg transition-colors">
                        <Trash2 className="w-4 h-4" />
                      </button>
                    </div>
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>

        <div className="md:hidden space-y-3">
          {records.map((record) => (
            <motion.div
              key={record.id}
              initial={{ opacity: 0, y: 10 }}
              animate={{ opacity: 1, y: 0 }}
              className="bg-white rounded-xl p-4 shadow-sm border border-slate-200"
            >
              <div className="flex items-start justify-between mb-3">
                <div className="flex items-center gap-2">
                  <div className="w-10 h-10 bg-blue-100 rounded-full flex items-center justify-center">
                    <User className="w-5 h-5 text-blue-600" />
                  </div>
                  <div>
                    <div className="font-medium text-slate-800">{record.worker_name}</div>
                    <div className="text-xs text-slate-500">{projectMap.get(record.project_id || '')?.name || '-'}</div>
                  </div>
                </div>
                <span className={`px-2 py-1 rounded-full text-xs font-medium ${
                  record.status === 'completed' 
                    ? 'bg-green-100 text-green-700' 
                    : 'bg-amber-100 text-amber-700'
                }`}>
                  {record.status === 'completed' ? '已完成' : '进行中'}
                </span>
              </div>
              <div className="grid grid-cols-2 gap-3 text-sm mb-3">
                <div className="bg-slate-50 rounded-lg p-2">
                  <div className="text-slate-500 text-xs mb-1">时间</div>
                  <div className="text-slate-700">
                    {format(new Date(record.start_time), 'MM-dd HH:mm', { locale: zhCN })}
                  </div>
                </div>
                <div className="bg-slate-50 rounded-lg p-2">
                  <div className="text-slate-500 text-xs mb-1">工时</div>
                  <div className="text-slate-700 font-medium">{record.total_hours || 0}小时</div>
                </div>
              </div>
              <div className="flex items-center justify-between pt-3 border-t border-slate-100">
                <div className="text-green-600 font-semibold">¥{record.total_amount || 0}</div>
                <div className="flex gap-2">
                  <button onClick={() => startEdit(record)} className="p-2 text-blue-600 hover:bg-blue-50 rounded-lg">
                    <Edit2 className="w-4 h-4" />
                  </button>
                  <button onClick={() => deleteRecord(record.id)} className="p-2 text-red-600 hover:bg-red-50 rounded-lg">
                    <Trash2 className="w-4 h-4" />
                  </button>
                </div>
              </div>
            </motion.div>
          ))}
        </div>

        {records.length === 0 && (
          <div className="text-center py-12 text-slate-400">
            <Clock className="w-12 h-12 mx-auto mb-3 opacity-50" />
            <p>暂无记录</p>
          </div>
        )}
      </div>

      {editingRecord && (
        <div className="fixed inset-0 bg-black/50 flex items-center justify-center z-50 p-4">
          <motion.div initial={{ opacity: 0, scale: 0.95 }} animate={{ opacity: 1, scale: 1 }} className="bg-white rounded-xl p-6 w-full max-w-md">
            <div className="flex justify-between items-center mb-4">
              <h3 className="text-lg font-bold text-slate-800">编辑记录</h3>
              <button onClick={() => setEditingRecord(null)} className="p-2 hover:bg-slate-100 rounded-lg">
                <X className="w-5 h-5" />
              </button>
            </div>
            <div className="space-y-4">
              <div>
                <label className="block text-sm font-medium text-slate-700 mb-1">上班时间</label>
                <input type="datetime-local" value={editForm.start_time} onChange={(e) => setEditForm({ ...editForm, start_time: e.target.value })} className="w-full px-4 py-2 border border-slate-200 rounded-lg focus:ring-2 focus:ring-blue-500" />
              </div>
              <div>
                <label className="block text-sm font-medium text-slate-700 mb-1">下班时间</label>
                <input type="datetime-local" value={editForm.end_time} onChange={(e) => setEditForm({ ...editForm, end_time: e.target.value })} className="w-full px-4 py-2 border border-slate-200 rounded-lg focus:ring-2 focus:ring-blue-500" />
              </div>
              <div className="grid grid-cols-2 gap-4">
                <div>
                  <label className="block text-sm font-medium text-slate-700 mb-1">时薪 (¥)</label>
                  <input type="number" value={editForm.hourly_rate} onChange={(e) => setEditForm({ ...editForm, hourly_rate: Number(e.target.value) })} className="w-full px-4 py-2 border border-slate-200 rounded-lg focus:ring-2 focus:ring-blue-500" />
                </div>
                <div>
                  <label className="block text-sm font-medium text-slate-700 mb-1">日薪 (¥)</label>
                  <input type="number" value={editForm.daily_rate} onChange={(e) => setEditForm({ ...editForm, daily_rate: Number(e.target.value) })} className="w-full px-4 py-2 border border-slate-200 rounded-lg focus:ring-2 focus:ring-blue-500" />
                </div>
              </div>
            </div>
            <div className="flex gap-3 mt-6">
              <button onClick={() => setEditingRecord(null)} className="flex-1 px-4 py-2 border border-slate-200 rounded-lg hover:bg-slate-50">取消</button>
              <button onClick={saveEdit} className="flex-1 px-4 py-2 bg-blue-500 text-white rounded-lg hover:bg-blue-600">保存</button>
            </div>
          </motion.div>
        </div>
      )}
    </div>
  );
}
