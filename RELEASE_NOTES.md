# Release Notes — Breezy Weather (Open-Meteo) 0.1.0

- Delivered Breezy Weather (Nimi Open-Meteo Edition, LGPL-3.0-only, distinct from the official Android Breezy Weather app) for Nimi Managed Web and Hosted Web carriers with keyless Open-Meteo geocoding, live 24-hour and 7-day forecasts, air quality (US EPA AQI, PM2.5/PM10, O3, NO2, SO2, CO) and regional pollen feeds, wind/pressure/visibility/dew-point metrics, and sunrise/sunset astronomy.
- Enforced honest meteorological telemetry with visible UTC sync timestamps, explicit unavailable states for uncovered regions or offline cities, JSON/CSV weather archive export and import, packing checklists, and the read-only `forecast.v1` cross-app provider serving live Open-Meteo readings only.
- Adopted Nimi App Shell 0.28.0, SDK 0.27.1, and App Tools 0.18.1 with per-view local storage isolation, canonical session revocation handling, and the on-demand AI Outdoor & Weather Planner (`weather_planner`).
