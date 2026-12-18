import { describe, expect, it, vi } from 'vitest';
import type { NimiLocalAppTextTurnEvent } from '@nimiplatform/sdk/app';
import { createStarterState } from '@/core/weather';
import {
  buildWeatherPlanMessages,
  extractFencedJson,
  parseWeatherPlanResponse,
  PLANNER_MAX_TOKENS,
  SAMPLE_PLANNER_PROMPT,
  streamWeatherPlan,
  WEATHER_PLANNER_SLOT_ID,
} from '@/nimi/planner';
import type { RequireRuntimeFn } from '@/nimi/runtime';

describe('Breezy Weather AI Outdoor & Weather Planner (weather_planner)', () => {
  it('extracts fenced JSON, trailing-comma JSON, and prose-wrapped JSON cleanly', () => {
    const fenced = 'Here is your plan:\n```json\n{"planTitle":"Bay Walk","bestWindow":"17:30-19:30",}\n```';
    expect(extractFencedJson(fenced)).toEqual({
      planTitle: 'Bay Walk',
      bestWindow: '17:30-19:30',
    });

    const prose = 'Recommended schedule: {"planTitle":"Alpine Stroll","cautions":["Wet cobbles"]} Enjoy!';
    expect(extractFencedJson(prose)).toEqual({
      planTitle: 'Alpine Stroll',
      cautions: ['Wet cobbles'],
    });
  });

  it('parses structured weather plan fields and gracefully handles prose fallback', () => {
    const city = createStarterState().cities[0];
    const structured = parseWeatherPlanResponse(
      JSON.stringify({
        planTitle: 'Tokyo Golden-Hour Photo Walk',
        bestWindow: '17:15 – 19:15 JST (Dry Clear Sky)',
        weatherSummary: 'Crisp 20°C tapering to 17°C with 8% rain risk and gentle SE breeze.',
        clothingLayers: ['Breathable cotton tee', 'Lightweight linen overshirt'],
        gearChecklist: ['35mm prime lens', 'Polarizing filter', 'Compact tripod'],
        cautions: ['Cedar pollen elevated until 17:00'],
      }),
      city,
    );

    expect(structured).not.toBeNull();
    expect(structured?.planTitle).toBe('Tokyo Golden-Hour Photo Walk');
    expect(structured?.bestWindow).toContain('17:15');
    expect(structured?.clothingLayers).toHaveLength(2);
    expect(structured?.gearChecklist).toHaveLength(3);
    expect(structured?.cautions).toEqual(['Cedar pollen elevated until 17:00']);

    const fallback = parseWeatherPlanResponse(
      'Enjoy a clear walk near sunset.\n- Light windbreaker\n- Merino shirt\n- Camera strap\n- Water bottle',
      city,
    );
    expect(fallback).not.toBeNull();
    expect(fallback?.planTitle).toBe('Tokyo Outdoor Plan');
    expect(fallback?.clothingLayers).toHaveLength(2);
    expect(fallback?.gearChecklist).toHaveLength(2);
  });

  it('builds city-grounded messages and streams text.generate with maxTokens 2048 via requireNimiRuntime', async () => {
    const starter = createStarterState();
    const tokyo = starter.cities[0];
    const messages = buildWeatherPlanMessages({
      city: tokyo,
      units: starter.units,
      userPrompt: SAMPLE_PLANNER_PROMPT,
    });
    expect(messages).toHaveLength(2);
    expect(messages[1].text).toContain('Tokyo');
    expect(messages[1].text).toContain('Golden Hour');

    const streamTurnSpy = vi.fn(async () => ({
      cancel: vi.fn(async () => undefined),
      async *[Symbol.asyncIterator]() {
        yield {
          type: 'delta',
          text: JSON.stringify({
            planTitle: 'Sumida Golden-Hour Shoot',
            bestWindow: '17:20 – 19:20 JST',
            weatherSummary: 'Dry golden light with light breeze.',
            clothingLayers: ['Cotton shirt', 'Light jacket'],
            gearChecklist: ['Mirrorless camera', 'Lens cloth', 'Reusable coffee tumbler'],
            cautions: ['Pack sunglasses for low horizon glare'],
          }),
        } as NimiLocalAppTextTurnEvent;
        yield { type: 'completed' } as NimiLocalAppTextTurnEvent;
      },
    }));

    const controller = new AbortController();
    const mockRequire: RequireRuntimeFn = vi.fn(async () => ({
      ok: true as const,
      scope: {
        signal: controller.signal,
        client: {
          ai: {
            text: {
              streamTurn: streamTurnSpy,
            },
          },
        },
      } as never,
    }));

    const result = await streamWeatherPlan({
      city: tokyo,
      units: starter.units,
      userPrompt: SAMPLE_PLANNER_PROMPT,
      requireRuntimeFn: mockRequire,
    });

    expect(mockRequire).toHaveBeenCalledWith(
      expect.objectContaining({
        feature: 'AI Weather Planner',
        slotId: WEATHER_PLANNER_SLOT_ID,
      }),
    );
    expect(streamTurnSpy).toHaveBeenCalledWith(
      expect.objectContaining({
        selection: { slotId: WEATHER_PLANNER_SLOT_ID },
        maxTokens: PLANNER_MAX_TOKENS,
      }),
    );
    expect(result.status).toBe('completed');
    if (result.status === 'completed') {
      expect(result.data.planTitle).toBe('Sumida Golden-Hour Shoot');
      expect(result.data.gearChecklist).toHaveLength(3);
    }
  });

  it('returns connection-required cleanly when runtime guard declines', async () => {
    const starter = createStarterState();
    const mockRequire: RequireRuntimeFn = vi.fn(async () => ({
      ok: false as const,
      reason: 'disconnected' as const,
      reasonCode: 'NIMI_CONNECTION_REQUIRED' as const,
      prompted: true,
    }));

    const result = await streamWeatherPlan({
      city: starter.cities[0],
      units: starter.units,
      userPrompt: SAMPLE_PLANNER_PROMPT,
      requireRuntimeFn: mockRequire,
    });

    expect(result.status).toBe('connection-required');
  });
});
