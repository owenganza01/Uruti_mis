export const isValidEmail = (email: string): boolean => {
  const emailRegex = /^[^\s@]+@[^\s@]+\.[^\s@]+$/;
  return emailRegex.test(email);
};

export const isValidPhone = (phone: string): boolean => {
  const phoneRegex = /^[\d\s\-\+\(\)]+$/;
  return phoneRegex.test(phone) && phone.replace(/\D/g, '').length >= 10;
};

export const isValidUrl = (url: string): boolean => {
  try {
    new URL(url);
    return true;
  } catch {
    return false;
  }
};

export const isValidDate = (date: string): boolean => {
  const timestamp = Date.parse(date);
  return !isNaN(timestamp);
};

export const isPositiveNumber = (value: number): boolean => {
  return typeof value === 'number' && value > 0;
};

export const isValidPercentage = (value: number): boolean => {
  return typeof value === 'number' && value >= 0 && value <= 100;
};

export const isValidHours = (hours: number): boolean => {
  return typeof hours === 'number' && hours > 0 && hours <= 24;
};

export const validatePerson = (data: any): { valid: boolean; errors: string[] } => {
  const errors: string[] = [];

  if (!data.firstName || data.firstName.trim().length === 0) {
    errors.push('First name is required');
  }
  if (!data.lastName || data.lastName.trim().length === 0) {
    errors.push('Last name is required');
  }
  if (!data.email || !isValidEmail(data.email)) {
    errors.push('Valid email is required');
  }
  if (data.phone && !isValidPhone(data.phone)) {
    errors.push('Invalid phone number format');
  }
  if (data.portfolioUrl && !isValidUrl(data.portfolioUrl)) {
    errors.push('Invalid portfolio URL');
  }

  return { valid: errors.length === 0, errors };
};

export const validateProject = (data: any): { valid: boolean; errors: string[] } => {
  const errors: string[] = [];

  if (!data.name || data.name.trim().length === 0) {
    errors.push('Project name is required');
  }
  if (!data.ownerId) {
    errors.push('Project owner is required');
  }
  if (data.budget && !isPositiveNumber(data.budget)) {
    errors.push('Budget must be a positive number');
  }
  if (data.repositoryUrl && !isValidUrl(data.repositoryUrl)) {
    errors.push('Invalid repository URL');
  }

  return { valid: errors.length === 0, errors };
};

export const validateTimeLog = (data: any): { valid: boolean; errors: string[] } => {
  const errors: string[] = [];

  if (!data.personId) {
    errors.push('Person ID is required');
  }
  if (!data.projectId) {
    errors.push('Project ID is required');
  }
  if (!data.date || !isValidDate(data.date)) {
    errors.push('Valid date is required');
  }
  if (!data.hours || !isValidHours(data.hours)) {
    errors.push('Hours must be between 0 and 24');
  }
  if (!data.activityType) {
    errors.push('Activity type is required');
  }

  return { valid: errors.length === 0, errors };
};
