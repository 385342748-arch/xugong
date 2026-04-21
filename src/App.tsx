import React, { useState, useEffect } from 'react';
import { HashRouter, Routes, Route, Link, useLocation, Navigate } from 'react-router-dom';
import { motion, AnimatePresence } from 'framer-motion';
import {
  Briefcase,
  Clock,
  Camera,
  BarChart3,
  User,
  LogOut,
  Shield,
} from 'lucide-react';
import { supabase } from './supabase/client';
import Projects from './pages/Projects';
import ClockIn from './pages/ClockIn';
import Records from './pages/Records';
import Statistics from './pages/Statistics';
import Login from './pages/Login';
import Admin from './pages/Admin';

const menuItems = [
  { path: '/', icon: Briefcase, label: '项目' },
  { path: '/clockin', icon: Camera, label: '打卡' },
  { path: '/records', icon: Clock, label: '记录' },
  { path: '/statistics', icon: BarChart3, label: '统计' },
];

function Sidebar({ user, onLogout, isAdmin }: { user: any; onLogout: () => void; isAdmin: boolean }) {
  const location = useLocation();

  return (
    <div className="hidden md:flex w-64 bg-white border-r border-slate-200 flex-col h-screen fixed left-0 top-0">
      <div className="p-6 border-b border-slate-100">
        <div className="flex items-center gap-3">
          <div className="w-10 h-10 bg-gradient-to-br from-violet-500 to-blue-500 rounded-xl flex items-center justify-center shadow-lg shadow-violet-200">
            <Clock className="w-5 h-5 text-white" />
          </div>
          <div>
            <h1 className="font-bold text-lg text-slate-800">徐工日常</h1>
            <p className="text-xs text-slate-400">让工作变得更细致</p>
          </div>
        </div>
      </div>

      <nav className="flex-1 p-4">
        <ul className="space-y-1">
          {menuItems.map((item) => {
            const Icon = item.icon;
            const isActive = location.pathname === item.path;
            return (
              <li key={item.path}>
                <Link
                  to={item.path}
                  className={`flex items-center gap-3 px-4 py-3 rounded-xl transition-all duration-200 ${
                    isActive
                      ? 'bg-gradient-to-r from-violet-500 to-blue-500 text-white shadow-md shadow-violet-200'
                      : 'text-slate-500 hover:bg-slate-50 hover:text-slate-700'
                  }`}
                >
                  <Icon className="w-5 h-5" />
                  <span className="font-medium">{item.label}</span>
                </Link>
              </li>
            );
          })}
          {isAdmin && (
            <li>
              <Link
                to="/admin"
                className={`flex items-center gap-3 px-4 py-3 rounded-xl transition-all duration-200 ${
                  location.pathname === '/admin'
                    ? 'bg-gradient-to-r from-violet-500 to-blue-500 text-white shadow-md shadow-violet-200'
                    : 'text-slate-500 hover:bg-slate-50 hover:text-slate-700'
                }`}
              >
                <Shield className="w-5 h-5" />
                <span className="font-medium">管理后台</span>
              </Link>
            </li>
          )}
        </ul>
      </nav>

      <div className="p-4 border-t border-slate-100">
        <div className="flex items-center gap-3 mb-3">
          <div className="w-10 h-10 bg-slate-100 rounded-full flex items-center justify-center">
            <User className="w-5 h-5 text-slate-500" />
          </div>
          <div className="flex-1 min-w-0">
            <p className="text-sm font-medium text-slate-700 truncate">{user?.email || '用户'}</p>
            {isAdmin && <p className="text-xs text-violet-500">管理员</p>}
          </div>
        </div>
        <button
          onClick={onLogout}
          className="w-full flex items-center gap-2 px-4 py-2 text-slate-500 hover:bg-slate-100 rounded-lg transition-colors"
        >
          <LogOut className="w-4 h-4" />
          <span className="text-sm">退出登录</span>
        </button>
      </div>
    </div>
  );
}

function MobileNav({ isAdmin }: { isAdmin: boolean }) {
  const location = useLocation();
  const allMenuItems = isAdmin
    ? [...menuItems, { path: '/admin', icon: Shield, label: '管理' }]
    : menuItems;

  return (
    <div className="md:hidden fixed bottom-0 left-0 right-0 bg-white border-t border-slate-200 z-50">
      <nav className="flex justify-around items-center py-2">
        {allMenuItems.map((item) => {
          const Icon = item.icon;
          const isActive = location.pathname === item.path;
          return (
            <Link
              key={item.path}
              to={item.path}
              className={`flex flex-col items-center gap-1 px-4 py-2 rounded-xl transition-all ${
                isActive ? 'text-violet-600' : 'text-slate-400'
              }`}
            >
              <div className={`w-10 h-10 rounded-xl flex items-center justify-center ${
                isActive ? 'bg-gradient-to-br from-violet-500 to-blue-500 shadow-md' : ''
              }`}>
                <Icon className={`w-5 h-5 ${isActive ? 'text-white' : ''}`} />
              </div>
              <span className="text-xs font-medium">{item.label}</span>
            </Link>
          );
        })}
      </nav>
    </div>
  );
}

function MobileHeader({ user, onLogout, isAdmin }: { user: any; onLogout: () => void; isAdmin: boolean }) {
  return (
    <div className="md:hidden fixed top-0 left-0 right-0 bg-white border-b border-slate-200 z-50 px-4 py-3">
      <div className="flex items-center justify-between">
        <div className="flex items-center gap-2">
          <div className="w-8 h-8 bg-gradient-to-br from-violet-500 to-blue-500 rounded-lg flex items-center justify-center">
            <Clock className="w-4 h-4 text-white" />
          </div>
          <div>
            <h1 className="font-bold text-slate-800">徐工日常</h1>
            <p className="text-xs text-violet-500">让工作变得更细致</p>
          </div>
        </div>
        <button onClick={onLogout} className="p-2 text-slate-400 hover:text-slate-600">
          <LogOut className="w-5 h-5" />
        </button>
      </div>
    </div>
  );
}

function AppContent() {
  const [user, setUser] = useState<any>(null);
  const [isAdmin, setIsAdmin] = useState(false);
  const [loading, setLoading] = useState(true);

  useEffect(() => {
    supabase.auth.getSession().then(({ data: { session } }) => {
      setUser(session?.user ?? null);
      if (session?.user) {
        checkAdminRole(session.user.id);
      }
      setLoading(false);
    });

    const { data: { subscription } } = supabase.auth.onAuthStateChange((_event, session) => {
      setUser(session?.user ?? null);
      if (session?.user) {
        checkAdminRole(session.user.id);
      } else {
        setIsAdmin(false);
      }
    });

    return () => subscription.unsubscribe();
  }, []);

  const checkAdminRole = async (userId: string) => {
    const { data } = await supabase
      .from('user_roles')
      .select('role')
      .eq('user_id', userId)
      .eq('role', 'admin')
      .maybeSingle();
    setIsAdmin(!!data);
  };

  const handleLogout = async () => {
    await supabase.auth.signOut();
  };

  if (loading) {
    return <div className="min-h-screen flex items-center justify-center text-slate-500">加载中...</div>;
  }

  if (!user) {
    return <Login />;
  }

  return (
    <div className="flex min-h-screen bg-gradient-to-br from-slate-50 via-violet-50/30 to-blue-50/30">
      <Sidebar user={user} onLogout={handleLogout} isAdmin={isAdmin} />
      <MobileHeader user={user} onLogout={handleLogout} isAdmin={isAdmin} />
      <main className="flex-1 md:ml-64 pt-16 pb-20 md:pt-0 md:pb-0">
        <AnimatePresence mode="wait">
          <Routes>
            <Route path="/" element={<Projects />} />
            <Route path="/clockin" element={<ClockIn />} />
            <Route path="/records" element={<Records />} />
            <Route path="/statistics" element={<Statistics />} />
            <Route
              path="/admin"
              element={isAdmin ? <Admin /> : <Navigate to="/" />}
            />
          </Routes>
        </AnimatePresence>
      </main>
      <MobileNav isAdmin={isAdmin} />
    </div>
  );
}

export default function App() {
  return (
    <HashRouter>
      <AppContent />
    </HashRouter>
  );
}
