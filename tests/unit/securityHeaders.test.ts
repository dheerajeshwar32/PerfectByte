import { createHash } from 'node:crypto';
import { readFileSync } from 'node:fs';
import { resolve } from 'node:path';
import { describe, expect, it } from 'vitest';

interface VercelHeaderRule {
  source: string;
  headers: Array<{ key: string; value: string }>;
}

interface VercelConfig {
  headers: VercelHeaderRule[];
}

describe('security headers & CSP integrity', () => {
  it('matches vercel.json script-src sha256 hash to index.html inline theme script', () => {
    const root = process.cwd();
    const html = readFileSync(resolve(root, 'index.html'), 'utf8');
    const vercel = JSON.parse(readFileSync(resolve(root, 'vercel.json'), 'utf8')) as VercelConfig;

    const scriptMatch = html.match(/<script>([\s\S]*?)<\/script>/);
    expect(scriptMatch).not.toBeNull();
    const inlineScript = scriptMatch![1];

    const expectedHash = createHash('sha256').update(inlineScript, 'utf8').digest('base64');

    const rootHeaders = vercel.headers.find((h) => h.source === '/(.*)')?.headers ?? [];
    const csp = rootHeaders.find((h) => h.key.toLowerCase() === 'content-security-policy')?.value;

    expect(csp).toBeTruthy();
    expect(csp).toContain(`'sha256-${expectedHash}'`);
    expect(csp).toContain("worker-src 'self' blob:");
    expect(csp).toContain("'wasm-unsafe-eval'");
  });
});
