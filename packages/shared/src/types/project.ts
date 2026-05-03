export interface Project {
  id: string;
  name: string;
  description?: string | null;
  ownerId: string;
  ownerName?: string | null;
  status: 'Planning' | 'Active' | 'On Hold' | 'Completed' | 'Cancelled';
  budget?: number | null;
  startDate?: string | null;
  endDate?: string | null;
  repositoryUrl?: string | null;
  createdAt: string;
  updatedAt: string;
}

export interface CreateProjectDTO {
  name: string;
  description?: string | null;
  ownerId: string;
  status?: 'Planning' | 'Active' | 'On Hold' | 'Completed' | 'Cancelled';
  budget?: number | null;
  startDate?: string | null;
  endDate?: string | null;
  repositoryUrl?: string | null;
}

export interface UpdateProjectDTO extends Partial<CreateProjectDTO> {}

export interface Milestone {
  id: string;
  projectId: string;
  projectName?: string | null;
  name: string;
  description?: string | null;
  dueDate: string;
  completedDate?: string | null;
  status: 'Not Started' | 'In Progress' | 'Completed';
  createdAt: string;
  updatedAt: string;
}

export interface CreateMilestoneDTO {
  projectId: string;
  name: string;
  description?: string | null;
  dueDate: string;
  status?: 'Not Started' | 'In Progress' | 'Completed';
}

export interface UpdateMilestoneDTO extends Partial<CreateMilestoneDTO> {
  completedDate?: string | null;
}
