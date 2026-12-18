# Breezy Weather

Explore multi-city forecasts, interactive 24-hour temperature and precipitation splines, 10-day range bars, air quality, UV, pollen, wind compass, and sun-moon horizon astronomy in a serene local-first weather observatory—with optional live Open-Meteo updates and an on-demand AI Outdoor & Weather Planner.

## What you can do today

- **Browse five ready-to-use cities immediately offline**: Launch directly into *Tokyo*, *San Francisco*, *Zurich*, *Reykjavik*, and *Shanghai*, each paired with a dynamic atmospheric sky theme that responds to Clear Day, Partly Cloudy, Cloudy, Rain, and Clear Night conditions in automatic Light or Dark mode.
- **Add custom locations and optionally refresh from Open-Meteo**: Add any custom city by name and coordinates (or pick from built-in global presets) with an instant deterministic offline dataset. Whenever you want live meteorological readings, click **Sync Open-Meteo** to pull current conditions, 24-hour and 10-day forecasts, and air quality directly from the public zero-key Open-Meteo API—with zero errors if you stay offline.
- **Inspect Breezy signature meteorological visualizations**:
  - **24-Hour Temperature & Precipitation Curve**: Smooth SVG spline paired with hourly rain-probability bars and click-to-inspect hour telemetry.
  - **10-Day Range Bar Forecast**: Week-normalized gradient low-to-high temperature bars with daily precipitation chance, humidity, and UV summaries.
  - **Air Quality (AQI) Gauge & Pollutant Breakdown**: US EPA tier gauge plus PM2.5, PM10, O₃, and NO₂ meters.
  - **UV Index Curve & Solar Protection**: 24-hour UV intensity curve with current-hour marker and peak SPF guidance.
  - **Pollen & Allergy Breakdown**: Tree, Grass, Weed, and Mold severity bars with dominant allergen notes.
  - **Wind Compass Rose**: 16-point SVG compass showing bearing, sustained speed, gusts, and Beaufort description.
  - **Sun & Moon Horizon Arc**: Daylight progress arc with live sun position, sunrise/sunset/golden-hour windows, and lunar illumination phase.
- **Switch units, manage alerts & packing checklists, and export weather logs**: Toggle `°C / °F`, `km/h / mph / m/s`, and `hPa / inHg` anytime. Acknowledge active weather alerts, check off personal gear items, and export or import your full observatory snapshot as JSON or the active city's forecast log as CSV.
- **Plan outdoor outings with the on-demand AI Weather Planner (`weather_planner`)**: Open **AI Planner** from the top toolbar to ask your configured Nimi model to analyze the active city's live 24-hour forecast, rain windows, AQI, UV, wind, and golden hour, returning a structured plan with the best dry window, clothing layers, gear checklist, and cautions—then save it directly onto the city's notes dashboard in one click.
- **Share forecasts with authorized local Nimi apps (`io.github.nimiplatform.breezy_weather.forecast.v1`)**: When granted under Nimi Home Integrations, connected local Nimi apps can read the current forecast for any tracked city (`forecast.get_current`) or list all saved locations (`forecast.list_locations`).

## Setup and sign-in

- No sign-in, API key, or Nimi PC connection is required to inspect all five preloaded cities, add custom cities, switch units, view all atmospheric charts, manage alerts and packing checklists, sync optional Open-Meteo weather, or export/import JSON and CSV weather logs.
- Connecting to Nimi PC is requested only on demand when you invoke the **AI Outdoor & Weather Planner** (`weather_planner` text slot). Model selection is managed inside Nimi Center, and cross-app forecast sharing permissions are managed under Nimi Home Integrations.

## Data and storage

- All saved cities, unit preferences, theme settings, acknowledged weather alerts, packing checklists, and saved AI trip plans are stored locally in your browser's `localStorage` and remain private on your device.
- Default browsing makes zero external network calls and sends no telemetry or analytics to publisher servers. Clicking the optional **Sync Open-Meteo** or online city search button sends only the selected city's latitude/longitude or city query to the public Open-Meteo endpoints (`https://api.open-meteo.com`, `https://air-quality-api.open-meteo.com`, and `https://geocoding-api.open-meteo.com`).
- When you invoke the **AI Outdoor & Weather Planner**, only your outdoor plan request and a compact forecast summary of the active city are sent to your chosen Nimi Runtime model.

## Limits and help

- This local-first web adaptation brings Breezy Weather's atmospheric visualizations and multi-location meteorology to Nimi desktop and web carriers; Android home-screen widgets, live wallpapers, Gadgetbridge Bluetooth sync, and native background notification services from the Android app are not bundled in the web carrier.
- Offline forecast datasets are deterministic observatory snapshots until you click **Sync Open-Meteo** for live weather data. AI outdoor plans and clothing suggestions come from your configured Nimi model—always verify severe weather alerts and local safety conditions before heading outdoors.
- Adapted under the GNU Lesser General Public License v3.0 (LGPL-3.0) from [Breezy Weather](https://github.com/breezy-weather/breezy-weather). Report Nimi adaptation issues at [nimiplatform/breezy-weather](https://github.com/nimiplatform/breezy-weather/issues).
