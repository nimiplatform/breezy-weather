> **Independent Nimi adaptation** of [breezy-weather/breezy-weather](https://github.com/breezy-weather/breezy-weather)
>
> Nimi maintains this unofficial fork. No upstream endorsement is implied. [Report issues with this version to Nimi](https://github.com/nimiplatform/nimi/issues).
>
> Upstream maintainers are welcome to take over the integration. We honor requests to remove it even when the license allows continued use. [Adaptation policy](https://github.com/nimiplatform/nimi/blob/main/OPEN_SOURCE_ADAPTATIONS.md) · [ecosystem@nimi.ai](mailto:ecosystem@nimi.ai)

# Breezy Weather (Nimi App Adaptation)

A serene, local-first meteorological observatory adapted for the Nimi v2 platform (`managed-web` + `web`), inspired by [Breezy Weather](https://github.com/breezy-weather/breezy-weather) (upstream baseline commit `a4de325`, licensed under LGPL-3.0).

## Highlights

- **Dynamic Atmospheric Sky Themes**: Authentic Breezy Weather sky gradients responding to Clear Day, Partly Cloudy, Cloudy, Rain, and Clear Night conditions across automatic Light & Dark modes (`surface_tone: auto`).
- **Offline-First Multi-Location Observatory**: Preloaded with *Tokyo*, *San Francisco*, *Zurich*, *Reykjavik*, and *Shanghai*, custom city creation, and an optional zero-key live **Open-Meteo** sync button.
- **Pure-SVG Meteorological Charts**: 24-hour temperature & precipitation spline, 10-day normalized range bars, AQI radial gauge & pollutant breakdown, UV index curve, pollen bars, 16-point wind compass rose, and live sun/moon horizon arc.
- **Non-Intrusive Nimi v2 Integration**:
  - Sibling `<nimi-shell app-id="io.github.nimiplatform.breezy-weather"></nimi-shell>` mounted outside `#root`.
  - On-demand **AI Outdoor & Weather Planner** drawer (`weather_planner` slot, `text.generate`) with `<nimi-model-pill>` mounted exclusively inside the drawer.
  - Cross-app forecast integration provider `io.github.nimiplatform.breezy_weather.forecast.v1` exposing `forecast.get_current` and `forecast.list_locations`.

## Development

```bash
pnpm install
pnpm exec nimi-app sync
pnpm run dev:web        # Vite dev server on http://127.0.0.1:4519
pnpm run typecheck
pnpm test
pnpm run build
pnpm run build:web
pnpm exec nimi-app check --json
pnpm exec nimi-app pack --target desktop-universal --json
```

## License

Preserves upstream GNU Lesser General Public License v3.0 (`LICENSE` and `LICENSE_ADDITIONAL`). Modified and adapted for Nimi web and desktop carriers.
