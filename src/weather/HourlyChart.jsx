import { useEffect, useRef, useState } from 'react';
import WeatherIcon from './WeatherIcon';
import { describe } from './codes';
import { formatLocalTime } from './WeatherCard';

// "Next 24 hours" as two small charts sharing one hourly x-axis:
// temperature (line) on top and chance of rain (columns) below. Two measures, two scales,
// so two charts rather than one dual-axis plot. Hover / arrow keys show every value for an hour.

const PAD_X = 18;
const TEMP_H = 96;
const TEMP_PAD_TOP = 22;
const TEMP_PAD_BOTTOM = 20;
const RAIN_H = 64;
const RAIN_PAD_TOP = 18;

const formatMm = (mm) => `${mm >= 10 ? Math.round(mm) : +mm.toFixed(1)} mm`;

function useWidth(ref) {
    const [width, setWidth] = useState(0);
    useEffect(() => {
        const element = ref.current;
        if (!element) return undefined;
        const observer = new ResizeObserver(([entry]) => setWidth(entry.contentRect.width));
        observer.observe(element);
        return () => observer.disconnect();
    }, [ref]);
    return width;
}

// Column with a 4px rounded top and a square base.
function columnPath(x, y, width, baseline) {
    const r = Math.min(4, width / 2, baseline - y);
    const left = x - width / 2;
    const right = x + width / 2;
    return `M${left} ${baseline}V${y + r}Q${left} ${y} ${left + r} ${y}H${right - r}Q${right} ${y} ${right} ${y + r}V${baseline}Z`;
}

function HourlyChart({ hours, offset, startsNow = true }) {
    const wrapRef = useRef(null);
    const width = useWidth(wrapRef);
    const [active, setActive] = useState(null);

    const n = hours.length;
    const plotW = Math.max(width - PAD_X * 2, 1);
    const step = n > 1 ? plotW / (n - 1) : plotW;
    const x = (i) => PAD_X + i * step;
    const timeLabel = (i) => (i === 0 && startsNow ? 'Now' : formatLocalTime(hours[i].time, offset));

    // Temperature scale
    const temps = hours.map((hour) => hour.temp);
    const tMin = Math.min(...temps);
    const tMax = Math.max(...temps);
    const tSpan = Math.max(tMax - tMin, 2);
    const yTemp = (t) => TEMP_PAD_TOP + (1 - (t - tMin) / tSpan) * (TEMP_H - TEMP_PAD_TOP - TEMP_PAD_BOTTOM);
    const linePath = hours.map((hour, i) => `${i ? 'L' : 'M'}${x(i).toFixed(1)} ${yTemp(hour.temp).toFixed(1)}`).join('');
    const areaPath = `${linePath}L${x(n - 1).toFixed(1)} ${TEMP_H}L${x(0).toFixed(1)} ${TEMP_H}Z`;
    const iMax = temps.indexOf(tMax);
    const iMin = temps.indexOf(tMin);
    // Label sparingly: the high, the low and "now".
    const tempLabels = [
        { i: iMax, above: true },
        { i: iMin, above: false },
        ...(iMax !== 0 && iMin !== 0 ? [{ i: 0, above: true }] : [])
    ];

    // Rain scale: 0–100% chance
    const baseline = RAIN_H - 1;
    const yRain = (chance) => baseline - (chance / 100) * (baseline - RAIN_PAD_TOP);
    const barW = Math.max(2, Math.min(24, step - 2));
    const peak = hours.reduce((best, hour, i) => (hour.chance > hours[best].chance ? i : best), 0);

    const anchorFor = (i) => (x(i) < 40 ? 'start' : x(i) > width - 40 ? 'end' : 'middle');

    const pick = (clientX) => {
        const rect = wrapRef.current.getBoundingClientRect();
        const i = Math.round((clientX - rect.left - PAD_X) / step);
        setActive(Math.min(Math.max(i, 0), n - 1));
    };

    const handleKey = (event) => {
        if (event.key === 'ArrowRight' || event.key === 'ArrowLeft') {
            event.preventDefault();
            const delta = event.key === 'ArrowRight' ? 1 : -1;
            setActive((i) => Math.min(Math.max((i ?? -delta) + delta, 0), n - 1));
        } else if (event.key === 'Escape') {
            setActive(null);
        }
    };

    const hovered = active != null ? hours[active] : null;
    // Slide the tooltip from left-aligned at the start to right-aligned at the end so it never leaves the chart.
    const tooltipShift = active != null ? (x(active) / Math.max(width, 1)) * 100 : 0;

    return (
        <div className="hourly-chart">
            {/* Time + icon every 3 hours, aligned to the chart's x positions */}
            <div className="hourly-ticks" aria-hidden="true">
                {width > 0 && hours.map((hour, i) => (i % 3 === 0 ? (
                    <div key={hour.time} className={i === 0 ? 'hourly-tick is-now' : 'hourly-tick'} style={{ left: x(i) }}>
                        <span>{timeLabel(i)}</span>
                        <span className="forecast-icon"><WeatherIcon code={hour.code} isDay={hour.isDay} size={26} /></span>
                    </div>
                ) : null))}
            </div>

            <div
                ref={wrapRef}
                className="hourly-plot"
                tabIndex={0}
                role="group"
                aria-label="Hourly temperature and chance of rain for the next 24 hours. Use the left and right arrow keys to read each hour."
                onPointerMove={(event) => pick(event.clientX)}
                onPointerDown={(event) => pick(event.clientX)}
                onPointerLeave={() => setActive(null)}
                onKeyDown={handleKey}
                onBlur={() => setActive(null)}
            >
                {width > 0 && (
                    <>
                        <svg className="chart-temp" width={width} height={TEMP_H} aria-hidden="true">
                            <path d={areaPath} className="temp-area" />
                            <path d={linePath} className="temp-line" />
                            {tempLabels.map(({ i, above }) => (
                                <g key={`t${i}`}>
                                    <circle cx={x(i)} cy={yTemp(temps[i])} r="4" className="temp-dot" />
                                    <text
                                        x={x(i)}
                                        y={yTemp(temps[i]) + (above ? -10 : 18)}
                                        textAnchor={anchorFor(i)}
                                        className="chart-label"
                                    >
                                        {Math.round(temps[i])}°
                                    </text>
                                </g>
                            ))}
                        </svg>

                        <svg className="chart-rain" width={width} height={RAIN_H} aria-hidden="true">
                            <text x={PAD_X - 6} y="11" className="chart-caption">Chance of rain</text>
                            <line x1={PAD_X - 6} x2={width - PAD_X + 6} y1={baseline + 0.5} y2={baseline + 0.5} className="chart-baseline" />
                            {hours.map((hour, i) => (hour.chance > 0 ? (
                                <path key={hour.time} d={columnPath(x(i), yRain(hour.chance), barW, baseline)} className="rain-bar" />
                            ) : null))}
                            {hours[peak].chance >= 20 && (
                                <text x={x(peak)} y={yRain(hours[peak].chance) - 5} textAnchor={anchorFor(peak)} className="chart-label">
                                    {hours[peak].chance}%
                                </text>
                            )}
                        </svg>

                        {hovered && (
                            <>
                                <div className="chart-crosshair" style={{ left: x(active) }} />
                                <div className="chart-tooltip" style={{ left: x(active), transform: `translate(-${tooltipShift}%, -100%)` }} role="status">
                                    <span className="tooltip-time">{timeLabel(active)} · {describe(hovered.code).label}</span>
                                    <span className="tooltip-row"><i className="key key-temp" /><strong>{Math.round(hovered.temp)}°C</strong> temperature</span>
                                    <span className="tooltip-row">
                                        <i className="key key-rain" /><strong>{hovered.chance}%</strong> chance of rain
                                        {hovered.precipitation > 0 && <> · {formatMm(hovered.precipitation)}</>}
                                    </span>
                                </div>
                            </>
                        )}
                    </>
                )}
            </div>

            {/* Every value, without hovering */}
            <div className="visually-hidden">
            <table>
                <caption>Next 24 hours</caption>
                <thead><tr><th>Time</th><th>Conditions</th><th>Temperature</th><th>Chance of rain</th><th>Rain</th></tr></thead>
                <tbody>
                    {hours.map((hour, i) => (
                        <tr key={hour.time}>
                            <td>{timeLabel(i)}</td>
                            <td>{describe(hour.code).label}</td>
                            <td>{Math.round(hour.temp)}°C</td>
                            <td>{hour.chance}%</td>
                            <td>{formatMm(hour.precipitation)}</td>
                        </tr>
                    ))}
                </tbody>
            </table>
            </div>
        </div>
    );
}

export default HourlyChart;
