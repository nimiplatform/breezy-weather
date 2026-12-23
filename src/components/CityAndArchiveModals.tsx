import { useState } from 'react';
import { Download, Loader2, MapPin, Plus, Search, Upload, X } from 'lucide-react';
import {
  createSavedLocation,
  exportStateAsJson,
  exportWeatherLogAsCsv,
  importStateFromJson,
  importWeatherLogFromCsv,
  searchOpenMeteoLocations,
} from '@/core/weather';
import type { BreezyWeatherState, CityWeather, GeocodingLocationResult } from '@/core/types';

interface AddCityModalProps {
  readonly existingIds: readonly string[];
  readonly onAddCity: (city: CityWeather) => void;
  readonly onClose: () => void;
}

export function AddCityModal({ existingIds, onAddCity, onClose }: AddCityModalProps) {
  const [searchQuery, setSearchQuery] = useState('');
  const [searching, setSearching] = useState(false);
  const [searchError, setSearchError] = useState<string | null>(null);
  const [results, setResults] = useState<GeocodingLocationResult[]>([]);

  const [name, setName] = useState('');
  const [region, setRegion] = useState('');
  const [country, setCountry] = useState('');
  const [latitude, setLatitude] = useState('');
  const [longitude, setLongitude] = useState('');
  const [error, setError] = useState<string | null>(null);

  const handleGeocodeSearch = async (e: React.FormEvent) => {
    e.preventDefault();
    const trimmed = searchQuery.trim();
    if (trimmed.length < 2) {
      setSearchError('Enter at least 2 characters to search Open-Meteo Geocoding.');
      return;
    }
    setSearching(true);
    setSearchError(null);
    try {
      const found = await searchOpenMeteoLocations(trimmed);
      setResults(found);
      if (found.length === 0) {
        setSearchError(`No locations matched "${trimmed}" in Open-Meteo Geocoding.`);
      }
    } catch (err) {
      setSearchError(
        err instanceof Error ? err.message : 'Unable to reach Open-Meteo Geocoding API.',
      );
    } finally {
      setSearching(false);
    }
  };

  const handlePickGeocode = (loc: GeocodingLocationResult) => {
    const city = createSavedLocation({
      name: loc.name,
      region: loc.region,
      country: loc.country,
      latitude: loc.latitude,
      longitude: loc.longitude,
      timezone: loc.timezone,
    });
    if (existingIds.includes(city.id)) {
      setSearchError(`${loc.name} is already in your saved locations.`);
      return;
    }
    onAddCity(city);
    onClose();
  };

  const handleManualSubmit = (e: React.FormEvent) => {
    e.preventDefault();
    const trimmed = name.trim();
    if (!trimmed) {
      setError('Enter a city or station name.');
      return;
    }
    const lat = Number.parseFloat(latitude);
    const lon = Number.parseFloat(longitude);
    if (!Number.isFinite(lat) || lat < -90 || lat > 90 || !Number.isFinite(lon) || lon < -180 || lon > 180) {
      setError('Enter valid coordinates (latitude -90..90, longitude -180..180).');
      return;
    }
    const city = createSavedLocation({
      name: trimmed,
      region,
      country,
      latitude: lat,
      longitude: lon,
    });
    onAddCity(city);
    onClose();
  };

  return (
    <div
      role="dialog"
      aria-modal="true"
      aria-label="Add Weather Location"
      className="fixed inset-0 z-40 flex items-center justify-center bg-slate-950/50 p-4 backdrop-blur-sm"
    >
      <div className="max-h-[90vh] w-full max-w-lg overflow-y-auto rounded-3xl border border-[var(--bw-drawer-border)] bg-[var(--bw-drawer-bg)] p-5 text-[var(--bw-text)] shadow-2xl">
        <div className="flex items-center justify-between">
          <div className="flex items-center gap-2">
            <MapPin className="h-4 w-4 text-[var(--bw-accent)]" />
            <h2 className="text-sm font-bold">Add Location (Open-Meteo Geocoding)</h2>
          </div>
          <button
            type="button"
            onClick={onClose}
            aria-label="Close add location dialog"
            className="rounded-lg p-1 text-[var(--bw-text-muted)] hover:bg-slate-500/15"
          >
            <X className="h-4 w-4" />
          </button>
        </div>

        <p className="mt-1 text-xs text-[var(--bw-text-muted)]">
          Search worldwide locations via keyless Open-Meteo Geocoding, or enter manual station
          coordinates. Live weather is fetched immediately from Open-Meteo once added.
        </p>

        <form onSubmit={(e) => void handleGeocodeSearch(e)} className="mt-3 flex gap-2">
          <input
            type="text"
            aria-label="Search city via Open-Meteo Geocoding"
            value={searchQuery}
            onChange={(e) => setSearchQuery(e.target.value)}
            placeholder="Search any city (e.g., Tokyo, Zurich, Buenos Aires)…"
            className="flex-1 rounded-xl border border-[var(--bw-drawer-border)] bg-slate-500/5 px-3 py-2 text-xs outline-none focus:border-[var(--bw-accent)]"
          />
          <button
            type="submit"
            disabled={searching}
            className="inline-flex items-center gap-1.5 rounded-xl bg-[var(--bw-accent)] px-3.5 py-2 text-xs font-semibold text-white hover:bg-[var(--bw-accent-strong)] disabled:opacity-50"
          >
            {searching ? <Loader2 className="h-3.5 w-3.5 animate-spin" /> : <Search className="h-3.5 w-3.5" />}
            <span>Search</span>
          </button>
        </form>

        {searchError && (
          <p className="mt-2 text-xs text-rose-600 dark:text-rose-300">{searchError}</p>
        )}

        {results.length > 0 && (
          <ul className="mt-3 divide-y divide-[var(--bw-drawer-border)] rounded-2xl border border-[var(--bw-drawer-border)] bg-slate-500/5">
            {results.map((loc) => (
              <li key={`${loc.id}-${loc.latitude}-${loc.longitude}`}>
                <button
                  type="button"
                  onClick={() => handlePickGeocode(loc)}
                  className="flex w-full items-center justify-between gap-2 px-3 py-2 text-left text-xs transition hover:bg-[var(--bw-accent-soft)]"
                >
                  <div>
                    <div className="font-semibold text-[var(--bw-text)]">{loc.name}</div>
                    <div className="text-[11px] text-[var(--bw-text-muted)]">
                      {[loc.region, loc.country].filter(Boolean).join(', ')} · {loc.latitude}°,{' '}
                      {loc.longitude}°
                    </div>
                  </div>
                  <span className="rounded-lg bg-[var(--bw-accent-soft)] px-2 py-0.5 text-[11px] font-semibold text-[var(--bw-accent-strong)]">
                    Add
                  </span>
                </button>
              </li>
            ))}
          </ul>
        )}

        <div className="my-4 border-t border-[var(--bw-drawer-border)] pt-3">
          <h3 className="text-xs font-semibold text-[var(--bw-text-secondary)]">
            Or Add by Coordinates
          </h3>
          <form onSubmit={handleManualSubmit} className="mt-2.5 space-y-2.5">
            <div>
              <label htmlFor="bw-city-name" className="text-xs font-semibold text-[var(--bw-text-secondary)]">
                Location Name
              </label>
              <input
                id="bw-city-name"
                type="text"
                value={name}
                onChange={(e) => setName(e.target.value)}
                placeholder="e.g., Paris, Melbourne, Taipei"
                className="mt-1 w-full rounded-xl border border-[var(--bw-drawer-border)] bg-slate-500/5 px-3 py-2 text-xs outline-none focus:border-[var(--bw-accent)]"
              />
            </div>

            <div className="grid grid-cols-2 gap-2.5">
              <div>
                <label htmlFor="bw-city-region" className="text-xs font-semibold text-[var(--bw-text-secondary)]">
                  Region / State
                </label>
                <input
                  id="bw-city-region"
                  type="text"
                  value={region}
                  onChange={(e) => setRegion(e.target.value)}
                  placeholder="Optional"
                  className="mt-1 w-full rounded-xl border border-[var(--bw-drawer-border)] bg-slate-500/5 px-3 py-2 text-xs outline-none focus:border-[var(--bw-accent)]"
                />
              </div>
              <div>
                <label htmlFor="bw-city-country" className="text-xs font-semibold text-[var(--bw-text-secondary)]">
                  Country
                </label>
                <input
                  id="bw-city-country"
                  type="text"
                  value={country}
                  onChange={(e) => setCountry(e.target.value)}
                  placeholder="Optional"
                  className="mt-1 w-full rounded-xl border border-[var(--bw-drawer-border)] bg-slate-500/5 px-3 py-2 text-xs outline-none focus:border-[var(--bw-accent)]"
                />
              </div>
            </div>

            <div className="grid grid-cols-2 gap-2.5">
              <div>
                <label htmlFor="bw-city-lat" className="text-xs font-semibold text-[var(--bw-text-secondary)]">
                  Latitude
                </label>
                <input
                  id="bw-city-lat"
                  type="text"
                  value={latitude}
                  onChange={(e) => setLatitude(e.target.value)}
                  placeholder="48.8566"
                  className="bw-tabular mt-1 w-full rounded-xl border border-[var(--bw-drawer-border)] bg-slate-500/5 px-3 py-2 text-xs outline-none focus:border-[var(--bw-accent)]"
                />
              </div>
              <div>
                <label htmlFor="bw-city-lon" className="text-xs font-semibold text-[var(--bw-text-secondary)]">
                  Longitude
                </label>
                <input
                  id="bw-city-lon"
                  type="text"
                  value={longitude}
                  onChange={(e) => setLongitude(e.target.value)}
                  placeholder="2.3522"
                  className="bw-tabular mt-1 w-full rounded-xl border border-[var(--bw-drawer-border)] bg-slate-500/5 px-3 py-2 text-xs outline-none focus:border-[var(--bw-accent)]"
                />
              </div>
            </div>

            {error && <p className="text-xs text-rose-600 dark:text-rose-300">{error}</p>}

            <div className="flex justify-end gap-2 pt-1">
              <button
                type="button"
                onClick={onClose}
                className="rounded-xl border border-[var(--bw-drawer-border)] px-3.5 py-2 text-xs font-semibold text-[var(--bw-text-secondary)]"
              >
                Cancel
              </button>
              <button
                type="submit"
                className="inline-flex items-center gap-1 rounded-xl bg-[var(--bw-accent)] px-4 py-2 text-xs font-semibold text-white hover:bg-[var(--bw-accent-strong)]"
              >
                <Plus className="h-3.5 w-3.5" />
                <span>Add Coordinates</span>
              </button>
            </div>
          </form>
        </div>
      </div>
    </div>
  );
}

interface ArchiveModalProps {
  readonly state: BreezyWeatherState;
  readonly activeCity: CityWeather;
  readonly onImportState: (next: BreezyWeatherState) => void;
  readonly onImportCsvNotice: (message: string) => void;
  readonly onClose: () => void;
}

function triggerDownload(filename: string, content: string, mimeType: string) {
  const blob = new Blob([content], { type: mimeType });
  const url = URL.createObjectURL(blob);
  const anchor = document.createElement('a');
  anchor.href = url;
  anchor.download = filename;
  anchor.click();
  URL.revokeObjectURL(url);
}

export function ArchiveModal({
  state,
  activeCity,
  onImportState,
  onImportCsvNotice,
  onClose,
}: ArchiveModalProps) {
  const [importText, setImportText] = useState('');
  const [statusMessage, setStatusMessage] = useState<string | null>(null);
  const [errorMessage, setErrorMessage] = useState<string | null>(null);

  const handleExportJson = () => {
    triggerDownload(
      `breezy-weather-open-meteo-${new Date().toISOString().slice(0, 10)}.json`,
      exportStateAsJson(state),
      'application/json;charset=utf-8',
    );
    setStatusMessage('Exported saved locations and cached Open-Meteo observations as JSON.');
    setErrorMessage(null);
  };

  const handleExportCsv = () => {
    try {
      const slug = activeCity.name.toLowerCase().replace(/[^a-z0-9]+/g, '-');
      triggerDownload(
        `breezy-weather-${slug}-open-meteo.csv`,
        exportWeatherLogAsCsv(activeCity, state.units),
        'text/csv;charset=utf-8',
      );
      setStatusMessage(`Exported ${activeCity.name} live Open-Meteo 24h + 7-day log as CSV.`);
      setErrorMessage(null);
    } catch (err) {
      setErrorMessage(err instanceof Error ? err.message : 'Unable to export CSV.');
    }
  };

  const handleImport = () => {
    const trimmed = importText.trim();
    if (!trimmed) {
      setErrorMessage('Paste a JSON snapshot or CSV weather log first.');
      return;
    }
    setErrorMessage(null);
    try {
      if (trimmed.startsWith('{')) {
        const nextState = importStateFromJson(trimmed);
        onImportState(nextState);
        setStatusMessage(
          `Restored ${nextState.cities.length} saved locations and ${nextState.savedPlans.length} saved plans.`,
        );
      } else {
        const parsed = importWeatherLogFromCsv(trimmed);
        onImportCsvNotice(parsed.summaryText);
        setStatusMessage(parsed.summaryText);
      }
    } catch (err) {
      setErrorMessage(err instanceof Error ? err.message : 'Failed to parse archive.');
    }
  };

  return (
    <div
      role="dialog"
      aria-modal="true"
      aria-label="Export and Import Weather Logs"
      className="fixed inset-0 z-40 flex items-center justify-center bg-slate-950/50 p-4 backdrop-blur-sm"
    >
      <div className="w-full max-w-lg rounded-3xl border border-[var(--bw-drawer-border)] bg-[var(--bw-drawer-bg)] p-5 text-[var(--bw-text)] shadow-2xl">
        <div className="flex items-center justify-between">
          <h2 className="text-sm font-bold">Weather Logs — JSON &amp; CSV Export / Import</h2>
          <button
            type="button"
            onClick={onClose}
            aria-label="Close export and import dialog"
            className="rounded-lg p-1 text-[var(--bw-text-muted)] hover:bg-slate-500/15"
          >
            <X className="h-4 w-4" />
          </button>
        </div>

        <div className="mt-4 grid grid-cols-1 gap-2 sm:grid-cols-2">
          <button
            type="button"
            onClick={handleExportJson}
            className="inline-flex items-center justify-center gap-1.5 rounded-xl bg-[var(--bw-accent)] px-3.5 py-2.5 text-xs font-semibold text-white hover:bg-[var(--bw-accent-strong)]"
          >
            <Download className="h-3.5 w-3.5" />
            <span>Export Snapshot (JSON)</span>
          </button>
          <button
            type="button"
            disabled={!activeCity.observation}
            onClick={handleExportCsv}
            className="inline-flex items-center justify-center gap-1.5 rounded-xl border border-[var(--bw-drawer-border)] px-3.5 py-2.5 text-xs font-semibold text-[var(--bw-text)] hover:bg-slate-500/10 disabled:opacity-45"
          >
            <Download className="h-3.5 w-3.5" />
            <span>Export {activeCity.name} (CSV)</span>
          </button>
        </div>

        <div className="mt-4">
          <label
            htmlFor="bw-import-textarea"
            className="text-xs font-semibold text-[var(--bw-text-secondary)]"
          >
            Paste JSON Snapshot or CSV Weather Log to Import
          </label>
          <textarea
            id="bw-import-textarea"
            rows={5}
            value={importText}
            onChange={(e) => setImportText(e.target.value)}
            placeholder="Paste exported JSON snapshot or CSV rows here…"
            className="mt-1.5 w-full rounded-2xl border border-[var(--bw-drawer-border)] bg-slate-500/5 p-3 font-mono text-[11px] outline-none focus:border-[var(--bw-accent)]"
          />
        </div>

        {statusMessage && (
          <p className="mt-2 rounded-xl bg-emerald-500/15 px-3 py-2 text-xs text-emerald-700 dark:text-emerald-200">
            {statusMessage}
          </p>
        )}
        {errorMessage && (
          <p className="mt-2 rounded-xl bg-rose-500/15 px-3 py-2 text-xs text-rose-700 dark:text-rose-200">
            {errorMessage}
          </p>
        )}

        <div className="mt-4 flex justify-end gap-2">
          <button
            type="button"
            onClick={onClose}
            className="rounded-xl border border-[var(--bw-drawer-border)] px-3.5 py-2 text-xs font-semibold text-[var(--bw-text-secondary)]"
          >
            Done
          </button>
          <button
            type="button"
            onClick={handleImport}
            className="inline-flex items-center gap-1.5 rounded-xl bg-emerald-600 px-4 py-2 text-xs font-semibold text-white hover:bg-emerald-700"
          >
            <Upload className="h-3.5 w-3.5" />
            <span>Import Archive</span>
          </button>
        </div>
      </div>
    </div>
  );
}
