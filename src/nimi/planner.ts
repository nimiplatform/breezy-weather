import type {
  NimiLocalAppTextMessage,
  NimiLocalAppTextTurnEvent,
  NimiLocalAppTextTurnInput,
} from '@nimiplatform/sdk/app';
import {
  degreesToCompass,
  formatPressure,
  formatTemp,
  formatWind,
  getAqiTier,
  getPollenLevelLabel,
  getUvTier,
} from '@/core/weather';
import type { CityWeather, UnitPrefs } from '@/core/types';
import {
  guardNimiRuntime,
  isNimiConnectionRequiredResult,
  registerActiveNimiOperation,
  type NimiRequireRuntimeBlockedResult,
  type RequireRuntimeFn,
} from './runtime';

export const WEATHER_PLANNER_SLOT_ID = 'weather_planner';
export const PLANNER_MAX_TOKENS = 2048;

export const SAMPLE_PLANNER_PROMPT =
  'Plan a 2-hour sunset photography walk & coffee stop today — pick the best dry golden-hour window, clothing layers, and gear checklist';

export interface WeatherPlanDraft {
  readonly planTitle: string;
  readonly bestWindow: string;
  readonly weatherSummary: string;
  readonly clothingLayers: readonly string[];
  readonly gearChecklist: readonly string[];
  readonly cautions: readonly string[];
  readonly rawText: string;
}

export type PlannerStreamResult =
  | { readonly status: 'completed'; readonly data: WeatherPlanDraft }
  | { readonly status: 'cancelled'; readonly partialText: string }
  | { readonly status: 'connection-required'; readonly blocked: NimiRequireRuntimeBlockedResult }
  | { readonly status: 'failed'; readonly message: string; readonly partialText: string };

function tryParseJson(candidate: string): unknown | null {
  try {
    return JSON.parse(candidate) as unknown;
  } catch {
    const cleaned = candidate.replace(/,\s*([}\]])/g, '$1');
    try {
      return JSON.parse(cleaned) as unknown;
    } catch {
      return null;
    }
  }
}

/**
 * Extracts a JSON object from model output, supporting fenced ```json blocks,
 * generic fences, bare JSON, and balanced braces surrounded by prose.
 */
export function extractFencedJson(rawText: string): unknown | null {
  const trimmed = rawText.trim();
  if (!trimmed) return null;

  const fenceMatches: Array<{ lang: string; body: string }> = [];
  const fenceRe = /```([a-zA-Z0-9_-]*)\s*([\s\S]*?)```/g;
  let match: RegExpExecArray | null;
  while ((match = fenceRe.exec(trimmed)) !== null) {
    fenceMatches.push({ lang: (match[1] ?? '').toLowerCase(), body: (match[2] ?? '').trim() });
  }
  fenceMatches.sort((a, b) => (b.lang === 'json' ? 1 : 0) - (a.lang === 'json' ? 1 : 0));

  for (const fence of fenceMatches) {
    const parsed = tryParseJson(fence.body);
    if (parsed !== null) return parsed;
  }

  const direct = tryParseJson(trimmed);
  if (direct !== null) return direct;

  const start = trimmed.indexOf('{');
  if (start !== -1) {
    let depth = 0;
    let inString = false;
    let escaped = false;
    for (let i = start; i < trimmed.length; i += 1) {
      const ch = trimmed[i];
      if (inString) {
        if (escaped) {
          escaped = false;
        } else if (ch === '\\') {
          escaped = true;
        } else if (ch === '"') {
          inString = false;
        }
        continue;
      }
      if (ch === '"') {
        inString = true;
      } else if (ch === '{') {
        depth += 1;
      } else if (ch === '}') {
        depth -= 1;
        if (depth === 0) {
          const slice = trimmed.slice(start, i + 1);
          const parsed = tryParseJson(slice);
          if (parsed !== null) return parsed;
          break;
        }
      }
    }

    const lastBrace = trimmed.lastIndexOf('}');
    if (lastBrace > start) {
      const parsed = tryParseJson(trimmed.slice(start, lastBrace + 1));
      if (parsed !== null) return parsed;
    }
  }

  return null;
}

export function buildWeatherPlanMessages(input: {
  readonly city: CityWeather;
  readonly units: UnitPrefs;
  readonly userPrompt: string;
}): readonly NimiLocalAppTextMessage[] {
  const { city, units } = input;
  const aqiTier = getAqiTier(city.aqi.aqi);
  const uvTier = getUvTier(city.uvIndex);

  const systemPrompt = [
    'You are Breezy Weather AI Outdoor & Weather Planner.',
    'Analyze the live meteorological data (24-hour forecast, 10-day trend, AQI, UV index, wind, pollen, golden hour, and alerts) for the requested outdoor activity or commute.',
    'Respond ONLY with valid JSON matching this exact schema:',
    '{"planTitle":"Concise plan title","bestWindow":"Specific dry time window with timezone/context","weatherSummary":"2-sentence forecast summary for the window","clothingLayers":["Base layer","Mid or outer layer"],"gearChecklist":["Practical gear item 1","Practical gear item 2"],"cautions":["Specific weather, UV, pollen, wind, or AQI caution"]}',
    'Rules:',
    '- Ground all timing, temperatures, wind, rain risk, and cautions in the provided city forecast.',
    '- Provide 2–4 clothingLayers, 3–5 gearChecklist items, and 1–3 concise cautions.',
  ].join('\n');

  const hourlySummary = city.hourly
    .slice(0, 12)
    .map(
      (h) =>
        `${h.hourLabel}: ${formatTemp(h.tempC, units.temp)}, rain ${h.precipProb}% (${h.precipMm}mm), wind ${formatWind(h.windKmh, units.wind)}, UV ${h.uvIndex}`,
    )
    .join('\n');

  const dailySummary = city.daily
    .slice(0, 5)
    .map(
      (d) =>
        `${d.dayLabel}: ${d.conditionLabel}, ${formatTemp(d.minTempC, units.temp)}–${formatTemp(d.maxTempC, units.temp)}, rain ${d.precipProb}%, UV max ${d.uvMax}`,
    )
    .join('\n');

  const alertsBlock =
    city.alerts.length > 0
      ? city.alerts.map((a) => `- [${a.severity.toUpperCase()}] ${a.title}: ${a.headline}`).join('\n')
      : '- None active';

  const userText = [
    `City: ${city.name}, ${city.region}, ${city.country} (${city.localTimeLabel})`,
    `Current: ${city.conditionLabel}, ${formatTemp(city.currentTempC, units.temp)} (feels like ${formatTemp(city.feelsLikeC, units.temp)}), humidity ${city.humidity}%, pressure ${formatPressure(city.pressureHpa, units.pressure)}`,
    `Wind: ${formatWind(city.windKmh, units.wind)} ${degreesToCompass(city.windDeg)} (gusts ${formatWind(city.windGustKmh, units.wind)})`,
    `AQI: ${city.aqi.aqi} (${aqiTier.level}) — PM2.5 ${city.aqi.pm25}, PM10 ${city.aqi.pm10}, O3 ${city.aqi.o3}, NO2 ${city.aqi.no2}`,
    `UV Index: ${city.uvIndex} (${uvTier.level})`,
    `Pollen: Tree ${getPollenLevelLabel(city.pollen.tree)}, Grass ${getPollenLevelLabel(city.pollen.grass)}, Weed ${getPollenLevelLabel(city.pollen.weed)}, Mold ${getPollenLevelLabel(city.pollen.mold)} (${city.pollen.dominantSource})`,
    `Astronomy: Sunrise ${city.astronomy.sunriseTime}, Sunset ${city.astronomy.sunsetTime}, Evening Golden Hour ${city.astronomy.goldenHourEvening}, Moon ${city.astronomy.moonPhaseName} (${city.astronomy.moonIllumination}%)`,
    '',
    'Active Alerts:',
    alertsBlock,
    '',
    'Next 12 Hours:',
    hourlySummary,
    '',
    'Next 5 Days:',
    dailySummary,
    '',
    `Outdoor Plan Request: ${input.userPrompt.trim() || SAMPLE_PLANNER_PROMPT}`,
  ].join('\n');

  return [
    { role: 'system', text: systemPrompt },
    { role: 'user', text: userText },
  ];
}

function normalizeStringList(raw: unknown, maxItems: number): string[] {
  if (!Array.isArray(raw)) return [];
  return raw
    .filter((entry): entry is string => typeof entry === 'string' && entry.trim().length > 0)
    .map((entry) => entry.trim())
    .slice(0, maxItems);
}

export function parseWeatherPlanResponse(
  rawModelOutput: string,
  city: Pick<CityWeather, 'name' | 'conditionLabel' | 'astronomy'>,
): WeatherPlanDraft | null {
  const parsed = extractFencedJson(rawModelOutput);

  if (parsed && typeof parsed === 'object' && !Array.isArray(parsed)) {
    const obj = parsed as Record<string, unknown>;
    const planTitle =
      typeof obj.planTitle === 'string' && obj.planTitle.trim()
        ? obj.planTitle.trim()
        : `${city.name} Outdoor Weather Plan`;
    const bestWindow =
      typeof obj.bestWindow === 'string' && obj.bestWindow.trim()
        ? obj.bestWindow.trim()
        : `Golden Hour (${city.astronomy.goldenHourEvening})`;
    const weatherSummary =
      typeof obj.weatherSummary === 'string' && obj.weatherSummary.trim()
        ? obj.weatherSummary.trim()
        : `${city.conditionLabel} conditions expected across the planned window in ${city.name}.`;

    const clothingLayers = normalizeStringList(
      obj.clothingLayers ?? obj.clothing ?? obj.layers,
      6,
    );
    const gearChecklist = normalizeStringList(
      obj.gearChecklist ?? obj.gear ?? obj.checklist,
      8,
    );
    const cautions = normalizeStringList(obj.cautions ?? obj.warnings ?? obj.advisories, 5);

    return {
      planTitle,
      bestWindow,
      weatherSummary,
      clothingLayers:
        clothingLayers.length > 0 ? clothingLayers : ['Breathable base layer', 'Light outer shell'],
      gearChecklist:
        gearChecklist.length > 0 ? gearChecklist : ['Refillable water bottle', 'Weather-ready footwear'],
      cautions:
        cautions.length > 0
          ? cautions
          : ['Recheck hourly wind and rain progression shortly before departure.'],
      rawText: rawModelOutput.trim(),
    };
  }

  // Fallback parser for clean non-JSON prose output
  const trimmed = rawModelOutput.trim();
  if (!trimmed) return null;

  const lines = trimmed
    .split(/\r?\n/)
    .map((line) => line.trim())
    .filter(Boolean);
  const bullets = lines
    .filter((line) => /^[-•*\d.]+\s+/.test(line))
    .map((line) => line.replace(/^[-•*\d.]+\s+/, '').trim());
  const firstProse =
    lines.find((line) => !/^[-•*#\d]/.test(line) && line.length > 18) ??
    lines[0] ??
    `${city.name} outdoor guidance.`;

  return {
    planTitle: `${city.name} Outdoor Plan`,
    bestWindow: `Golden Hour (${city.astronomy.goldenHourEvening})`,
    weatherSummary: firstProse,
    clothingLayers:
      bullets.slice(0, 2).length > 0
        ? bullets.slice(0, 2)
        : ['Adaptable breathable base layer', 'Packable wind shell'],
    gearChecklist:
      bullets.slice(2, 5).length > 0
        ? bullets.slice(2, 5)
        : ['Sunglasses', 'Compact umbrella', 'Water bottle'],
    cautions: ['Generated from free-form text; confirm local alerts before heading out.'],
    rawText: trimmed,
  };
}

export async function streamWeatherPlan(input: {
  readonly city: CityWeather;
  readonly units: UnitPrefs;
  readonly userPrompt: string;
  readonly signal?: AbortSignal;
  readonly onDelta?: (delta: string, accumulated: string) => void;
  readonly requireRuntimeFn?: RequireRuntimeFn;
}): Promise<PlannerStreamResult> {
  const guardFn = input.requireRuntimeFn ?? guardNimiRuntime;
  const guard = await guardFn({
    feature: 'AI Weather Planner',
    slotId: WEATHER_PLANNER_SLOT_ID,
    ...(input.signal ? { signal: input.signal } : {}),
  });

  if (isNimiConnectionRequiredResult(guard) || !guard.ok) {
    return { status: 'connection-required', blocked: guard };
  }

  const scope = guard.scope;
  if (scope.signal.aborted || input.signal?.aborted) {
    return { status: 'cancelled', partialText: '' };
  }

  let cancelled = false;
  let streamCancel: (() => Promise<void>) | null = null;
  const triggerCancel = () => {
    if (cancelled) return;
    cancelled = true;
    void streamCancel?.().catch(() => undefined);
  };

  const unregister = registerActiveNimiOperation(triggerCancel);
  const onAbort = () => triggerCancel();
  input.signal?.addEventListener('abort', onAbort, { once: true });
  scope.signal.addEventListener('abort', onAbort, { once: true });

  let accumulated = '';
  let sawTerminal = false;

  try {
    const turnInput: NimiLocalAppTextTurnInput = {
      selection: { slotId: WEATHER_PLANNER_SLOT_ID },
      messages: [
        ...buildWeatherPlanMessages({
          city: input.city,
          units: input.units,
          userPrompt: input.userPrompt,
        }),
      ],
      temperature: 0.3,
      maxTokens: PLANNER_MAX_TOKENS,
    };

    const stream = await scope.client.ai.text.streamTurn(turnInput);
    streamCancel = () => stream.cancel();

    if (cancelled || scope.signal.aborted || input.signal?.aborted) {
      await stream.cancel().catch(() => undefined);
      return { status: 'cancelled', partialText: accumulated };
    }

    for await (const event of stream as AsyncIterable<NimiLocalAppTextTurnEvent>) {
      if (cancelled || scope.signal.aborted || input.signal?.aborted) {
        await stream.cancel().catch(() => undefined);
        return { status: 'cancelled', partialText: accumulated };
      }

      if (event.type === 'delta' && event.text) {
        accumulated += event.text;
        input.onDelta?.(event.text, accumulated);
      } else if (event.type === 'completed') {
        sawTerminal = true;
        break;
      } else if (event.type === 'failed') {
        sawTerminal = true;
        const message = event.actionHint
          ? `${event.reasonCode}: ${event.actionHint}`
          : `Weather planner failed (${event.reasonCode || 'unknown'})`;
        return { status: 'failed', message, partialText: accumulated };
      }
    }

    if (!sawTerminal && cancelled) {
      return { status: 'cancelled', partialText: accumulated };
    }

    const parsed = parseWeatherPlanResponse(accumulated, input.city);
    if (!parsed) {
      return {
        status: 'failed',
        message: 'Could not extract a structured weather plan from the model response.',
        partialText: accumulated,
      };
    }

    return { status: 'completed', data: parsed };
  } catch (error) {
    if (cancelled || scope.signal.aborted || input.signal?.aborted) {
      return { status: 'cancelled', partialText: accumulated };
    }
    if (isNimiConnectionRequiredResult(error)) {
      return { status: 'connection-required', blocked: error };
    }
    return {
      status: 'failed',
      message: error instanceof Error ? error.message : String(error),
      partialText: accumulated,
    };
  } finally {
    unregister();
    input.signal?.removeEventListener('abort', onAbort);
    scope.signal.removeEventListener('abort', onAbort);
  }
}
