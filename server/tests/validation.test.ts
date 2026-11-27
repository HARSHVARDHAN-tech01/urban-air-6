import http from 'node:http';
import { Socket } from 'node:net';
import { Readable } from 'node:stream';
import { describe, expect, it } from 'vitest';
import { DEMO_SCENARIOS } from '@airwise/shared';
import { GeminiPlanOutputSchema, parseAndValidatePlanJson } from '@airwise/shared/schemas';
import { createApp } from '../src/app.js';
import { buildFallbackPlan } from '../src/services/fallbackPlan.js';

/**
 * Invokes the Express app in-process without opening TCP sockets so tests
 * pass reliably in restricted sandboxes as well as CI environments.
 */
async function invokeApp(
  app: ReturnType<typeof createApp>,
  method: 'GET' | 'POST',
  url: string,
  body?: unknown,
  extraHeaders: Record<string, string> = {},
): Promise<{ status: number; json: unknown; text: string }> {
  const payload = body !== undefined ? Buffer.from(JSON.stringify(body), 'utf8') : null;
  const reqStream = new Readable({
    read() {
      if (payload) this.push(payload);
      this.push(null);
    },
  }) as unknown as http.IncomingMessage;

  const fakeSocket = new Socket();
  Object.defineProperty(fakeSocket, 'remoteAddress', { value: '127.0.0.1' });

  reqStream.method = method;
  reqStream.url = url;
  reqStream.headers = {
    ...(payload
      ? {
          'content-type': 'application/json',
          'content-length': String(payload.length),
        }
      : {}),
    ...extraHeaders,
  };
  reqStream.socket = fakeSocket;

  const res = new http.ServerResponse(reqStream);
  const chunks: Buffer[] = [];

  const originalWrite = res.write.bind(res);
  res.write = ((chunk: Buffer | string, ...args: unknown[]) => {
    if (chunk) {
      chunks.push(Buffer.isBuffer(chunk) ? chunk : Buffer.from(String(chunk)));
    }
    return (originalWrite as (...a: unknown[]) => boolean)(chunk, ...args);
  }) as typeof res.write;

  return new Promise((resolve, reject) => {
    const originalEnd = res.end.bind(res);
    res.end = ((chunk?: Buffer | string, ...args: unknown[]) => {
      if (chunk && typeof chunk !== 'function') {
        chunks.push(Buffer.isBuffer(chunk) ? chunk : Buffer.from(String(chunk)));
      }
      const rawText = Buffer.concat(chunks).toString('utf8');
      let parsed: unknown = null;
      try {
        parsed = rawText ? JSON.parse(rawText) : null;
      } catch {
        parsed = null;
      }
      (originalEnd as (...a: unknown[]) => typeof res)(chunk, ...args);
      resolve({ status: res.statusCode, json: parsed, text: rawText });
      return res;
    }) as typeof res.end;

    app(reqStream, res, (err: unknown) => {
      if (err) reject(err);
    });
  });
}

describe('JSON validation, sanitization, and fallback plan', () => {
  it('parses markdown-fenced Gemini JSON, sanitizes HTML brackets, and prioritizes high-impact/low-effort tips', () => {
    const raw = `\`\`\`json
    {
      "today_snapshot": {
        "aqi_category": "Very Unhealthy <alert>",
        "plain_language_meaning": "Air is stagnant due to winter inversion and calm wind.",
        "who_is_most_at_risk": ["Children with asthma", "Older adults"],
        "key_pollutant_driver": "PM2.5 trapped by cold air",
        "medical_disclaimer": "Not medical advice; consult a doctor for asthma."
      },
      "daily_routine": {
        "morning": {
          "period": "morning",
          "time_window": "06:00-10:00",
          "outdoor_safety": "avoid",
          "mask_guidance": "Wear N95 outdoors",
          "route_and_commute": "Avoid arterial roads",
          "tips": [
            {
              "id": "t1",
              "title": "Delay walk",
              "action": "Shift walk to 2 PM when sun warms air.",
              "why_it_matters": "Morning inversion traps smoke.",
              "estimated_impact": "Estimate: ~28% less outdoor PM2.5.",
              "cost_level": "free",
              "effort_level": "low",
              "impact_tier": "high",
              "impact_action_key": "avoid_peak_outdoor"
            }
          ]
        },
        "afternoon": {
          "period": "afternoon",
          "time_window": "13:00-16:00",
          "outdoor_safety": "limit",
          "mask_guidance": "Keep N95 handy",
          "route_and_commute": "Short errands only",
          "tips": [
            {
              "id": "t2",
              "title": "Use N95 mask",
              "action": "Seal nose bridge before stepping outside.",
              "why_it_matters": "Blocks fine PM2.5 particles.",
              "estimated_impact": "Estimate: ~75% filtration.",
              "cost_level": "under_500_inr",
              "effort_level": "low",
              "impact_tier": "high",
              "impact_action_key": "n95_mask"
            }
          ]
        },
        "evening": {
          "period": "evening",
          "time_window": "18:00-22:00",
          "outdoor_safety": "avoid",
          "mask_guidance": "N95 if commuting",
          "route_and_commute": "Prefer metro over open road",
          "tips": [
            {
              "id": "t3",
              "title": "Close windows at dusk",
              "action": "Seal door gaps before sunset.",
              "why_it_matters": "Evening inversion spikes PM2.5.",
              "estimated_impact": "Estimate: ~22% lower infiltration.",
              "cost_level": "free",
              "effort_level": "low",
              "impact_tier": "high",
              "impact_action_key": "seal_drafts"
            }
          ]
        }
      },
      "indoor_hacks": [
        {
          "id": "low-roi",
          "title": "Add indoor plants",
          "action": "Place plants for calm without expecting smog filtering.",
          "why_it_matters": "Plants do not filter winter PM2.5 meaningfully.",
          "estimated_impact": "Estimate: ~0% PM2.5 reduction.",
          "cost_level": "under_500_inr",
          "effort_level": "high",
          "impact_tier": "low",
          "impact_action_key": "general"
        },
        {
          "id": "high-roi",
          "title": "Wet mop floors",
          "action": "Use damp cloth instead of dry broom.",
          "why_it_matters": "Stops settled dust from resuspending.",
          "estimated_impact": "Estimate: ~15% lower indoor dust.",
          "cost_level": "free",
          "effort_level": "low",
          "impact_tier": "high",
          "impact_action_key": "wet_mop"
        },
        {
          "id": "exhaust",
          "title": "Run kitchen exhaust",
          "action": "Turn on exhaust fan while frying.",
          "why_it_matters": "Vents indoor cooking PM2.5.",
          "estimated_impact": "Estimate: ~18% lower kitchen peak.",
          "cost_level": "free",
          "effort_level": "low",
          "impact_tier": "high",
          "impact_action_key": "kitchen_exhaust"
        }
      ],
      "sustainable_alternatives": [
        {
          "id": "metro",
          "title": "Take metro",
          "action": "Swap car trip for metro.",
          "why_it_matters": "Reduces tailpipe NO2 and CO2.",
          "estimated_impact": "Estimate: saves ~2.9 kg CO2e/day.",
          "cost_level": "free",
          "effort_level": "medium",
          "impact_tier": "high",
          "impact_action_key": "commute_shift_metro_bus"
        },
        {
          "id": "noburn",
          "title": "No leaf burning",
          "action": "Compost dry garden leaves.",
          "why_it_matters": "Prevents concentrated PM2.5 smoke.",
          "estimated_impact": "Estimate: ~4.5 g PM avoided.",
          "cost_level": "free",
          "effort_level": "low",
          "impact_tier": "high",
          "impact_action_key": "stop_open_burning"
        }
      ],
      "community_actions": [
        {
          "id": "rwa1",
          "title": "Guardroom electric heaters",
          "action": "Provide electric heaters so guards avoid wood fires.",
          "why_it_matters": "Stops overnight gate smoke.",
          "estimated_impact": "Estimate: removes local bonfire plume.",
          "cost_level": "under_500_inr",
          "effort_level": "medium",
          "impact_tier": "high",
          "impact_action_key": "stop_open_burning"
        },
        {
          "id": "rwa2",
          "title": "Damp road sweeping",
          "action": "Sprinkle water before morning sweeping.",
          "why_it_matters": "Reduces PM10 dust clouds.",
          "estimated_impact": "Estimate: lower street dust.",
          "cost_level": "free",
          "effort_level": "medium",
          "impact_tier": "medium",
          "impact_action_key": "wet_mop"
        }
      ]
    }
    \`\`\``;

    const validated = parseAndValidatePlanJson(raw);
    expect(validated.today_snapshot.aqi_category).toBe('Very Unhealthy alert');
    expect(validated.indoor_hacks[0].id).not.toBe('low-roi');
    expect(validated.indoor_hacks[validated.indoor_hacks.length - 1].id).toBe('low-roi');
  });

  it('rejects malformed payloads lacking required sections', () => {
    expect(() => parseAndValidatePlanJson('{"today_snapshot": {}}')).toThrow();
  });

  it('produces schema-valid deterministic fallback plans in both English and Hindi', () => {
    const scenario = DEMO_SCENARIOS[0];
    const enPlan = buildFallbackPlan(scenario.fallbackAirQuality, {
      ...scenario.profile,
      locale: 'en',
    });
    const hiPlan = buildFallbackPlan(scenario.fallbackAirQuality, {
      ...scenario.profile,
      locale: 'hi',
    });

    expect(() => GeminiPlanOutputSchema.parse(enPlan)).not.toThrow();
    expect(() => GeminiPlanOutputSchema.parse(hiPlan)).not.toThrow();
    expect(enPlan.source).toBe('fallback');
    expect(hiPlan.locale).toBe('hi');
  });
});

describe('Express API routes and input validation', () => {
  it('returns /health status and rejects invalid /api/plan bodies with HTTP 400', async () => {
    const app = createApp();

    const healthRes = await invokeApp(app, 'GET', '/health');
    expect(healthRes.status).toBe(200);
    const healthBody = healthRes.json as { status: string; model: string };
    expect(healthBody.status).toBe('ok');
    expect(typeof healthBody.model).toBe('string');

    const badPlanRes = await invokeApp(app, 'POST', '/api/plan', {
      profile: { householdType: 'invalid' },
    });
    expect(badPlanRes.status).toBe(400);

    const badSearchRes = await invokeApp(app, 'GET', '/api/locations/search?q=a');
    expect(badSearchRes.status).toBe(400);

    const scenario = DEMO_SCENARIOS[2];
    const validPlanRes = await invokeApp(app, 'POST', '/api/plan', {
      profile: scenario.profile,
      airQuality: scenario.fallbackAirQuality,
    });
    expect(validPlanRes.status).toBe(200);
    expect(() => GeminiPlanOutputSchema.parse(validPlanRes.json)).not.toThrow();

    // Verify /api/chat validation & fallback
    const emptyChatRes = await invokeApp(app, 'POST', '/api/chat', {
      message: '   ',
      locale: 'en',
      profile: scenario.profile,
      airQuality: scenario.fallbackAirQuality,
      history: [],
    });
    expect(emptyChatRes.status).toBe(400);

    const validChatRes = await invokeApp(app, 'POST', '/api/chat', {
      message: 'Should I take the bus today?',
      locale: 'en',
      profile: scenario.profile,
      airQuality: scenario.fallbackAirQuality,
      history: [],
    });
    expect(validChatRes.status).toBe(200);
    expect((validChatRes.json as { reply: string }).reply.length).toBeGreaterThan(20);

    // Verify exact configured origin passes while untrusted cross-origin and prefix/suffix spoofs are blocked (403)
    const allowedOriginRes = await invokeApp(app, 'GET', '/health', undefined, {
      origin: 'http://localhost:5173',
    });
    expect(allowedOriginRes.status).toBe(200);

    const spoofedSuffixRes = await invokeApp(app, 'GET', '/health', undefined, {
      origin: 'http://localhost:5173.evil.example',
    });
    expect(spoofedSuffixRes.status).toBe(403);

    const blockedOriginRes = await invokeApp(app, 'GET', '/health', undefined, {
      origin: 'https://evil-attacker.example',
    });
    expect(blockedOriginRes.status).toBe(403);
  });
});
