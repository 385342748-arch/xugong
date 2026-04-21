import React, { useState, useEffect } from 'react';
import { motion } from 'framer-motion';
import {
  BarChart,
  Bar,
  XAxis,
  YAxis,
  CartesianGrid,
  Tooltip,
  ResponsiveContainer,
  PieChart,
  Pie,
  Cell,
} from 'recharts';
import {
  DollarSign,
  Clock,
  Briefcase,
  TrendingUp,
  Users,
} from 'lucide-react';
import { supabase } from '../supabase/client';
import type { WorkRecord, Project } from '../types';

const COLORS = ['#6366f1', '#8b5cf6', '#a855f7', '#d946ef', '#ec4899', '#f43f5e'];

export default function Statistics() {
  const [records, setRecords] = useState<WorkRecord[]>([]);
  const [projects, setProjects] = useState<Project[]>([]);
  const [loading, setLoading] = useState(true);
  const [isAdmin, setIsAdmin] = useState(false);
  const [userCount, setUserCount] = useState(0);

  useEffect(() => {
    checkRoleAndFetchData();
  }, []);

  const checkRoleAndFetchData = async () => {
    const { data: { user } } = await supabase.auth.getUser();
    if (!user) {
      setLoading(false);
      return;
    }

    const { data: roleData } = await supabase
      .from('user_roles')
      .select('role')
      .eq('user_id', user.id)
      .maybeSingle();

    const admin = roleData?.role === 'admin';
    setIsAdmin(admin);

    if (admin) {
      const [{ data: recordsData }, { data: projectsData }, { count }] = await Promise.all([
        supabase.from('work_records').select('*').eq('status', 'completed'),
        supabase.from('projects').select('*'),
        supabase.from('profiles').select('*', { count: 'exact', head: true })
      ]);
      setRecords(recordsData || []);
      setProjects(projectsData || []);
      setUserCount(count || 0);
    } else {
      const [{ data: recordsData }, { data: projectsData }] = await Promise.all([
        supabase.from('work_records').select('*').eq('status', 'completed').eq('user_id', user.id),
        supabase.from('projects').select('*').eq('created_by', user.id)
      ]);
      setRecords(recordsData || []);
      setProjects(projectsData || []);
    }
    setLoading(false);
  };

  const totalAmount = records.reduce((sum, r) => sum + (r.total_amount || 0), 0);
  const totalHours = records.reduce((sum, r) => sum + (r.total_hours || 0), 0);
  const completedCount = records.length;

  const projectStats = projects.map(p => {
    const projectRecords = records.filter(r => r.project_id === p.id);
    return {
      name: p.name,
      amount: projectRecords.reduce((sum, r) => sum + (r.total_amount || 0), 0),
      hours: projectRecords.reduce((sum, r) => sum + (r.total_hours || 0), 0)
    };
  }).filter(p => p.amount > 0);

  const weeklyStats = React.useMemo(() => {
    const weeks: Record<string, { amount: number; hours: number }> = {};
    records.forEach(r => {
      const date = new Date(r.start_time);
      const weekKey = `${date.getFullYear()}-W${Math.ceil((date.getDate() + date.getDay()) / 7)}`;
      if (!weeks[weekKey]) weeks[weekKey] = { amount: 0, hours: 0 };
      weeks[weekKey].amount += r.total_amount || 0;
      weeks[weekKey].hours += r.total_hours || 0;
    });
    return Object.entries(weeks).map(([week, data]) => ({
      week,
      amount: data.amount,
      hours: data.hours
    })).slice(-8);
  }, [records]);

  if (loading) return <div className="p-4 text-center text-slate-500">加载中...</div>;

  const statsCards = isAdmin
    ? [
        { icon: DollarSign, label: '总收入', value: `¥${totalAmount.toFixed(0)}`, gradient: 'from-indigo-500 to-purple-600' },
        { icon: Clock, label: '总工时', value: `${totalHours.toFixed(0)}h`, gradient: 'from-blue-500 to-indigo-600' },
        { icon: Briefcase, label: '完成记录', value: `${completedCount}条`, gradient: 'from-violet-500 to-purple-600' },
        { icon: Users, label: '用户数量', value: `${userCount}人`, gradient: 'from-fuchsia-500 to-pink-600' }
      ]
    : [
        { icon: DollarSign, label: '总收入', value: `¥${totalAmount.toFixed(0)}`, gradient: 'from-indigo-500 to-purple-600' },
        { icon: Clock, label: '总工时', value: `${totalHours.toFixed(0)}h`, gradient: 'from-blue-500 to-indigo-600' },
        { icon: Briefcase, label: '完成记录', value: `${completedCount}条`, gradient: 'from-violet-500 to-purple-600' },
        { icon: TrendingUp, label: '平均时薪', value: totalHours > 0 ? `¥${(totalAmount / totalHours).toFixed(0)}` : '¥0', gradient: 'from-fuchsia-500 to-pink-600' }
      ];

  return (
    <div className="p-4 bg-slate-50 min-h-screen">
      <motion.div initial={{ opacity: 0, y: -20 }} animate={{ opacity: 1, y: 0 }} className="mb-6">
        <h1 className="text-xl font-bold text-slate-800">工资统计</h1>
        <p className="text-slate-500 mt-1 text-sm">
          {isAdmin ? '管理员视图 - 查看所有数据' : '让工作变得更细致'}
        </p>
      </motion.div>

      <div className="grid grid-cols-2 gap-3 mb-6">
        {statsCards.map((stat, index) => (
          <motion.div
            key={stat.label}
            initial={{ opacity: 0, y: 20 }}
            animate={{ opacity: 1, y: 0 }}
            transition={{ delay: index * 0.1 }}
            className={`bg-gradient-to-br ${stat.gradient} rounded-xl p-4 text-white shadow-lg`}
          >
            <div className="flex items-center gap-2 mb-2">
              <div className="w-8 h-8 bg-white/20 rounded-lg flex items-center justify-center backdrop-blur-sm">
                <stat.icon className="w-4 h-4 text-white" />
              </div>
              <span className="text-white/80 text-xs">{stat.label}</span>
            </div>
            <p className="text-xl font-bold">{stat.value}</p>
          </motion.div>
        ))}
      </div>

      <div className="space-y-4">
        <motion.div
          initial={{ opacity: 0, x: -20 }}
          animate={{ opacity: 1, x: 0 }}
          className="bg-white rounded-xl p-4 shadow-sm border border-slate-100"
        >
          <h3 className="text-base font-semibold text-slate-800 mb-4">项目工资分布</h3>
          <ResponsiveContainer width="100%" height={200}>
            <PieChart>
              <Pie
                data={projectStats}
                cx="50%"
                cy="50%"
                innerRadius={45}
                outerRadius={70}
                paddingAngle={3}
                dataKey="amount"
              >
                {projectStats.map((_, index) => (
                  <Cell key={`cell-${index}`} fill={COLORS[index % COLORS.length]} />
                ))}
              </Pie>
              <Tooltip formatter={(value: number) => `¥${value.toFixed(0)}`} />
            </PieChart>
          </ResponsiveContainer>
          <div className="flex flex-wrap gap-2 mt-2">
            {projectStats.map((p, i) => (
              <div key={p.name} className="flex items-center gap-1">
                <div className="w-2 h-2 rounded-full" style={{ backgroundColor: COLORS[i % COLORS.length] }} />
                <span className="text-xs text-slate-600">{p.name}</span>
              </div>
            ))}
          </div>
        </motion.div>

        <motion.div
          initial={{ opacity: 0, x: 20 }}
          animate={{ opacity: 1, x: 0 }}
          className="bg-white rounded-xl p-4 shadow-sm border border-slate-100"
        >
          <h3 className="text-base font-semibold text-slate-800 mb-4">周工资趋势</h3>
          <ResponsiveContainer width="100%" height={180}>
            <BarChart data={weeklyStats}>
              <CartesianGrid strokeDasharray="3 3" stroke="#f1f5f9" />
              <XAxis dataKey="week" stroke="#94a3b8" fontSize={10} tickLine={false} axisLine={false} />
              <YAxis stroke="#94a3b8" fontSize={10} tickFormatter={(v) => `¥${v}`} tickLine={false} axisLine={false} />
              <Tooltip formatter={(value: number) => `¥${value.toFixed(0)}`} />
              <Bar dataKey="amount" fill="url(#colorGradient)" radius={[4, 4, 0, 0]} />
              <defs>
                <linearGradient id="colorGradient" x1="0" y1="0" x2="0" y2="1">
                  <stop offset="0%" stopColor="#6366f1" />
                  <stop offset="100%" stopColor="#a855f7" />
                </linearGradient>
              </defs>
            </BarChart>
          </ResponsiveContainer>
        </motion.div>

        <motion.div
          initial={{ opacity: 0, y: 20 }}
          animate={{ opacity: 1, y: 0 }}
          className="bg-white rounded-xl p-4 shadow-sm border border-slate-100"
        >
          <h3 className="text-base font-semibold text-slate-800 mb-4">项目明细</h3>
          <div className="space-y-3">
            {projectStats.map((p) => (
              <div key={p.name} className="flex items-center justify-between p-3 bg-slate-50 rounded-lg">
                <div>
                  <p className="font-medium text-slate-800 text-sm">{p.name}</p>
                  <p className="text-xs text-slate-500">{p.hours.toFixed(1)}小时</p>
                </div>
                <div className="text-right">
                  <p className="text-indigo-600 font-semibold text-sm">¥{p.amount.toFixed(0)}</p>
                  <p className="text-xs text-slate-500">
                    {p.hours > 0 ? `¥${(p.amount / p.hours).toFixed(0)}/h` : '-'}
                  </p>
                </div>
              </div>
            ))}
          </div>
        </motion.div>
      </div>
    </div>
  );
}
