import { createServer } from 'node:http';
import { execFile } from 'node:child_process';
import { promisify } from 'node:util';
import { describe, expect, it } from 'vitest';
import { buildContentSecurityPolicy } from '@/lib/security/csp.mjs';

const execFileAsync = promisify(execFile);

async function runSmoke(env: Record<string, string | undefined>) {
  const csp = buildContentSecurityPolicy(env);
  const server = createServer((request, response) => {
    if (request.url === '/' || request.url === '') {
      response.writeHead(200, {
        'content-type': 'text/html; charset=utf-8',
        'content-security-policy': csp,
      });
      response.end('<html><body>ok</body></html>');
      return;
    }
    if (request.url === '/api/status') {
      response.writeHead(200, { 'content-type': 'application/json' });
      response.end('{"ok":true}');
      return;
    }
    response.writeHead(404);
    response.end();
  });

  await new Promise<void>((resolve) => server.listen(0, '127.0.0.1', resolve));
  const address = server.address();
  const port = typeof address === 'object' && address ? address.port : 0;

  try {
    const childEnv: Record<string, string> = {
      PATH: process.env.PATH ?? '',
      NODE_ENV: 'test',
    };
    for (const [key, value] of Object.entries(env)) {
      if (value !== undefined) childEnv[key] = value;
    }
    return await execFileAsync(
      process.execPath,
      ['scripts/security-smoke.mjs', '--base-url', `http://127.0.0.1:${port}`],
      { cwd: process.cwd(), env: childEnv }
    );
  } finally {
    await new Promise<void>((resolve) => server.close(() => resolve()));
  }
}

describe('security smoke script', () => {
  it('passes with minimal env and analytics disabled', async () => {
    const { stdout } = await runSmoke({});
    const output = JSON.parse(stdout) as { ok: boolean; posthogHost: string };
    expect(output.ok).toBe(true);
    expect(output.posthogHost).toBe('https://eu.i.posthog.com');
  });

  it('checks configured map and feedback origins from env', async () => {
    const env = {
      MAP_TILE_URLS_LIGHT: 'https://tiles.example.com/{z}/{x}/{y}.png',
      MAP_STYLE_URL_DARK: 'https://styles.example.com/dark',
      FEEDBACK_URL: 'https://forms.example.com/embed/abc',
    };
    const { stdout } = await runSmoke(env);
    const output = JSON.parse(stdout) as { ok: boolean; mapOrigins: string[]; feedbackOrigin: string };
    expect(output.ok).toBe(true);
    expect(output.mapOrigins).toEqual(
      expect.arrayContaining(['https://tiles.example.com', 'https://styles.example.com'])
    );
    expect(output.feedbackOrigin).toBe('https://forms.example.com');
  });
});
