export interface Project {
  id: string;
  name: string;
  location: string | null;
  hourly_rate: number | null;
  daily_rate: number | null;
  created_at: string | null;
  updated_at: string | null;
}

export interface WorkRecord {
  id: string;
  project_id: string | null;
  worker_name: string;
  start_time: string;
  end_time: string | null;
  start_photo_url: string | null;
  end_photo_url: string | null;
  start_location: string | null;
  end_location: string | null;
  hourly_rate: number | null;
  daily_rate: number | null;
  total_hours: number | null;
  total_amount: number | null;
  status: string | null;
  created_at: string | null;
  updated_at: string | null;
}

export interface WeeklySummary {
  weekStart: string;
  weekEnd: string;
  totalHours: number;
  totalAmount: number;
  recordCount: number;
}

export interface ProjectSummary {
  projectId: string;
  projectName: string;
  totalHours: number;
  totalAmount: number;
  recordCount: number;
}
