import axios from 'axios';
import { ENDPOINTS } from '../config/api';

const API_URL = ENDPOINTS.PROJECTS.BASE;

const getAuthHeaders = () => {
  const token = localStorage.getItem('token');
  return {
    headers: {
      Authorization: `Bearer ${token}`,
      'Content-Type': 'application/json'
    }
  };
};

export interface Project {
  id: string;
  name: string;
  description?: string;
  ownerId: string;
  ownerName?: string;
  status: 'Planning' | 'Active' | 'On Hold' | 'Completed' | 'Cancelled';
  budget?: number;
  startDate?: string;
  endDate?: string;
  repositoryUrl?: string;
  createdAt: string;
  updatedAt: string;
}

export interface CreateProjectData {
  name: string;
  description?: string;
  ownerId: string;
  status?: 'Planning' | 'Active' | 'On Hold' | 'Completed' | 'Cancelled';
  budget?: number;
  startDate?: string;
  endDate?: string;
  repositoryUrl?: string;
}

export interface ProjectsResponse {
  success: boolean;
  data: Project[];
  totalRecords: number;
  totalPages: number;
  currentPage: number;
}

/**
 * Fetch all projects with optional pagination and filters
 */
export async function fetchProjects(params?: {
  page?: number;
  limit?: number;
  search?: string;
  status?: string;
}): Promise<ProjectsResponse> {
  const queryParams = new URLSearchParams();
  if (params?.page) queryParams.append('page', params.page.toString());
  if (params?.limit) queryParams.append('limit', params.limit.toString());
  if (params?.search) queryParams.append('search', params.search);
  if (params?.status) queryParams.append('status', params.status);

  const url = `${API_URL}${queryParams.toString() ? `?${queryParams}` : ''}`;
  const response = await axios.get<ProjectsResponse>(url, getAuthHeaders());
  return response.data;
}

/**
 * Create a new project
 */
export async function createProject(data: CreateProjectData): Promise<Project> {
  const response = await axios.post<{ success: boolean; data: Project }>(
    API_URL,
    data,
    getAuthHeaders()
  );

  if (!response.data.success) {
    throw new Error('Failed to create project');
  }

  return response.data.data;
}

/**
 * Get user's assigned projects
 */
export async function fetchMyProjects(): Promise<Project[]> {
  const response = await axios.get<{ success: boolean; data: Project[] }>(
    `${API_URL}/my-projects`,
    getAuthHeaders()
  );
  return response.data.data;
}
