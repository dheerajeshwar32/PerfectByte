import { validDimension, type ResizeMode } from './resizeGeometry';

export type Plan = {
  width: number;
  height: number;
  targetKB: number;
  mode: ResizeMode;
  outputFormat: 'jpeg' | 'webp';
};

export interface EditFrame {
  name: string;
  file: File;
  width: number;
  height: number;
}

export const presets: Record<string, Plan> = {
  Square: { width: 600, height: 600, targetKB: 100, mode: 'crop', outputFormat: 'jpeg' },
  Story: { width: 1080, height: 1920, targetKB: 500, mode: 'crop', outputFormat: 'jpeg' },
  Banner: { width: 1500, height: 500, targetKB: 200, mode: 'fit', outputFormat: 'webp' },
};

// Several intermediate images can be live at once. Bound the pixel buffers as
// well as the individual dimensions, including for remote plans and stored data.
export function parsePlan(input: unknown): Plan | null {
  if (!input || typeof input !== 'object') return null;
  const { width, height, targetKB, mode, outputFormat } = input as Partial<Plan>;
  if (!validDimension(width) || !validDimension(height) || width * height > 16_000_000 ||
      typeof targetKB !== 'number' || !Number.isInteger(targetKB) || targetKB < 1 || targetKB > 10000 ||
      (mode !== 'crop' && mode !== 'fit' && mode !== 'stretch') ||
      (outputFormat !== 'jpeg' && outputFormat !== 'webp')) return null;
  return { width, height, targetKB, mode, outputFormat };
}

const presetKey = 'perfectbyte:workflow';
export function readRecipe(): Plan | null {
  try { return parsePlan(JSON.parse(localStorage.getItem(presetKey) ?? 'null')); }
  catch { return null; }
}

export function storeRecipe(input: Plan | null) {
  try {
    if (input) {
      const recipe = parsePlan(input);
      if (!recipe) return false;
      localStorage.setItem(presetKey, JSON.stringify(recipe));
    } else localStorage.removeItem(presetKey);
    return true;
  } catch { return false; }
}

// Keep one editing session in memory. File objects never enter localStorage,
// history.state, the URL, or the assistant request.
export interface WorkflowSession {
  source: File;
  plan: Plan;
  frames: EditFrame[];
  cursor: number;
  suggested: boolean;
}
let session: WorkflowSession | null = null;
export function currentSession() { return session; }
export function setSession(value: WorkflowSession | null) { session = value; }
export function beginSession(source: File, plan = readRecipe() ?? presets.Square, suggested = false) {
  session = { source, plan, suggested, frames: [], cursor: 0 };
  return session;
}

