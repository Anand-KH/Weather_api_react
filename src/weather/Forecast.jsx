import WeatherIcon from './WeatherIcon';
import { describe } from './codes';
import { formatLocalTime, toLocal } from './WeatherCard';

const formatMm = (mm) => `${mm >= 10 ? Math.round(mm) : +mm.toFixed(1)} mm`;

export function HourlyForecast({ weather }) {
    const { hourly, offset } = weather;

    return (
        <section className="panel hourly-card" aria-labelledby="hourly-heading">
            <div className="panel-heading">
                <h2 id="hourly-heading">Next 24 hours</h2>
                <span className="panel-note">Scroll for more →</span>
            </div>
            <ol className="hourly-list">
                {hourly.map((hour, index) => (
                    <li key={hour.time} className={index === 0 ? 'hourly-item is-now' : 'hourly-item'}>
                        <span className="hourly-time">{index === 0 ? 'Now' : formatLocalTime(hour.time, offset)}</span>
                        <span className="forecast-icon">
                            <WeatherIcon code={hour.code} isDay={hour.isDay} size={30} />
                        </span>
                        <strong className="hourly-temp">{Math.round(hour.temp)}°</strong>
                        <span
                            className="hourly-pop"
                            title={hour.precipitation > 0 ? `${formatMm(hour.precipitation)} expected` : undefined}
                        >
                            {hour.chance >= 10 ? `${hour.chance}%` : ' '}
                        </span>
                    </li>
                ))}
            </ol>
        </section>
    );
}

export function DailyForecast({ weather }) {
    const { daily, offset } = weather;
    const weekMin = Math.min(...daily.map((day) => day.min));
    const weekMax = Math.max(...daily.map((day) => day.max));
    const span = Math.max(weekMax - weekMin, 1);

    return (
        <section className="panel daily-card" aria-labelledby="daily-heading">
            <div className="panel-heading">
                <h2 id="daily-heading">7-day forecast</h2>
                <span className="panel-note">Rain chance · amount</span>
            </div>
            <ul className="daily-list">
                {daily.map((day, index) => (
                    <li key={day.time} className="daily-item">
                        <span className="daily-day">
                            {index === 0
                                ? 'Today'
                                : toLocal(day.time, offset).toLocaleDateString('en', { weekday: 'short', timeZone: 'UTC' })}
                        </span>
                        <span className="forecast-icon">
                            <WeatherIcon code={day.code} size={28} title={describe(day.code).label} />
                        </span>
                        <span className="daily-rain">
                            {day.chance >= 10 && <span className="daily-pop">{day.chance}%</span>}
                            {day.rain >= 0.1 && <span className="daily-mm">{formatMm(day.rain)}</span>}
                        </span>
                        <span className="daily-min">{Math.round(day.min)}°</span>
                        <span className="daily-bar" aria-hidden="true">
                            <span
                                style={{
                                    left: `${((day.min - weekMin) / span) * 100}%`,
                                    right: `${((weekMax - day.max) / span) * 100}%`
                                }}
                            />
                        </span>
                        <span className="daily-max">{Math.round(day.max)}°</span>
                    </li>
                ))}
            </ul>
        </section>
    );
}
