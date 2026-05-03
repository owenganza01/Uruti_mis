import { Milestone } from './project';

export interface KpiData {
  persons: { total: number; active: number; inactive: number };
  projects: { total: number; active: number; planning: number; completed: number };
  milestones: { total: number; completed: number; in_progress: number; overdue: number };
  timeLogs: { total_entries: number; total_hours: string; pending_approval: number };
}

export interface DashboardStats {
  kpi: KpiData;
  recentActivities: Activity[];
  upcomingMilestones: Milestone[];
  topPerformers: PersonPerformance[];
}

export interface Activity {
  id: string;
  type: 'person_created' | 'project_created' | 'assignment_created' | 'timelog_submitted' | 'milestone_completed';
  description: string;
  timestamp: string;
  metadata?: Record<string, any>;
}

export interface PersonPerformance {
  personId: string;
  personName: string;
  totalHours: number;
  projectsCount: number;
  efficiency: number;
}
