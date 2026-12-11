import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import {
  clearAllToasts,
  getToastsSnapshot,
  pauseToast,
  resumeToast,
  toast,
} from '../../src/toast';

describe('toast store', () => {
  beforeEach(() => {
    vi.useFakeTimers();
    clearAllToasts();
  });

  afterEach(() => {
    clearAllToasts();
    vi.useRealTimers();
  });

  it('caps active visible toasts at 3 by gracefully exiting the oldest', () => {
    const first = toast.info('First notice');
    toast.success('Second notice');
    toast.warning('Third notice');
    toast.error('Fourth notice');

    const snapshot = getToastsSnapshot();
    const active = snapshot.filter((item) => !item.exiting);
    const oldest = snapshot.find((item) => item.id === first);

    expect(active).toHaveLength(3);
    expect(oldest?.exiting).toBe(true);

    vi.advanceTimersByTime(220);
    expect(getToastsSnapshot()).toHaveLength(3);
  });

  it('auto-dismisses after 4200ms and supports pause/resume on hover', () => {
    const id = toast.success('Already 98.58 KB — within your 200 KB limit');

    vi.advanceTimersByTime(2500);
    pauseToast(id);

    vi.advanceTimersByTime(5000);
    expect(getToastsSnapshot().find((item) => item.id === id)?.exiting).toBe(false);

    resumeToast(id);
    vi.advanceTimersByTime(1699);
    expect(getToastsSnapshot().find((item) => item.id === id)?.exiting).toBe(false);

    vi.advanceTimersByTime(1);
    expect(getToastsSnapshot().find((item) => item.id === id)?.exiting).toBe(true);
  });

  it('keeps loading toasts alive until explicitly dismissed', () => {
    const id = toast.loading('Converging PDF under target ceiling...');

    vi.advanceTimersByTime(20000);
    expect(getToastsSnapshot()).toHaveLength(1);
    expect(getToastsSnapshot()[0].variant).toBe('loading');

    toast.dismiss(id);
    vi.advanceTimersByTime(220);
    expect(getToastsSnapshot()).toHaveLength(0);
  });

  it('retains optional description and inline action callbacks', () => {
    const onAttach = vi.fn();
    toast.info('Attach a file to run this command', {
      description: 'Supports PNG, JPEG, WebP, AVIF, and PDF',
      action: { label: 'Attach', onClick: onAttach },
    });

    const [entry] = getToastsSnapshot();
    expect(entry.description).toBe('Supports PNG, JPEG, WebP, AVIF, and PDF');
    expect(entry.action?.label).toBe('Attach');
    entry.action?.onClick();
    expect(onAttach).toHaveBeenCalledTimes(1);
  });
});
