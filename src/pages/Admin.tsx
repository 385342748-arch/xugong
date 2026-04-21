import React, { useState, useEffect } from 'react';
import { motion } from 'framer-motion';
import { Users, Briefcase, Clock, DollarSign, Shield, UserCheck } from 'lucide-react';
import { supabase } from '../supabase/client';

export default function Admin() {
  const [users, setUsers] = useState<any[]>([]);
  const [projects, setProjects] = useState<any[]>([]);
  const [records, setRecords] = useState<any[]>([]);
  const [activeTab, setActiveTab] = useState('users');
  const [loading, setLoading] = useState(true);

  useEffect(() => {
    fetchData();
  }, []);

  const fetchData = async () => {
    const [{ data: usersData }, { data: projectsData }, { data: recordsData }] = await Promise.all([
      supabase.from('profiles').select('*, user_roles(role)'),
      supabase.from('projects').select('*, profiles(username)'),
      supabase.from('work_records').select('*, profiles(username), projects(name)')
    ]);
    setUsers(usersData || []);
    setProjects(projectsData || []);
    setRecords(recordsData || []);
    setLoading(false);
  };

  const totalAmount = records.reduce((sum, r) => sum + (r.total_amount || 0), 0);
  const totalHours = records.reduce((sum, r) => sum + (r.total_hours || 0), 0);

  if (loading) return <div className="p-8 text-center">加载中...</div>;

  return (
    <div className="p-4 md:p-8 bg-slate-50 min-h-screen">
      <div className="mb-6">
        <h1 className="text-2xl font-bold text-slate-800">管理后台</h1>
        <p className="text-slate-500 mt-1">系统数据总览</p>
      </div>

      <div className="grid grid-cols-2 md:grid-cols-4 gap-4 mb-6">
        {[
          { icon: Users, label: '用户总数', value: users.length, color: 'from-blue-500 to-blue-600' },
          { icon: Briefcase, label: '项目总数', value: projects.length, color: 'from-violet-500 to-violet-600' },
          { icon: Clock, label: '记录总数', value: records.length, color: 'from-amber-500 to-amber-600' },
          { icon: DollarSign, label: '总工资', value: `¥${totalAmount.toFixed(0)}`, color: 'from-emerald-500 to-emerald-600' }
        ].map((stat) => (
          <motion.div key={stat.label} className={`bg-gradient-to-br ${stat.color} rounded-xl p-4 text-white shadow-lg`}>
            <div className="flex items-center gap-2 mb-2">
              <stat.icon className="w-5 h-5" />
              <span className="text-sm opacity-80">{stat.label}</span>
            </div>
            <p className="text-2xl font-bold">{stat.value}</p>
          </motion.div>
        ))}
      </div>

      <div className="bg-white rounded-xl shadow-sm border border-slate-200">
        <div className="flex border-b border-slate-200">
          {[
            { id: 'users', label: '用户管理', icon: Users },
            { id: 'projects', label: '项目总览', icon: Briefcase },
            { id: 'records', label: '工时记录', icon: Clock }
          ].map((tab) => (
            <button
              key={tab.id}
              onClick={() => setActiveTab(tab.id)}
              className={`flex-1 flex items-center justify-center gap-2 py-3 text-sm font-medium ${
                activeTab === tab.id
                  ? 'text-violet-600 border-b-2 border-violet-600'
                  : 'text-slate-500 hover:text-slate-700'
              }`}
            >
              <tab.icon className="w-4 h-4" />
              {tab.label}
            </button>
          ))}
        </div>

        <div className="p-4">
          {activeTab === 'users' && (
            <div className="space-y-3">
              {users.map((user) => (
                <div key={user.id} className="flex items-center justify-between p-3 bg-slate-50 rounded-lg">
                  <div className="flex items-center gap-3">
                    <div className="w-10 h-10 bg-violet-100 rounded-full flex items-center justify-center">
                      <UserCheck className="w-5 h-5 text-violet-600" />
                    </div>
                    <div>
                      <p className="font-medium text-slate-800">{user.username}</p>
                      <p className="text-xs text-slate-500">{user.full_name || '-'}</p>
                    </div>
                  </div>
                  <span className={`px-2 py-1 rounded-full text-xs font-medium ${
                    user.user_roles?.[0]?.role === 'admin' ? 'bg-red-100 text-red-600' : 'bg-blue-100 text-blue-600'
                  }`}>
                    {user.user_roles?.[0]?.role || 'worker'}
                  </span>
                </div>
              ))}
            </div>
          )}

          {activeTab === 'projects' && (
            <div className="space-y-3">
              {projects.map((project) => (
                <div key={project.id} className="p-3 bg-slate-50 rounded-lg">
                  <div className="flex items-center justify-between mb-1">
                    <p className="font-medium text-slate-800">{project.name}</p>
                    <span className="text-xs text-slate-500">{project.profiles?.username}</span>
                  </div>
                  <p className="text-xs text-slate-500">{project.location || '无地点'}</p>
                </div>
              ))}
            </div>
          )}

          {activeTab === 'records' && (
            <div className="space-y-3">
              {records.slice(0, 20).map((record) => (
                <div key={record.id} className="p-3 bg-slate-50 rounded-lg">
                  <div className="flex items-center justify-between">
                    <div>
                      <p className="font-medium text-slate-800 text-sm">{record.worker_name}</p>
                      <p className="text-xs text-slate-500">{record.projects?.name}</p>
                    </div>
                    <div className="text-right">
                      <p className="text-emerald-600 font-medium">¥{record.total_amount || 0}</p>
                      <p className="text-xs text-slate-500">{record.total_hours || 0}h</p>
                    </div>
                  </div>
                </div>
              ))}
            </div>
          )}
        </div>
      </div>
    </div>
  );
}
