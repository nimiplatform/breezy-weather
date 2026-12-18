import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { cleanup, fireEvent, render, screen, waitFor } from '@testing-library/react';
import type { NimiLocalAppTextTurnEvent } from '@nimiplatform/sdk/app';
import App from '@/App';
import { BREEZY_STORAGE_KEY } from '@/core/weather';
import {
  getActiveNimiOperationCount,
  registerActiveNimiOperation,
  setRequireRuntimeOverride,
  type RequireRuntimeFn,
} from '@/nimi/runtime';

describe('Breezy Weather App UI, AI Weather Planner & Transient-Disconnect Retention', () => {
  let shellEl: HTMLElement;

  beforeEach(() => {
    window.localStorage.clear();
    shellEl = document.createElement('nimi-shell');
    shellEl.setAttribute('app-id', 'io.github.nimiplatform.breezy-weather');
    document.body.appendChild(shellEl);
  });

  afterEach(() => {
    cleanup();
    setRequireRuntimeOverride(null);
    shellEl.remove();
  });

  it('opens immediately with zero login wall, renders signature SVGs, and mounts no model pill outside drawer', () => {
    render(<App />);

    expect(screen.getByTestId('bw-hourly-svg')).toBeInTheDocument();
    expect(screen.getByTestId('bw-sun-arc-svg')).toBeInTheDocument();
    expect(screen.getByTestId('bw-plan-count')).toHaveTextContent('1 plan');
    expect(screen.getByTestId('bw-open-ai-btn')).toBeInTheDocument();

    // Zero-intrusion contract: no <nimi-model-pill> mounted until drawer opens
    expect(document.querySelector('nimi-model-pill')).toBeNull();
    expect(screen.queryByTestId('bw-ai-drawer')).toBeNull();
  });

  it('switches across cities with dynamic sky themes and toggles measurement units', () => {
    const { container } = render(<App />);

    expect(container.firstChild).toHaveClass('bw-sky-clear-day');

    fireEvent.click(screen.getByRole('button', { name: /^Reykjavik/i }));
    expect(container.firstChild).toHaveClass('bw-sky-clear-night');
    expect(screen.getByText('Crisp Aurora Sky')).toBeInTheDocument();

    fireEvent.click(screen.getByRole('button', { name: /^Zurich/i }));
    expect(container.firstChild).toHaveClass('bw-sky-rain');

    const tempUnitBtn = screen.getByRole('button', { name: 'Switch temperature unit' });
    expect(tempUnitBtn).toHaveTextContent('°C');
    fireEvent.click(tempUnitBtn);
    expect(tempUnitBtn).toHaveTextContent('°F');
  });

  it('opens AI Weather Planner drawer, loads sample, streams plan, and saves to city notes incrementing bw-plan-count', async () => {
    const controller = new AbortController();
    const mockRequire: RequireRuntimeFn = vi.fn(async () => ({
      ok: true as const,
      scope: {
        signal: controller.signal,
        client: {
          ai: {
            text: {
              streamTurn: vi.fn(async () => ({
                cancel: vi.fn(async () => undefined),
                async *[Symbol.asyncIterator]() {
                  yield {
                    type: 'delta',
                    text: [
                      '```json',
                      JSON.stringify({
                        planTitle: 'Tokyo Golden-Hour Photo Walk & Coffee',
                        bestWindow: '17:15 – 19:15 JST (Dry Golden Hour)',
                        weatherSummary:
                          'Clear dry sky cooling from 21°C to 17°C with light 12 km/h SE breeze and 0% rain.',
                        clothingLayers: [
                          'Breathable cotton base shirt',
                          'Light unlined overshirt for sunset breeze',
                        ],
                        gearChecklist: [
                          '35mm lens & microfiber cloth',
                          'Polarized sunglasses for cedar pollen',
                          'Collapsible travel coffee cup',
                        ],
                        cautions: ['Elevated cedar pollen near parklands before 17:00.'],
                      }),
                      '```',
                    ].join('\n'),
                  } as NimiLocalAppTextTurnEvent;
                  yield { type: 'completed' } as NimiLocalAppTextTurnEvent;
                },
              })),
            },
          },
        },
      } as never,
    }));
    setRequireRuntimeOverride(mockRequire);

    render(<App />);
    expect(screen.getByTestId('bw-plan-count')).toHaveTextContent('1 plan');

    fireEvent.click(screen.getByTestId('bw-open-ai-btn'));
    const drawer = screen.getByTestId('bw-ai-drawer');
    expect(drawer).toBeInTheDocument();

    const pill = drawer.querySelector('nimi-model-pill');
    expect(pill).not.toBeNull();
    expect(pill?.getAttribute('slot-id')).toBe('weather_planner');

    fireEvent.click(screen.getByTestId('bw-ai-sample-btn'));
    const input = screen.getByTestId('bw-ai-input') as HTMLTextAreaElement;
    expect(input.value).toContain('sunset photography walk');

    fireEvent.click(screen.getByTestId('bw-ai-generate-btn'));

    const saveBtn = await screen.findByTestId('bw-ai-save-btn');
    fireEvent.click(saveBtn);

    expect(screen.getByTestId('bw-plan-count')).toHaveTextContent('2 plans');
    expect(saveBtn).toHaveTextContent('Saved to City Notes');
    expect(screen.getAllByText('Tokyo Golden-Hour Photo Walk & Coffee').length).toBeGreaterThanOrEqual(
      1,
    );

    const persisted = JSON.parse(window.localStorage.getItem(BREEZY_STORAGE_KEY) || '{}') as {
      savedPlans: Array<{ planTitle: string; cityId: string }>;
    };
    expect(persisted.savedPlans).toHaveLength(2);
    expect(persisted.savedPlans[0].planTitle).toBe('Tokyo Golden-Hour Photo Walk & Coffee');
  });

  it('displays bw-ai-error when AI planning fails with a runtime error', async () => {
    const controller = new AbortController();
    const mockRequire: RequireRuntimeFn = vi.fn(async () => ({
      ok: true as const,
      scope: {
        signal: controller.signal,
        client: {
          ai: {
            text: {
              streamTurn: vi.fn(async () => ({
                cancel: vi.fn(async () => undefined),
                async *[Symbol.asyncIterator]() {
                  yield {
                    type: 'failed',
                    reasonCode: 'MODEL_BUSY',
                    actionHint: 'Retry in a few moments.',
                  } as NimiLocalAppTextTurnEvent;
                },
              })),
            },
          },
        },
      } as never,
    }));
    setRequireRuntimeOverride(mockRequire);

    render(<App />);
    fireEvent.click(screen.getByTestId('bw-open-ai-btn'));
    fireEvent.click(screen.getByTestId('bw-ai-generate-btn'));

    await waitFor(() => {
      expect(screen.getByTestId('bw-ai-error')).toHaveTextContent('MODEL_BUSY');
    });
  });

  it('retains local cities, units, checklists, and saved plans on transient disconnect while cancelling active Nimi ops', async () => {
    render(<App />);

    // Mutate local state: switch to San Francisco, toggle to °F, add a custom packing item
    fireEvent.click(screen.getByRole('button', { name: /^San Francisco/i }));
    const tempBtn = screen.getByRole('button', { name: 'Switch temperature unit' });
    fireEvent.click(tempBtn);
    expect(tempBtn).toHaveTextContent('°F');

    const checklistInput = screen.getByLabelText('New packing checklist item');
    fireEvent.change(checklistInput, { target: { value: 'Fog-proof lens hood' } });
    fireEvent.click(screen.getByRole('button', { name: /^Add$/i }));
    expect(screen.getByText('Fog-proof lens hood')).toBeInTheDocument();

    const cancelSpy = vi.fn();
    registerActiveNimiOperation(cancelSpy);
    expect(getActiveNimiOperationCount()).toBe(1);

    // Emit transient disconnect from sibling <nimi-shell>
    shellEl.dispatchEvent(
      new CustomEvent('nimi:scope-change', {
        detail: { scope: null, retained: true, reason: 'transient-disconnect' },
      }),
    );

    await waitFor(() => {
      expect(cancelSpy).toHaveBeenCalledTimes(1);
    });
    expect(getActiveNimiOperationCount()).toBe(0);

    // Verify ALL local weather state remained intact
    expect(tempBtn).toHaveTextContent('°F');
    expect(screen.getByText('Coastal Marine Layer')).toBeInTheDocument();
    expect(screen.getByText('Fog-proof lens hood')).toBeInTheDocument();
    expect(screen.getByTestId('bw-plan-count')).toHaveTextContent('1 plan');
  });
});
