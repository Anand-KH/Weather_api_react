import WeatherIcon from './WeatherIcon';
import { describe } from './codes';
import { toLocal } from './WeatherCard';
import HourlyChart from './HourlyChart';
import Icon from './Icon';

const formatMm = (mm) => `${mm >= 10 ? Math.round(mm) : +mm.toFixed(1)} mm`;

const dayName = (day, index, offset, style = 'short') =>
    index === 0 ? 'Today' : toLocal(day.time, offset).toLocaleDateString('en', { weekday: style, timeZone: 'UTC' });

// Shows the next 24 hours, or the 24 hours of a day picked in the 7-day list.
export function HourlyForecast({ weather, selectedDay, onClearDay }) {
    const { offset } = weather;
    const day = selectedDay != null ? weather.daily[selectedDay] : null;
    // A picked day shows its hours from 00:00 to 23:00 (local time).
    const hours = day
        ? weather.allHours.filter((hour) => hour.time >= day.time && hour.time < day.time + 86400)
        : weather.hourly;
    const title = day
        ? `${dayName(day, selectedDay, offset, 'long')}, ${toLocal(day.time, offset).toLocaleDateString('en', { day: 'numeric', month: 'short', timeZone: 'UTC' })}`
        : 'Next 24 hours';

    return (
        <section className="panel hourly-card" aria-labelledby="hourly-heading">
            <div className="panel-heading">
                <h2 id="hourly-heading">{title}</h2>
                {day ? (
                    <button type="button" className="link-button" onClick={onClearDay}>← Next 24 hours</button>
                ) : (
                    <span className="panel-note">Hover or tap for details</span>
                )}
            </div>
            <HourlyChart key={day ? day.time : 'next'} hours={hours} offset={offset} startsNow={!day} />
        </section>
    );
}

export function DailyForecast({ weather, selectedDay, onSelectDay }) {
    const { daily, offset } = weather;
    const weekMin = Math.min(...daily.map((day) => day.min));
    const weekMax = Math.max(...daily.map((day) => day.max));
    const span = Math.max(weekMax - weekMin, 1);

    return (
        <section className="panel daily-card" aria-labelledby="daily-heading">
            <div className="panel-heading">
                <h2 id="daily-heading">7-day forecast</h2>
                <span className="panel-note">Tap a day for its hours</span>
            </div>
            <ul className="daily-list">
                {daily.map((day, index) => (
                    <li key={day.time}>
                        <button
                            type="button"
                            className={selectedDay === index ? 'daily-item is-selected' : 'daily-item'}
                            aria-pressed={selectedDay === index}
                            aria-label={`${dayName(day, index, offset, 'long')}: ${describe(day.code).label}, ${Math.round(day.min)}° to ${Math.round(day.max)}°, ${day.chance}% chance of rain. Show hourly forecast.`}
                            onClick={() => onSelectDay(selectedDay === index ? null : index)}
                        >
                            <span className="daily-day">{dayName(day, index, offset)}</span>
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
                            <span className="daily-chevron" aria-hidden="true"><Icon name="chevron" size={16} /></span>
                        </button>
                    </li>
                ))}
            </ul>
        </section>
    );
}
