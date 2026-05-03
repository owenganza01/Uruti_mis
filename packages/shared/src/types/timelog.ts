export interface TimeLog {
  id: string;
  personId: string;
  personName?: string | null;
  projectId: string;
  projectName?: string | null;
  date: string;
  hours: number;
  activityType: 'Development' | 'Design' | 'Testing' | 'Documentation' | 'Meeting' | 'Training';
  description?: string | null;
  billable: boolean;
  approved: boolean;
  approvedBy?: string | null;
  approvedAt?: string | null;
  createdAt: string;
  updatedAt: string;
}

export interface CreateTimeLogDTO {
  personId: string;
  projectId: string;
  date: string;
  hours: number;
  activityType: 'Development' | 'Design' | 'Testing' | 'Documentation' | 'Meeting' | 'Training';
  description?: string | null;
  billable?: boolean;
}

export interface UpdateTimeLogDTO extends Partial<CreateTimeLogDTO> {}

export interface ApproveTimeLogDTO {
  approved: boolean;
  approvedBy: string;
}
