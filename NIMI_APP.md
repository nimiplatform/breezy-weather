# Breezy Weather (Open-Meteo Edition)

> **Origin & License Notice (`LICENSE_ADDITIONAL`)**: This Nimi application is an independent, modified Desktop and Web weather client inspired by the open-source Breezy Weather project (LGPL-3.0-only). It is distinct from the official Android Breezy Weather application, makes no claim to upstream trademarks or logos, and fetches live open meteorological data directly from Open-Meteo.

## What You Can Do

- **Live Open-Meteo Forecasts**: Fetch real-time current conditions, 24-hour temperature and precipitation curves, 7-day min/max ranges, wind direction/gusts, surface pressure, visibility, dew point, and sunrise/sunset astronomy directly from `api.open-meteo.com` (keyless, zero tracking).
- **Live Air Quality & Pollen**: Fetch live US EPA AQI, PM2.5, PM10, Ozone (O3), NO2, SO2, CO, and regional pollen concentrations from `air-quality-api.open-meteo.com` (explicitly marking pollen unavailable in regions not covered by Open-Meteo pollen feeds).
- **Global City Search (Open-Meteo Geocoding)**: Search and save any city worldwide via `geocoding-api.open-meteo.com`, or add custom latitude/longitude coordinates.
- **Honest Timestamps & Offline Clarity**: Every observation displays its exact `Open-Meteo` data source and UTC sync timestamp (`lastSyncedIso`). Unfetched or offline locations never display fabricated or synthetic weather numbers.
- **Exportable Weather Logs & Outdoor Planning**: Export and import JSON snapshots or CSV weather logs, maintain personal packing checklists, and optionally invoke the on-demand **AI Outdoor & Weather Planner** (`weather_planner`, `text.generate`) through Nimi Runtime to create dry-window schedules grounded in live forecasts.

## First Steps

1. Open the app — your active saved location automatically fetches live telemetry from Open-Meteo.
2. Use **Add Location** to search for your city via Open-Meteo Geocoding or enter custom coordinates.
3. Click **Sync Open-Meteo** anytime to refresh the active location and inspect the updated UTC timestamp.
4. Open **AI Planner** on demand to generate a clothing and gear plan for a live-synced city.

## Data Handling & Network

- **Direct External Network**: Requests go directly from your browser/desktop view to `api.open-meteo.com`, `air-quality-api.open-meteo.com`, and `geocoding-api.open-meteo.com`. No API key, account, or analytics telemetry is required.
- **Local Storage**: Saved city coordinates, cached Open-Meteo observations, unit preferences, packing checklists, and saved trip plans are stored locally in your browser/app profile and preserved across transient Nimi disconnects.
- **Cross-App Forecast Provider (`forecast.v1`)**: Only serves verified live Open-Meteo observations (`dataSource === 'open-meteo'`) with their sync timestamp; never serves synthetic or offline placeholder readings.

## Limitations & Help

- Severe weather advisories shown in the app are threshold-based notices derived from live Open-Meteo telemetry (thunderstorm WMO codes, high wind gusts, high UV, or elevated AQI) and do not replace official national meteorological agency alerts.
- Report issues at [Nimi Issues](https://github.com/nimiplatform/nimi/issues).
