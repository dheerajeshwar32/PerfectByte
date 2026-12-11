import { useSyncExternalStore } from 'react';

export type ToastVariant = 'info' | 'success' | 'warning' | 'error' | 'loading';

export interface ToastAction {
  label: string;
  onClick: () => void;
}

export interface ToastOptions {
  id?: string;
  description?: string;
  action?: ToastAction;
  duration?: number;
}

export interface ToastRecord {
  id: string;
  variant: ToastVariant;
  message: string;
  description?: string;
  action?: ToastAction;
  duration: number;
  createdAt: number;
  exiting: boolean;
}

interface TimerState {
  timeoutId: number | null;
  startedAt: number;
  remainingMs: number;
  paused: boolean;
}

const DEFAULT_DURATION_MS = 4200;
const MAX_VISIBLE_TOASTS = 3;
const EXIT_ANIMATION_MS = 220;

let nextToastSeq = 1;
let toasts: ToastRecord[] = [];
const listeners = new Set<() => void>();
const timers = new Map<string, TimerState>();
const exitTimers = new Map<string, number>();

const EMPTY_SNAPSHOT: ToastRecord[] = [];

function emit(): void {
  listeners.forEach((listener) => listener());
}

function clearActiveTimer(id: string): void {
  const timer = timers.get(id);
  if (timer && timer.timeoutId !== null && typeof window !== 'undefined') {
    window.clearTimeout(timer.timeoutId);
  }
  timers.delete(id);
}

function clearExitTimer(id: string): void {
  const exitId = exitTimers.get(id);
  if (exitId !== undefined && typeof window !== 'undefined') {
    window.clearTimeout(exitId);
  }
  exitTimers.delete(id);
}

function removeToastImmediate(id: string): void {
  clearActiveTimer(id);
  clearExitTimer(id);
  const next = toasts.filter((item) => item.id !== id);
  if (next.length !== toasts.length) {
    toasts = next;
    emit();
  }
}

function scheduleTimer(id: string, durationMs: number): void {
  clearActiveTimer(id);
  if (durationMs <= 0 || typeof window === 'undefined') return;

  const timeoutId = window.setTimeout(() => {
    dismissToast(id);
  }, durationMs);

  timers.set(id, {
    timeoutId,
    startedAt: Date.now(),
    remainingMs: durationMs,
    paused: false,
  });
}

export function dismissToast(id?: string): void {
  if (id === undefined) {
    toasts.forEach((item) => {
      if (!item.exiting) {
        dismissToast(item.id);
      }
    });
    return;
  }

  const target = toasts.find((item) => item.id === id);
  if (!target) return;

  clearActiveTimer(id);
  if (target.exiting) return;

  toasts = toasts.map((item) => (item.id === id ? { ...item, exiting: true } : item));
  emit();

  if (typeof window === 'undefined') {
    removeToastImmediate(id);
    return;
  }

  clearExitTimer(id);
  const exitId = window.setTimeout(() => {
    removeToastImmediate(id);
  }, EXIT_ANIMATION_MS);
  exitTimers.set(id, exitId);
}

export function pauseToast(id: string): void {
  const timer = timers.get(id);
  if (!timer || timer.paused) return;

  if (timer.timeoutId !== null && typeof window !== 'undefined') {
    window.clearTimeout(timer.timeoutId);
  }

  const elapsed = Date.now() - timer.startedAt;
  timers.set(id, {
    timeoutId: null,
    startedAt: timer.startedAt,
    remainingMs: Math.max(0, timer.remainingMs - elapsed),
    paused: true,
  });
}

export function resumeToast(id: string): void {
  const timer = timers.get(id);
  if (!timer || !timer.paused) return;

  const record = toasts.find((item) => item.id === id);
  if (!record || record.exiting) {
    clearActiveTimer(id);
    return;
  }

  if (timer.remainingMs <= 0) {
    dismissToast(id);
    return;
  }

  if (typeof window === 'undefined') return;
  const timeoutId = window.setTimeout(() => {
    dismissToast(id);
  }, timer.remainingMs);

  timers.set(id, {
    timeoutId,
    startedAt: Date.now(),
    remainingMs: timer.remainingMs,
    paused: false,
  });
}

function pushToast(
  variant: ToastVariant,
  message: string,
  options?: ToastOptions
): string {
  const id = options?.id ?? `pb-toast-${nextToastSeq++}`;
  const duration =
    options?.duration ?? (variant === 'loading' ? 0 : DEFAULT_DURATION_MS);

  const record: ToastRecord = {
    id,
    variant,
    message,
    description: options?.description,
    action: options?.action,
    duration,
    createdAt: Date.now(),
    exiting: false,
  };

  clearExitTimer(id);
  const withoutExisting = toasts.filter((item) => item.id !== id);
  toasts = [...withoutExisting, record];

  const active = toasts.filter((item) => !item.exiting);
  const overflow = active.length - MAX_VISIBLE_TOASTS;
  if (overflow > 0) {
    for (let i = 0; i < overflow; i += 1) {
      dismissToast(active[i].id);
    }
  }

  emit();
  scheduleTimer(id, duration);
  return id;
}

export function clearAllToasts(): void {
  Array.from(timers.keys()).forEach((id) => clearActiveTimer(id));
  Array.from(exitTimers.keys()).forEach((id) => clearExitTimer(id));
  toasts = [];
  emit();
}

export function subscribeToasts(listener: () => void): () => void {
  listeners.add(listener);
  return () => {
    listeners.delete(listener);
  };
}

export function getToastsSnapshot(): ToastRecord[] {
  return toasts;
}

function getServerSnapshot(): ToastRecord[] {
  return EMPTY_SNAPSHOT;
}

export function useToasts(): ToastRecord[] {
  return useSyncExternalStore(subscribeToasts, getToastsSnapshot, getServerSnapshot);
}

export const toast = {
  info: (message: string, options?: ToastOptions): string =>
    pushToast('info', message, options),
  success: (message: string, options?: ToastOptions): string =>
    pushToast('success', message, options),
  warning: (message: string, options?: ToastOptions): string =>
    pushToast('warning', message, options),
  error: (message: string, options?: ToastOptions): string =>
    pushToast('error', message, options),
  loading: (message: string, options?: ToastOptions): string =>
    pushToast('loading', message, options),
  dismiss: (id?: string): void => {
    dismissToast(id);
  },
};
