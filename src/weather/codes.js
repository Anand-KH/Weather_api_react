// WMO weather codes used by Open-Meteo → description, icon kind and theme group.
// https://open-meteo.com/en/docs (see "WMO Weather interpretation codes")

const CODES = {
    0: ['Clear sky', 'clear'],
    1: ['Mainly clear', 'partly'],
    2: ['Partly cloudy', 'partly'],
    3: ['Overcast', 'cloudy'],
    45: ['Fog', 'fog'],
    48: ['Freezing fog', 'fog'],
    51: ['Light drizzle', 'drizzle'],
    53: ['Drizzle', 'drizzle'],
    55: ['Heavy drizzle', 'drizzle'],
    56: ['Freezing drizzle', 'drizzle'],
    57: ['Heavy freezing drizzle', 'drizzle'],
    61: ['Light rain', 'rain'],
    63: ['Rain', 'rain'],
    65: ['Heavy rain', 'rain'],
    66: ['Freezing rain', 'rain'],
    67: ['Heavy freezing rain', 'rain'],
    71: ['Light snow', 'snow'],
    73: ['Snow', 'snow'],
    75: ['Heavy snow', 'snow'],
    77: ['Snow grains', 'snow'],
    80: ['Light showers', 'rain'],
    81: ['Showers', 'rain'],
    82: ['Heavy showers', 'rain'],
    85: ['Snow showers', 'snow'],
    86: ['Heavy snow showers', 'snow'],
    95: ['Thunderstorm', 'storm'],
    96: ['Thunderstorm with hail', 'storm'],
    99: ['Severe thunderstorm with hail', 'storm']
};

export function describe(code) {
    const [label, kind] = CODES[code] ?? ['Unknown', 'cloudy'];
    return { label, kind };
}

// Groups used by the CSS sky themes (data-sky="<group>-day|night").
const SKY_GROUP = {
    clear: 'clear',
    partly: 'clear',
    cloudy: 'clouds',
    fog: 'mist',
    drizzle: 'rain',
    rain: 'rain',
    snow: 'snow',
    storm: 'storm'
};

export function getSky(weather) {
    if (!weather) return 'clear-day';
    const { kind } = describe(weather.now.code);
    return `${SKY_GROUP[kind]}-${weather.now.isDay ? 'day' : 'night'}`;
}
