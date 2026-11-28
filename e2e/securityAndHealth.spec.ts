import { expect, test } from '@playwright/test';

interface HealthPayload {
  status: string;
  uptimeSeconds: number;
  geminiConfigured?: boolean;
}

test.describe('HTTP Security Headers and Minimal Health Telemetry', () => {
  test('serves strict CSP/security headers and minimal /health payload', async ({ request }) => {
    const res = await request.get('/health');
    expect(res.status()).toBe(200);
    const body = (await res.json()) as HealthPayload;
    expect(body.status).toBe('ok');
    expect(typeof body.uptimeSeconds).toBe('number');
    expect(body.geminiConfigured).toBeUndefined();

    const headers = res.headers();
    expect(headers['content-security-policy']).toContain("script-src 'self'");
    expect(headers['content-security-policy']).not.toContain('unsafe-inline');
    expect(headers['cache-control']).toBe('no-store');
    expect(headers['x-frame-options']).toBe('DENY');
    expect(headers['permissions-policy']).toContain('geolocation=(self)');
    expect(headers['referrer-policy']).toBe('strict-origin-when-cross-origin');
  });
});
