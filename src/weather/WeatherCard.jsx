import { useEffect, useState } from 'react';
import Icon from './Icon';
import WeatherIcon from './WeatherIcon';
import { describe } from './codes';

const COMPASS = ['N', 'NE', 'E', 'SE', 'S', 'SW', 'W', 'NW'];

// Shift a unix timestamp by the place's UTC offset so UTC getters return local wall-clock values.
export const toLocal = (timestamp, offset) => new Date((timestamp + offset) * 1000);

export function formatLocalTime(timestamp, offset) {
    if (!timestamp) return '--:--';
    return toLocal(timestamp, offset).toISOString().slice(11, 16);
}

function formatDuration(seconds) {
    const hours = Math.floor(seconds / 3600);
    const minutes = Math.round((seconds % 3600) / 60);
    return `${hours}h ${minutes}m`;
}

const formatMm = (mm) => `${mm >= 10 ? Math.round(mm) : +mm.toFixed(1)} mm`;

function SunArc({ sunrise, sunset, now, offset }) {
    if (!sunrise || !sunset) return null;

    // Ellipse from (20,100) to (280,100), rx 130, ry 80, centred at (150,100).
    const progress = (now - sunrise) / (sunset - sunrise);
    const isUp = progress >= 0 && progress <= 1;
    const angle = Math.PI * (1 - Math.min(Math.max(progress, 0), 1));
    const x = 150 + 130 * Math.cos(angle);
    const y = 100 - 80 * Math.sin(angle);
    const status = isUp
        ? `${formatDuration(sunset - now)} of daylight left`
        : progress < 0 ? 'Before sunrise' : 'Sun has set';

    return (
        <div className="sun-arc">
            <div className="sun-time">
                <span>Sunrise</span>
                <strong>{formatLocalTime(sunrise, offset)}</strong>
            </div>
            <div className="sun-arc-graphic">
                <svg viewBox="0 0 300 108" role="img" aria-label={`Sunrise ${formatLocalTime(sunrise, offset)}, sunset ${formatLocalTime(sunset, offset)}. ${status}.`}>
                    <path className="sun-arc-track" d="M20 100 A130 80 0 0 1 280 100" />
                    {isUp && progress > 0 && (
                        <path className="sun-arc-progress" d={`M20 100 A130 80 0 0 1 ${x.toFixed(1)} ${y.toFixed(1)}`} />
                    )}
                    <line className="sun-arc-horizon" x1="4" y1="100" x2="296" y2="100" />
                    {isUp && (
                        <>
                            <circle className="sun-arc-glow" cx={x} cy={y} r="14" />
                            <circle className="sun-arc-sun" cx={x} cy={y} r="7" />
                        </>
                    )}
                </svg>
                <p className="sun-arc-status">{status}</p>
            </div>
            <div className="sun-time sun-time-end">
                <span>Sunset</span>
                <strong>{formatLocalTime(sunset, offset)}</strong>
            </div>
        </div>
    );
}

const WET = new Set(['drizzle', 'rain', 'storm', 'snow']);

const extreme = (hours, key, pickMax) =>
    hours.reduce((best, hour) => ((pickMax ? hour[key] > best[key] : hour[key] < best[key]) ? hour : best), hours[0]);

function uvLevel(uv) {
    if (uv >= 11) return 'extreme';
    if (uv >= 8) return 'very high';
    if (uv >= 6) return 'high';
    return 'moderate';
}

// Plain-language outlook for the next hours: rain, temperature, wind and (by day) UV.
function buildOutlook({ now, hourly, offset }) {
    const at = (hour) => formatLocalTime(hour.time, offset);
    const upcoming = hourly.filter((hour) => hour.time > now.time);
    const next12 = upcoming.slice(0, 12);
    if (!next12.length) return [];
    const lines = [];

    // Rain
    const isWet = (hour) => hour.chance >= 50 || hour.precipitation >= 0.2;
    const rainingNow = now.precipitation > 0 || WET.has(describe(now.code).kind);
    let rain;
    if (rainingNow) {
        const dry = upcoming.find((hour) => !isWet(hour));
        rain = dry ? `Rain should ease around ${at(dry)}` : 'Rain is likely to continue for the next few hours';
    } else {
        const wet = upcoming.find(isWet);
        if (!wet) {
            rain = 'No rain expected in the next 24 hours';
        } else {
            const total = upcoming.reduce((sum, hour) => sum + hour.precipitation, 0);
            rain = `Rain ${wet.chance >= 50 ? 'likely' : 'possible'} around ${at(wet)} (${wet.chance}%)` +
                (total >= 0.1 ? ` · ${formatMm(total)} expected in 24h` : '');
        }
    }
    lines.push({ icon: 'umbrella', text: rain });

    // Temperature trend over the next 12 hours
    // Look a bit further for the warm-up so overnight readings point to tomorrow's afternoon high.
    const warmest = extreme(upcoming.slice(0, 18), 'temp', true);
    const coolest = extreme(next12, 'temp', false);
    let temp;
    if (warmest.temp - now.temp >= 2) temp = `Warming to ${Math.round(warmest.temp)}° by ${at(warmest)}`;
    else if (now.temp - coolest.temp >= 2) temp = `Cooling to ${Math.round(coolest.temp)}° by ${at(coolest)}`;
    else temp = `Steady around ${Math.round(now.temp)}° for the next few hours`;
    lines.push({ icon: 'thermometer', text: temp });

    // Wind: strongest gust in the next 12 hours
    const gustiest = extreme(next12, 'gust', true);
    const gust = gustiest.gust.toFixed(0);
    let wind;
    if (gustiest.gust >= 10) wind = `Gusty winds, up to ${gust} m/s around ${at(gustiest)}`;
    else if (gustiest.gust >= 6) wind = `Breezy at times, gusts up to ${gust} m/s`;
    else wind = `Light winds, gusts under ${Math.max(1, Math.ceil(gustiest.gust))} m/s`;
    lines.push({ icon: 'wind', text: wind });

    // UV: only worth mentioning in daylight hours ahead
    const strongest = extreme(next12, 'uv', true);
    if (strongest.uv >= 3) {
        const value = Math.round(strongest.uv);
        lines.push({
            icon: 'sun',
            text: `UV ${uvLevel(strongest.uv)} (${value}) around ${at(strongest)}` + (value >= 6 ? ' · use sun protection' : '')
        });
    }

    return lines;
}

function CurrentWeather({ weather }) {
    const { place, now, today, offset } = weather;
    const dateLabel = toLocal(now.time, offset).toLocaleDateString('en', {
        weekday: 'long',
        month: 'long',
        day: 'numeric',
        timeZone: 'UTC'
    });

    return (
        <article className="current-weather" aria-label={`Current weather in ${place.name}`}>
            <div className="current-heading">
                <div>
                    <h2>{place.name}{place.country && <span className="country-code">{place.country}</span>}</h2>
                    <p className="current-date">{dateLabel} · {formatLocalTime(now.time, offset)} local</p>
                </div>
                <div className="coordinates">
                    <Icon name="pin" size={14} />
                    <span>
                        {Math.abs(place.lat).toFixed(2)}°{place.lat >= 0 ? 'N' : 'S'}{' '}
                        {Math.abs(place.lon).toFixed(2)}°{place.lon >= 0 ? 'E' : 'W'}
                    </span>
                </div>
            </div>

            <div className="temperature-row">
                <div className="temperature">{Math.round(now.temp)}<span>°C</span></div>
                <div className="condition">
                    <WeatherIcon code={now.code} isDay={now.isDay} className="condition-icon" size={84} />
                    <span className="condition-text">{describe(now.code).label}</span>
                    <span className="condition-range">
                        H {Math.round(today.max)}° · L {Math.round(today.min)}°
                    </span>
                </div>
            </div>

            <ul className="outlook" aria-label="Outlook for the next hours">
                {buildOutlook(weather).map((line) => (
                    <li key={line.icon}>
                        <Icon name={line.icon} size={16} />
                        <span>{line.text}</span>
                    </li>
                ))}
            </ul>

            <SunArc sunrise={today.sunrise} sunset={today.sunset} now={now.time} offset={offset} />
        </article>
    );
}

function formatUpdated(fetchedAt, now) {
    const minutes = Math.floor((now - fetchedAt) / 60000);
    if (minutes < 1) return 'Updated just now';
    if (minutes < 60) return `Updated ${minutes} min ago`;
    return `Updated ${Math.floor(minutes / 60)} h ago`;
}

// Re-render every 30s so "Updated N min ago" stays accurate.
function useNow(interval = 30000) {
    const [now, setNow] = useState(() => Date.now());
    useEffect(() => {
        const timer = setInterval(() => setNow(Date.now()), interval);
        return () => clearInterval(timer);
    }, [interval]);
    return now;
}

export function Conditions({ weather, fetchedAt }) {
    const { now, today } = weather;
    const clock = useNow();
    const windDirection = now.windDeg == null ? '' : ` ${COMPASS[Math.round(now.windDeg / 45) % 8]}`;
    const metrics = [
        { label: 'Feels like', value: `${Math.round(now.feelsLike)}°`, icon: 'thermometer' },
        { label: 'Humidity', value: `${now.humidity}%`, icon: 'droplet' },
        { label: 'Wind', value: `${now.windSpeed.toFixed(1)} m/s${windDirection}`, icon: 'wind' },
        { label: 'Pressure', value: `${Math.round(now.pressure)} hPa`, icon: 'gauge' },
        { label: 'Visibility', value: now.visibility == null ? '—' : `${(now.visibility / 1000).toFixed(1)} km`, icon: 'eye' },
        { label: 'Cloud cover', value: `${now.cloudCover}%`, icon: 'cloud' },
        { label: 'Rain today', value: formatMm(today.rainSoFar), icon: 'rain', note: 'so far' },
        { label: 'Rain chance', value: `${today.chanceNext3h}%`, icon: 'umbrella', note: '3h' }
    ];

    return (
        <section className="panel conditions" aria-labelledby="details-heading">
            <div className="panel-heading">
                <h2 id="details-heading">Today’s conditions</h2>
                {fetchedAt && (
                    <span className="live-badge" title={new Date(fetchedAt).toLocaleTimeString()}>
                        <span className="live-dot" aria-hidden="true" />{formatUpdated(fetchedAt, clock)}
                    </span>
                )}
            </div>
            <div className="metrics-grid">
                {metrics.map((metric) => (
                    <article className="metric-card" key={metric.label}>
                        <span className="metric-icon"><Icon name={metric.icon} size={18} /></span>
                        <span className="metric-label">
                            {metric.label}
                            {metric.note && <span className="metric-note"> · {metric.note}</span>}
                        </span>
                        <strong className="metric-value">{metric.value}</strong>
                    </article>
                ))}
            </div>
        </section>
    );
}

export default CurrentWeather;
