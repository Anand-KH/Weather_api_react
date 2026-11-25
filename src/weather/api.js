// Weather: Open-Meteo (open source, no API key). Places: OpenStreetMap via Photon and Nominatim.

const FORECAST_URL = 'https://api.open-meteo.com/v1/forecast';

export const DEFAULT_PLACE = { lat: 12.9716, lon: 77.5946, name: 'Bengaluru', country: 'IN' };

// ---------- Weather ----------

const CURRENT = [
    'temperature_2m', 'apparent_temperature', 'relative_humidity_2m', 'dew_point_2m', 'is_day', 'precipitation',
    'weather_code', 'cloud_cover', 'pressure_msl', 'wind_speed_10m', 'wind_direction_10m', 'wind_gusts_10m',
    'visibility', 'uv_index'
];
const HOURLY = [
    'temperature_2m', 'weather_code', 'is_day', 'precipitation', 'precipitation_probability',
    'wind_speed_10m', 'wind_gusts_10m', 'uv_index'
];
const DAILY = [
    'weather_code', 'temperature_2m_max', 'temperature_2m_min', 'precipitation_sum',
    'precipitation_probability_max', 'sunrise', 'sunset', 'daylight_duration', 'uv_index_max'
];

const round1 = (value) => Math.round(value * 10) / 10;

async function getJson(url, signal) {
    const response = await fetch(url, { signal });
    const data = await response.json().catch(() => ({}));
    if (!response.ok) throw new Error(data.reason || `Weather request failed (${response.status}).`);
    return data;
}

// Fetches everything the dashboard needs and returns it in a provider-neutral shape.
// All times are unix seconds; `offset` (seconds) converts them to the place's local time.
// Air quality and the "usual" temperature are extras: if they fail they are simply null.
export async function getWeather(place, signal) {
    const params = new URLSearchParams({
        latitude: place.lat,
        longitude: place.lon,
        current: CURRENT.join(','),
        hourly: HOURLY.join(','),
        daily: DAILY.join(','),
        minutely_15: 'precipitation',
        past_minutely_15: 1,
        forecast_minutely_15: 9,
        timezone: 'auto',
        timeformat: 'unixtime',
        wind_speed_unit: 'ms',
        forecast_days: 7
    });
    const [data, air] = await Promise.all([
        getJson(`${FORECAST_URL}?${params}`, signal),
        getAirQuality(place, signal).catch(() => null)
    ]);

    const { current: c, hourly: h, daily: d, minutely_15: m } = data;
    const now = c.time;
    const offset = data.utc_offset_seconds;

    const hours = h.time.map((time, i) => ({
        time,
        temp: h.temperature_2m[i],
        code: h.weather_code[i],
        isDay: h.is_day[i] === 1,
        precipitation: h.precipitation[i] ?? 0,
        chance: h.precipitation_probability[i] ?? 0,
        wind: h.wind_speed_10m[i] ?? 0,
        gust: h.wind_gusts_10m[i] ?? 0,
        uv: h.uv_index[i] ?? 0
    }));
    const days = d.time.map((time, i) => ({
        time,
        code: d.weather_code[i],
        max: d.temperature_2m_max[i],
        min: d.temperature_2m_min[i],
        rain: d.precipitation_sum[i] ?? 0,
        chance: d.precipitation_probability_max[i] ?? 0,
        sunrise: d.sunrise[i],
        sunset: d.sunset[i],
        daylight: d.daylight_duration[i],
        uvMax: d.uv_index_max[i] ?? 0
    }));
    // 15-minute precipitation for about the next two hours (each value covers the 15 min before `time`).
    const nowcast = (m?.time ?? [])
        .map((time, i) => ({ time, precipitation: m.precipitation[i] ?? 0 }))
        .filter((slot) => slot.time > now)
        .slice(0, 8);

    // Hourly values are totals for the hour *ending* at `time`; the list starts at local midnight.
    const today = days[0];
    const rainSoFar = hours
        .filter((hour) => hour.time > today.time && hour.time <= now)
        .reduce((sum, hour) => sum + hour.precipitation, 0);
    const upcoming = hours.filter((hour) => hour.time > now);
    const normal = await getUsualHigh({ lat: data.latitude, lon: data.longitude }, today.time, offset, signal)
        .catch(() => null);

    return {
        place: { ...place, lat: data.latitude, lon: data.longitude },
        offset,
        now: {
            time: now,
            temp: c.temperature_2m,
            feelsLike: c.apparent_temperature,
            humidity: c.relative_humidity_2m,
            dewPoint: c.dew_point_2m,
            pressure: c.pressure_msl,
            windSpeed: c.wind_speed_10m,
            windDeg: c.wind_direction_10m,
            gust: c.wind_gusts_10m,
            cloudCover: c.cloud_cover,
            visibility: c.visibility,
            uv: c.uv_index ?? 0,
            precipitation: c.precipitation,
            code: c.weather_code,
            isDay: c.is_day === 1
        },
        today: {
            ...today,
            rainSoFar: round1(rainSoFar),
            chanceNext3h: Math.max(0, ...upcoming.slice(0, 3).map((hour) => hour.chance))
        },
        // From the current hour onward.
        hourly: hours.filter((hour) => hour.time > now - 3600).slice(0, 24),
        // Every hour of the 7 days (from local midnight today), for the per-day view.
        allHours: hours,
        daily: days,
        nowcast,
        air,
        normal
    };
}

// ---------- Air quality ----------

async function getAirQuality(place, signal) {
    const params = new URLSearchParams({
        latitude: place.lat,
        longitude: place.lon,
        current: 'us_aqi,pm2_5,pm10',
        hourly: 'us_aqi',
        timezone: 'auto',
        timeformat: 'unixtime',
        forecast_days: 2
    });
    const data = await getJson(`https://air-quality-api.open-meteo.com/v1/air-quality?${params}`, signal);
    const { current: c, hourly: h } = data;
    if (c?.us_aqi == null) return null;
    return {
        aqi: Math.round(c.us_aqi),
        pm25: c.pm2_5,
        pm10: c.pm10,
        hourly: h.time.map((time, i) => ({ time, aqi: h.us_aqi[i] })).filter((hour) => hour.aqi != null)
    };
}

// ---------- "Usual" temperature ----------
// Average daily high for this calendar week over the last 10 full years (Open-Meteo historical data).
// Cached per place and date, so the 10-minute refresh doesn't download it again.

const usualCache = new Map();

async function getUsualHigh({ lat, lon }, dayTime, offset, signal) {
    const local = new Date((dayTime + offset) * 1000);
    const month = local.getUTCMonth();
    const day = local.getUTCDate();
    const key = `${lat.toFixed(1)},${lon.toFixed(1)},${month}-${day}`;
    if (!usualCache.has(key)) {
        const lastYear = local.getUTCFullYear() - 1;
        const params = new URLSearchParams({
            latitude: lat,
            longitude: lon,
            start_date: `${lastYear - 9}-01-01`,
            end_date: `${lastYear}-12-31`,
            daily: 'temperature_2m_max',
            timezone: 'auto'
        });
        // Not tied to the caller's abort signal: the result is cached and reused by later loads.
        const request = getJson(`https://archive-api.open-meteo.com/v1/archive?${params}`).then((data) => {
            // Days within ±3 days of today's calendar date, in every year.
            const target = Date.UTC(2001, month, day);
            const values = data.daily.time
                .map((date, i) => [date, data.daily.temperature_2m_max[i]])
                .filter(([date, value]) => {
                    if (value == null) return false;
                    const [, mm, dd] = date.split('-').map(Number);
                    const diff = Math.abs(Date.UTC(2001, mm - 1, dd) - target) / 86400000;
                    return Math.min(diff, 365 - diff) <= 3;
                })
                .map(([, value]) => value);
            if (!values.length) return null;
            const part = day <= 10 ? 'early' : day <= 20 ? 'mid' : 'late';
            const monthName = local.toLocaleDateString('en', { month: 'long', timeZone: 'UTC' });
            return { high: values.reduce((sum, v) => sum + v, 0) / values.length, period: `${part} ${monthName}` };
        });
        usualCache.set(key, request);
        request.catch(() => usualCache.delete(key));
    }
    // Don't hold up the weather if the history download is slow: give it up to 4 seconds.
    return Promise.race([
        usualCache.get(key),
        new Promise((resolve) => setTimeout(() => resolve(null), 4000))
    ]);
}

// ---------- Places ----------
// Photon (OpenStreetMap) covers neighbourhoods and localities, e.g. "Koramangala" or
// "Vijaya Nagar" in Bengaluru, not just cities.

const NEARBY_KM = 50;

function distanceKm(a, b) {
    const rad = (deg) => (deg * Math.PI) / 180;
    const dLat = rad(b.lat - a.lat);
    const dLon = rad(b.lon - a.lon);
    const h = Math.sin(dLat / 2) ** 2 + Math.cos(rad(a.lat)) * Math.cos(rad(b.lat)) * Math.sin(dLon / 2) ** 2;
    return 2 * 6371 * Math.asin(Math.sqrt(h));
}

async function photon(text, near, signal) {
    const params = new URLSearchParams({ q: text, limit: 15, lang: 'en', osm_tag: 'place' });
    if (near) {
        params.set('lat', near.lat);
        params.set('lon', near.lon);
        params.set('zoom', 12);
        params.set('location_bias_scale', 0.1);
    }
    const response = await fetch(`https://photon.komoot.io/api/?${params}`, { signal });
    if (!response.ok) throw new Error(`Place search failed (${response.status}).`);
    const { features = [] } = await response.json();

    return features.map(({ properties: p, geometry }) => {
        const [lon, lat] = geometry.coordinates;
        const area = [p.city, p.district, p.county].find((part) => part && part !== p.name && !/\bward\b/i.test(part));
        const meta = [area, p.state, p.country].filter((part, i, all) => part && all.indexOf(part) === i).join(', ');
        return {
            name: p.name,
            country: p.countrycode?.toUpperCase(),
            meta,
            label: [p.name, meta].filter(Boolean).join(', '),
            lat,
            lon,
            distance: near ? distanceKm(near, { lat, lon }) : Infinity
        };
    });
}

// Open-Meteo's own geocoder: cities only, used if Photon is unavailable.
async function openMeteoPlaces(text, signal) {
    const params = new URLSearchParams({ name: text, count: 6, language: 'en' });
    const response = await fetch(`https://geocoding-api.open-meteo.com/v1/search?${params}`, { signal });
    if (!response.ok) throw new Error(`Place search failed (${response.status}).`);
    const { results = [] } = await response.json();
    return results.map((r) => {
        const meta = [r.admin1, r.country].filter(Boolean).join(', ');
        return {
            name: r.name,
            country: r.country_code,
            meta,
            label: [r.name, meta].filter(Boolean).join(', '),
            lat: r.latitude,
            lon: r.longitude,
            distance: Infinity
        };
    });
}

export async function searchPlaces(text, near, signal) {
    let results;
    try {
        results = await photon(text, near, signal);
        // Indian locality names are written both ways ("Vijayanagar" / "Vijaya Nagar");
        // if nothing nearby matched, retry with the space.
        const split = text.replace(/(\S)(nagara?)$/i, '$1 $2');
        if (near && split !== text && !results.some((place) => place.distance < NEARBY_KM)) {
            results = [...(await photon(split, near, signal)), ...results];
        }
    } catch (error) {
        if (signal?.aborted) throw error;
        return openMeteoPlaces(text, signal);
    }

    const seen = new Set();
    return results
        .filter((place) => place.name && !seen.has(place.label) && seen.add(place.label))
        .sort((a, b) => (a.distance < NEARBY_KM) === (b.distance < NEARBY_KM) ? 0 : a.distance < NEARBY_KM ? -1 : 1)
        .slice(0, 6);
}

// Resolves typed text (when the user presses Enter without picking a suggestion) to one place.
export async function findPlace(text, near, signal) {
    const [best] = await searchPlaces(text, near, signal);
    if (!best) throw new Error(`No place found for “${text}”. Check the spelling or pick a suggestion.`);
    return best;
}

// Turns coordinates into a human place name, e.g. "PF Layout, Bengaluru".
export async function reverseGeocode({ lat, lon }, signal) {
    const query = new URLSearchParams({ lat, lon, format: 'jsonv2', zoom: 16, 'accept-language': 'en' });
    const response = await fetch(`https://nominatim.openstreetmap.org/reverse?${query}`, { signal });
    if (!response.ok) return null;
    const { address = {} } = await response.json();
    const area = [address.neighbourhood, address.quarter, address.suburb]
        .find((part) => part && !/\bward\b/i.test(part));
    const city = address.city || address.town || address.village;
    const name = [area, city].filter(Boolean).join(', ');
    return name ? { name, country: address.country_code?.toUpperCase() } : null;
}
