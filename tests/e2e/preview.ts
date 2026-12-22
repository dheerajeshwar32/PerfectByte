import type { FullConfig } from '@playwright/test';
import { preview } from 'vite';

// Own the preview server directly so Windows doesn't have to terminate an
// npm -> cmd -> Vite process tree when the tests finish.
export default async function startPreview(config: FullConfig) {
  const base = new URL(config.projects[0].use.baseURL!);
  if (!process.env.CI) {
    const existing = await fetch(base, { method: 'HEAD', signal: AbortSignal.timeout(1500) })
      .catch(() => null);
    if (existing?.ok) return;
  }
  const server = await preview({
    preview: { host: base.hostname, port: Number(base.port), strictPort: true },
  });
  return async () => { await server.close(); };
}
