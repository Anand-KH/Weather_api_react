// Named levels for air quality and UV. `tone` maps to the status colours in App.css
// (good / warning / serious / critical); the label always accompanies the colour.

// US AQI bands (EPA).
export function aqiLevel(aqi) {
    if (aqi <= 50) return { label: 'Good', tone: 'good' };
    if (aqi <= 100) return { label: 'Moderate', tone: 'warning' };
    if (aqi <= 150) return { label: 'Unhealthy for sensitive groups', short: 'Sensitive groups', tone: 'serious' };
    if (aqi <= 200) return { label: 'Unhealthy', tone: 'critical' };
    if (aqi <= 300) return { label: 'Very unhealthy', tone: 'critical' };
    return { label: 'Hazardous', tone: 'critical' };
}

// WHO UV index bands.
export function uvLevel(uv) {
    if (uv < 3) return { label: 'Low', tone: 'good' };
    if (uv < 6) return { label: 'Moderate', tone: 'warning' };
    if (uv < 8) return { label: 'High', tone: 'serious' };
    if (uv < 11) return { label: 'Very high', tone: 'critical' };
    return { label: 'Extreme', tone: 'critical' };
}
