# Skycast Weather Dashboard

A responsive weather dashboard built with React 19 and Vite. Search any city or use
your current location to see current conditions, an hourly chart, a 7-day forecast,
air quality, and a plain-language outlook for the day.

**Live demo:** https://weather-react.surge.sh/

## Features

- City search with suggestions, plus "use my location" through the browser's geolocation.
- Current conditions: temperature, feels-like, humidity, wind, pressure, visibility,
  cloud cover, UV index, and a sunrise-to-sunset arc.
- Hourly forecast chart for the next 24 hours. Select a day in the 7-day list to see its hours.
- 7-day forecast with highs, lows, and chance of rain.
- Air quality (US AQI, PM2.5, PM10).
- A plain-language outlook: rain timing for the next 2 hours, temperature, wind, UV, air
  quality, and how today compares with the 10-year average for this week.
- Layout that adapts from phone to desktop, with accessible labels on charts and controls.

Loads Bengaluru by default.

## Data sources

No API key is needed. All services are free and public:

- [Open-Meteo](https://open-meteo.com/): forecast, air quality, historical averages, and geocoding
- [Photon](https://photon.komoot.io/): place search suggestions
- [Nominatim](https://nominatim.openstreetmap.org/): reverse geocoding for "use my location"

## Tech stack

React 19 · Vite · JavaScript · CSS · Fetch API with AbortController

## Getting started

Requires Node.js and npm.

```bash
npm install
npm run dev
```

The app opens at http://localhost:3000.

## Available scripts

| Command | Description |
| --- | --- |
| `npm run dev` / `npm start` | Start the development server |
| `npm run build` | Create a production build in `build/` |
| `npm run preview` | Serve the production build locally |
