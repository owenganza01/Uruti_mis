export interface Assignment {
  id: string;
  personId: string;
  personName?: string;
  personEmail?: string;
  assignmentType: 'Internship' | 'Mentorship' | 'Employment';
  employmentType?: 'Full-time' | 'Part-time' | 'Contract' | 'Short-term' | null;
  supervisorId?: string | null;
  supervisorName?: string | null;
  startDate: string;
  endDate?: string | null;
  hoursPerWeek?: number | null;
  stipendAmount?: number | null;
  status: 'Pending' | 'Active' | 'Completed' | 'Cancelled';
  createdAt: string;
  updatedAt: string;
}

export interface CreateAssignmentDTO {
  personId: string;
  assignmentType: 'Internship' | 'Mentorship' | 'Employment';
  employmentType?: 'Full-time' | 'Part-time' | 'Contract' | 'Short-term' | null;
  supervisorId?: string | null;
  startDate: string;
  endDate?: string | null;
  hoursPerWeek?: number | null;
  stipendAmount?: number | null;
  status?: 'Pending' | 'Active' | 'Completed' | 'Cancelled';
}

export interface UpdateAssignmentDTO extends Partial<CreateAssignmentDTO> {}

export interface ProjectAssignment {
  id: string;
  personId: string;
  personName?: string | null;
  projectId: string;
  projectName?: string | null;
  allocationPct: number;
  startDate: string;
  endDate?: string | null;
  role?: string | null;
  createdAt: string;
  updatedAt: string;
}

export interface CreateProjectAssignmentDTO {
  personId: string;
  projectId: string;
  allocationPct: number;
  startDate: string;
  endDate?: string | null;
  role?: string | null;
}

export interface UpdateProjectAssignmentDTO extends Partial<CreateProjectAssignmentDTO> {}
