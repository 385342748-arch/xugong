import React, { useState, useEffect, useRef } from 'react';
import { motion } from 'framer-motion';
import { Camera, MapPin, Clock, Play, Square, CheckCircle2 } from 'lucide-react';
import { supabase } from '../supabase/client';
import { decode } from 'base64-arraybuffer';
import type { Project, WorkRecord } from '../types';

export default function ClockIn() {
  const [projects, setProjects] = useState<Project[]>([]);
  const [selectedProject, setSelectedProject] = useState('');
  const [workerName, setWorkerName] = useState('');
  const [activeRecord, setActiveRecord] = useState<WorkRecord | null>(null);
  const [records, setRecords] = useState<WorkRecord[]>([]);
  const [loading, setLoading] = useState(false);
  const [location, setLocation] = useState('');
  const videoRef = useRef<HTMLVideoElement>(null);
  const [showCamera, setShowCamera] = useState(false);
  const [photoType, setPhotoType] = useState<'start' | 'end'>('start');

  useEffect(() => {
    fetchProjects();
    fetchTodayRecords();
    getLocation();
  }, []);

  const getLocation = () => {
    if (navigator.geolocation) {
      navigator.geolocation.getCurrentPosition(
        (pos) => setLocation(`${pos.coords.latitude.toFixed(4)}, ${pos.coords.longitude.toFixed(4)}`),
        () => setLocation('定位失败')
      );
    }
  };

  const fetchProjects = async () => {
    const { data } = await supabase.from('projects').select('*').order('created_at', { ascending: false });
    if (data) setProjects(data);
  };

  const fetchTodayRecords = async () => {
    const { data: { user } } = await supabase.auth.getUser();
    const today = new Date().toISOString().split('T')[0];
    let query = supabase
      .from('work_records')
      .select('*')
      .gte('start_time', today)
      .order('start_time', { ascending: false });
    if (user) {
      query = query.eq('user_id', user.id);
    }
    const { data } = await query;
    if (data) {
      setRecords(data);
      const active = data.find((r: WorkRecord) => r.status === 'working');
      if (active) setActiveRecord(active);
    }
  };

  const startCamera = async (type: 'start' | 'end') => {
    setPhotoType(type);
    setShowCamera(true);
    try {
      const stream = await navigator.mediaDevices.getUserMedia({ video: { facingMode: 'environment' } });
      if (videoRef.current) videoRef.current.srcObject = stream;
    } catch {
      alert('无法访问相机');
    }
  };

  const capturePhoto = async () => {
    if (!videoRef.current) return;
    const canvas = document.createElement('canvas');
    canvas.width = videoRef.current.videoWidth;
    canvas.height = videoRef.current.videoHeight;
    canvas.getContext('2d')?.drawImage(videoRef.current, 0, 0);
    const base64 = canvas.toDataURL('image/jpeg').split(',')[1];

    const fileName = `${Date.now()}_${photoType}.jpg`;
    const { data: uploadData, error } = await supabase.storage
      .from('work_photos')
      .upload(fileName, decode(base64), { contentType: 'image/jpeg' });

    if (error) {
      alert('上传失败');
      return;
    }

    const { data: urlData } = supabase.storage.from('work_photos').getPublicUrl(fileName);
    const photoUrl = urlData.publicUrl;

    setShowCamera(false);
    if (videoRef.current.srcObject) {
      (videoRef.current.srcObject as MediaStream).getTracks().forEach(t => t.stop());
    }

    if (photoType === 'start') {
      await clockIn(photoUrl);
    } else {
      await clockOut(photoUrl);
    }
  };

  const clockIn = async (photoUrl: string) => {
    if (!selectedProject || !workerName) {
      alert('请选择项目和输入姓名');
      return;
    }
    setLoading(true);
    const { data: { user } } = await supabase.auth.getUser();
    const project = projects.find(p => p.id === selectedProject);
    const { data, error } = await supabase.from('work_records').insert({
      project_id: selectedProject,
      worker_name: workerName,
      start_time: new Date().toISOString(),
      start_photo_url: photoUrl,
      start_location: location,
      hourly_rate: project?.hourly_rate || 0,
      daily_rate: project?.daily_rate || 0,
      status: 'working',
      user_id: user?.id
    }).select().single();

    setLoading(false);
    if (error) alert('打卡失败');
    else {
      setActiveRecord(data);
      fetchTodayRecords();
    }
  };

  const clockOut = async (photoUrl: string) => {
    if (!activeRecord) return;
    setLoading(true);
    const endTime = new Date();
    const startTime = new Date(activeRecord.start_time);
    const hours = (endTime.getTime() - startTime.getTime()) / 3600000;
    const project = projects.find(p => p.id === activeRecord.project_id);
    const hourlyRate = activeRecord.hourly_rate || project?.hourly_rate || 0;
    const dailyRate = activeRecord.daily_rate || project?.daily_rate || 0;
    const amount = hourlyRate > 0 ? hours * hourlyRate : (hours >= 8 ? dailyRate : hours * (dailyRate / 8));

    const { error } = await supabase.from('work_records').update({
      end_time: endTime.toISOString(),
      end_photo_url: photoUrl,
      end_location: location,
      total_hours: Math.round(hours * 100) / 100,
      total_amount: Math.round(amount * 100) / 100,
      status: 'completed'
    }).eq('id', activeRecord.id);

    setLoading(false);
    if (error) alert('下班打卡失败');
    else {
      setActiveRecord(null);
      fetchTodayRecords();
    }
  };

  if (showCamera) {
    return (
      <div className="fixed inset-0 bg-black z-50 flex flex-col">
        <div className="flex-1 relative">
          <video ref={videoRef} autoPlay playsInline className="w-full h-full object-cover" />
          <div className="absolute inset-0 border-2 border-white/30 pointer-events-none" />
        </div>
        <div className="p-4 bg-black flex gap-4">
          <button onClick={capturePhoto} className="flex-1 bg-white text-black py-4 rounded-xl font-bold text-lg">
            拍照
          </button>
          <button onClick={() => { setShowCamera(false); if (videoRef.current?.srcObject) (videoRef.current.srcObject as MediaStream).getTracks().forEach(t => t.stop()); }} className="flex-1 bg-slate-700 text-white py-4 rounded-xl font-bold text-lg">
            取消
          </button>
        </div>
      </div>
    );
  }

  return (
    <div className="min-h-screen bg-gradient-to-br from-slate-50 to-slate-100 p-4">
      <motion.div initial={{ opacity: 0, y: 20 }} animate={{ opacity: 1, y: 0 }} className="max-w-md mx-auto">
        <div className="text-center mb-6">
          <h1 className="text-xl font-bold text-slate-800">打卡记录</h1>
          <p className="text-slate-500 mt-1 text-sm">让工作变得更细致</p>
        </div>

        <motion.div initial={{ opacity: 0, y: 20 }} animate={{ opacity: 1, y: 0 }} className="bg-white rounded-2xl shadow-lg p-5 mb-4">
          <div className="flex items-center justify-center mb-5">
            <div className={`w-16 h-16 rounded-full flex items-center justify-center ${activeRecord ? 'bg-gradient-to-br from-amber-400 to-amber-500' : 'bg-gradient-to-br from-emerald-400 to-emerald-500'} shadow-lg`}>
              {activeRecord ? <Clock className="w-8 h-8 text-white animate-pulse" /> : <CheckCircle2 className="w-8 h-8 text-white" />}
            </div>
          </div>

          <div className="text-center mb-5">
            <span className={`inline-flex items-center gap-2 px-4 py-2 rounded-full text-sm font-medium ${activeRecord ? 'bg-amber-100 text-amber-700' : 'bg-emerald-100 text-emerald-700'}`}>
              {activeRecord ? '工作中' : '未上班'}
            </span>
            {activeRecord && (
              <p className="text-slate-500 mt-2 text-sm">
                上班时间: {new Date(activeRecord.start_time).toLocaleTimeString()}
              </p>
            )}
          </div>

          <div className="space-y-3 mb-4">
            <div>
              <label className="block text-sm font-medium text-slate-700 mb-1.5">选择项目</label>
              <select value={selectedProject} onChange={(e) => setSelectedProject(e.target.value)} disabled={!!activeRecord} className="w-full px-4 py-3 bg-slate-50 border border-slate-200 rounded-xl text-sm focus:ring-2 focus:ring-blue-500 disabled:bg-slate-100">
                <option value="">请选择项目</option>
                {projects.map(p => <option key={p.id} value={p.id}>{p.name}</option>)}
              </select>
            </div>
            <div>
              <label className="block text-sm font-medium text-slate-700 mb-1.5">工人姓名</label>
              <input type="text" value={workerName} onChange={(e) => setWorkerName(e.target.value)} disabled={!!activeRecord} placeholder="输入姓名" className="w-full px-4 py-3 bg-slate-50 border border-slate-200 rounded-xl text-sm focus:ring-2 focus:ring-blue-500 disabled:bg-slate-100" />
            </div>
          </div>

          <div className="flex items-center gap-2 text-xs text-slate-500 mb-4 p-3 bg-slate-50 rounded-xl">
            <MapPin className="w-4 h-4 text-blue-500" />
            <span>{location || '获取位置中...'}</span>
          </div>

          {!activeRecord ? (
            <button onClick={() => startCamera('start')} disabled={loading || !selectedProject || !workerName} className="w-full bg-gradient-to-r from-emerald-500 to-emerald-600 text-white py-4 rounded-xl font-bold text-base hover:shadow-lg disabled:opacity-50 flex items-center justify-center gap-2">
              <Play className="w-5 h-5" />
              {loading ? '处理中...' : '上班打卡'}
            </button>
          ) : (
            <button onClick={() => startCamera('end')} disabled={loading} className="w-full bg-gradient-to-r from-amber-500 to-amber-600 text-white py-4 rounded-xl font-bold text-base hover:shadow-lg disabled:opacity-50 flex items-center justify-center gap-2">
              <Square className="w-5 h-5" />
              {loading ? '处理中...' : '下班打卡'}
            </button>
          )}
        </motion.div>

        <motion.div initial={{ opacity: 0, y: 20 }} animate={{ opacity: 1, y: 0 }} transition={{ delay: 0.1 }} className="bg-white rounded-2xl shadow-lg p-5">
          <h2 className="text-base font-bold text-slate-800 mb-3">今日记录</h2>
          <div className="space-y-2">
            {records.map((record) => (
              <div key={record.id} className="flex items-center gap-3 p-3 bg-slate-50 rounded-xl">
                <div className={`w-8 h-8 rounded-full flex items-center justify-center ${record.status === 'completed' ? 'bg-emerald-100 text-emerald-600' : 'bg-amber-100 text-amber-600'}`}>
                  {record.status === 'completed' ? <CheckCircle2 className="w-4 h-4" /> : <Clock className="w-4 h-4" />}
                </div>
                <div className="flex-1 min-w-0">
                  <div className="font-medium text-slate-800 text-sm truncate">{record.worker_name}</div>
                  <div className="text-xs text-slate-500">{new Date(record.start_time).toLocaleTimeString()} - {record.end_time ? new Date(record.end_time).toLocaleTimeString() : '进行中'}</div>
                </div>
                {record.total_hours && (
                  <div className="text-right">
                    <div className="font-medium text-slate-800 text-sm">{record.total_hours}h</div>
                    <div className="text-xs text-emerald-600 font-medium">¥{record.total_amount}</div>
                  </div>
                )}
              </div>
            ))}
            {records.length === 0 && <div className="text-center text-slate-400 py-6 text-sm">暂无今日记录</div>}
          </div>
        </motion.div>
      </motion.div>
    </div>
  );
}
