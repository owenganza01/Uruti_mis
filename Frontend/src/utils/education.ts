/**
 * Education levels and status definitions
 * Used for standardizing education field in the system
 */

export const EDUCATION_LEVELS = [
  { value: 'highschool', label: 'High School' },
  { value: 'university_in_progress', label: 'University (In Progress)' },
  { value: 'bachelor_completed', label: "Bachelor's Degree (Completed)" },
  { value: 'masters_in_progress', label: "Master's Degree (In Progress)" },
  { value: 'masters_completed', label: "Master's Degree (Completed)" },
  { value: 'phd_in_progress', label: 'PhD (In Progress)' },
  { value: 'phd_completed', label: 'PhD (Completed)' },
  { value: 'other', label: 'Other' }
] as const;

export type EducationLevel = typeof EDUCATION_LEVELS[number]['value'];

export const getEducationLabel = (value?: string): string => {
  if (!value) return '-';
  const education = EDUCATION_LEVELS.find(e => e.value === value);
  return education ? education.label : value;
};

export const getEducationCategory = (value?: string): 'secondary' | 'tertiary' | 'postgraduate' | 'unknown' => {
  if (!value) return 'unknown';
  
  if (value === 'highschool' || value === 'other') return 'secondary';
  if (value.startsWith('university') || value.startsWith('bachelor')) return 'tertiary';
  if (value.startsWith('masters') || value.startsWith('phd')) return 'postgraduate';
  
  return 'unknown';
};
