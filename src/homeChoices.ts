import { useLocation } from 'react-router-dom';

export const homeChoices = {
  '/target-size': ['25 KB', '50 KB', '100 KB', '200 KB'],
  '/bulk-compress': ['Smallest size', 'Best quality'],
  '/pdf-tools': ['Merge', 'Split & extract'],
  '/resize': ['Passport Photo', 'Instagram Story', 'Full HD 1080p'],
  '/convert': ['WebP', 'JPEG', 'PNG', 'AVIF'],
  '/assistant': ['Make it 100 KB', 'Convert to WebP', 'Remove blank PDF pages'],
} as const;

export type StudioPath = keyof typeof homeChoices;

// Only accept a choice offered for the current tool. Direct links keep their usual defaults.
export function useHomeChoice<T extends StudioPath>(path: T) {
  const { state } = useLocation();
  return homeChoices[path].find(choice => choice === state?.homeChoice);
}
