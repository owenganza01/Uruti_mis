export interface Person {
  id: string;
  firstName: string;
  lastName: string;
  email: string;
  phone?: string | null;
  address?: string | null;
  education?: string | null;
  portfolioUrl?: string | null;
  onboardingDate?: string | null;
  offboardingDate?: string | null;
  status: 'Active' | 'Inactive';
  createdAt: string;
  updatedAt: string;
}

export interface CreatePersonDTO {
  firstName: string;
  lastName: string;
  email: string;
  phone?: string | null;
  address?: string | null;
  education?: string | null;
  portfolioUrl?: string | null;
  onboardingDate?: string | null;
  status?: 'Active' | 'Inactive';
}

export interface UpdatePersonDTO extends Partial<CreatePersonDTO> {
  offboardingDate?: string | null;
}
