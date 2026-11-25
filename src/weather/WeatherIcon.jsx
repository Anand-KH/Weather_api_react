import { useId } from 'react';
import { describe } from './codes';

// Weather icons in the same style as the Skycast logo: yellow sun, pale moon, white clouds.
const CLOUD = 'M21 47h23a8 8 0 0 0 .5-16 11 11 0 0 0-21-2 8 8 0 0 0-2.5 18z';
const MOON = 'M37 9a15 15 0 1 0 16 22A12 12 0 0 1 37 9z';

function WeatherIcon({ code, isDay = true, size = 48, className, title }) {
    const id = useId();
    const { kind, label } = describe(code);
    const sunFill = `url(#${id}-sun)`;

    const sunOrMoon = (big) => {
        if (isDay) {
            return big
                ? <circle cx="32" cy="32" r="14" fill={sunFill} />
                : <circle cx="41" cy="22" r="10" fill={sunFill} />;
        }
        return big
            ? <path d={MOON} fill="#e6ecfb" transform="translate(-6 2)" />
            : <path d={MOON} fill="#e6ecfb" transform="translate(4 -2) scale(.8)" />;
    };

    // Cloud raised a little to leave room for precipitation underneath.
    const raisedCloud = (fill = '#fff') => <path d={CLOUD} fill={fill} transform="translate(0 -7)" />;

    let art;
    switch (kind) {
        case 'clear':
            art = sunOrMoon(true);
            break;
        case 'partly':
            art = <>{sunOrMoon(false)}<path d={CLOUD} fill="#fff" /></>;
            break;
        case 'cloudy':
            art = (
                <>
                    <path d={CLOUD} fill="#c9d6e4" transform="translate(7 -8) scale(.85)" />
                    <path d={CLOUD} fill="#fff" transform="translate(-3 2)" />
                </>
            );
            break;
        case 'fog':
            art = (
                <>
                    {raisedCloud()}
                    <g stroke="#e6ecf3" strokeWidth="3" strokeLinecap="round">
                        <path d="M14 47h30M22 54h28" />
                    </g>
                </>
            );
            break;
        case 'drizzle':
            art = (
                <>
                    {raisedCloud()}
                    <g style={{ fill: 'var(--weather-drop, #7cc4ff)' }}>
                        <circle cx="24" cy="48" r="2.5" /><circle cx="33" cy="52" r="2.5" /><circle cx="42" cy="48" r="2.5" />
                    </g>
                </>
            );
            break;
        case 'rain':
            art = (
                <>
                    {raisedCloud()}
                    <g style={{ stroke: 'var(--weather-drop, #7cc4ff)' }} strokeWidth="3.5" strokeLinecap="round">
                        <path d="M24 45l-3 8M33 45l-3 8M42 45l-3 8" />
                    </g>
                </>
            );
            break;
        case 'snow':
            art = (
                <>
                    {raisedCloud()}
                    <g style={{ fill: 'var(--weather-snow, #fff)' }}>
                        <circle cx="23" cy="48" r="2.5" /><circle cx="33" cy="53" r="2.5" /><circle cx="43" cy="48" r="2.5" />
                    </g>
                </>
            );
            break;
        case 'storm':
            art = (
                <>
                    {raisedCloud('#dfe6ef')}
                    <path d="M34 40l-7 11h6l-3 9 10-13h-6l3-7z" fill={sunFill} />
                </>
            );
            break;
        default:
            art = <path d={CLOUD} fill="#fff" />;
    }

    return (
        <svg
            className={className}
            width={size}
            height={size}
            viewBox="0 0 64 64"
            role="img"
            aria-label={title ?? label}
        >
            <defs>
                <linearGradient id={`${id}-sun`} x1="0" y1="0" x2="0" y2="1">
                    <stop offset="0" stopColor="#ffe08a" />
                    <stop offset="1" stopColor="#ffb84d" />
                </linearGradient>
            </defs>
            {art}
        </svg>
    );
}

export default WeatherIcon;
