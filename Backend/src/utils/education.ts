/**
 * Education levels validation utility (Backend)
 */

export const VALID_EDUCATION_LEVELS = [
  'highschool',
  'university_in_progress',
  'bachelor_completed',
  'masters_in_progress',
  'masters_completed',
  'phd_in_progress',
  'phd_completed',
  'other'
] as const;

export const isValidEducationLevel = (education?: string | null): education is typeof VALID_EDUCATION_LEVELS[number] => {
  if (!education) return true; // Education is optional
  return VALID_EDUCATION_LEVELS.includes(education as any);
};
