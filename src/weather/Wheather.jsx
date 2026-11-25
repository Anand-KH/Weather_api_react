import { useCallback, useEffect, useRef, useState } from 'react';
import CurrentWeather, { Conditions } from './WeatherCard';
import { DailyForecast, HourlyForecast } from './Forecast';
import CitySearch from './CitySearch';
import { DEFAULT_PLACE, findPlace, getWeather, reverseGeocode } from './api';
import { getSky } from './codes';

// Refresh the shown location this often, and when the tab becomes visible with older data.
const REFRESH_MS = 10 * 60 * 1000;

const GEO_ERRORS = {
    1: 'Location access was denied. Allow it in your browser settings, or search for a city.',
    2: 'Your location could not be determined. Try searching for a city.',
    3: 'Finding your location took too long. Try again or search for a city.'
};

function Wheather() {
    const [query, setQuery] = useState(DEFAULT_PLACE.name);
    const [weather, setWeather] = useState(null);
    const [error, setError] = useState('');
    const [loading, setLoading] = useState(false);
    const [locating, setLocating] = useState(false);
    const [fetchedAt, setFetchedAt] = useState(null);
    // Index of the day picked in the 7-day list (null = "next 24 hours").
    const [selectedDay, setSelectedDay] = useState(null);
    const controllerRef = useRef(null);
    // The place currently shown ({ lat, lon, name, country }), so refreshes reload the same spot.
    const shownRef = useRef(null);
    const fetchedAtRef = useRef(0);
    const inFlightRef = useRef(false);

    // `location` is one of:
    //   { q: 'Koramangala' }                  typed text, resolved to the best matching place
    //   { lat, lon, name, country }            a known place (suggestion, default, refresh)
    //   { lat, lon, reverse: true }            device location, name looked up from coordinates
    const load = useCallback(async (location, { silent = false } = {}) => {
        if (location.q !== undefined && !location.q) {
            setError('Enter a place to search for.');
            return null;
        }

        // Cancel any request still in flight so a slow response can't overwrite a newer one.
        controllerRef.current?.abort();
        const controller = new AbortController();
        controllerRef.current = controller;
        inFlightRef.current = true;

        if (!silent) {
            setLoading(true);
            setError('');
        }

        try {
            let place;
            let data;
            if (location.q) {
                place = await findPlace(location.q, shownRef.current, controller.signal);
                data = await getWeather(place, controller.signal);
            } else if (location.reverse) {
                const [named, result] = await Promise.all([
                    reverseGeocode(location, controller.signal).catch(() => null),
                    getWeather(location, controller.signal)
                ]);
                place = { lat: location.lat, lon: location.lon, ...(named ?? { name: 'Your location' }) };
                data = result;
            } else {
                place = location;
                data = await getWeather(place, controller.signal);
            }
            if (controller.signal.aborted) return null;

            const shown = { ...data, place: { ...data.place, name: place.name, country: place.country } };
            setWeather(shown);
            // A new place starts on "next 24 hours"; a background refresh keeps the picked day.
            if (!silent) setSelectedDay(null);
            shownRef.current = { lat: place.lat, lon: place.lon, name: place.name, country: place.country };
            fetchedAtRef.current = Date.now();
            setFetchedAt(fetchedAtRef.current);
            setError('');
            return shown;
        } catch (loadError) {
            if (controller.signal.aborted) return null;
            // A failed background refresh keeps showing the previous data.
            if (!silent) setError(loadError.message || 'Unable to load weather data.');
            return null;
        } finally {
            if (!controller.signal.aborted) {
                inFlightRef.current = false;
                if (!silent) setLoading(false);
            }
        }
    }, []);

    useEffect(() => {
        load(DEFAULT_PLACE);
        return () => controllerRef.current?.abort();
    }, [load]);

    // Keep the data fresh: check every minute while visible, and catch up when the tab is reopened.
    useEffect(() => {
        const refresh = () => {
            // Never interrupt a search the user just started.
            if (!shownRef.current || document.hidden || inFlightRef.current) return;
            if (Date.now() - fetchedAtRef.current < REFRESH_MS - 5000) return;
            // Mark the attempt now so a slow response can't trigger a second refresh.
            fetchedAtRef.current = Date.now();
            load(shownRef.current, { silent: true });
        };
        const timer = setInterval(refresh, 60 * 1000);
        document.addEventListener('visibilitychange', refresh);
        window.addEventListener('focus', refresh);
        return () => {
            clearInterval(timer);
            document.removeEventListener('visibilitychange', refresh);
            window.removeEventListener('focus', refresh);
        };
    }, [load]);

    // On phones the hourly chart sits above the 7-day list, so bring it into view after picking a day.
    const selectDay = (index) => {
        setSelectedDay(index);
        if (index == null) return;
        requestAnimationFrame(() => {
            document.querySelector('.hourly-card')?.scrollIntoView({ behavior: 'smooth', block: 'nearest' });
        });
    };

    const handleLocate = () => {
        if (!navigator.geolocation) {
            setError('Your browser does not support location access. Search for a city instead.');
            return;
        }
        setLocating(true);
        setError('');
        navigator.geolocation.getCurrentPosition(
            async ({ coords }) => {
                setLocating(false);
                const data = await load({ lat: coords.latitude, lon: coords.longitude, reverse: true });
                if (data) setQuery(data.place.name);
            },
            (geoError) => {
                setLocating(false);
                setError(GEO_ERRORS[geoError.code] || 'Unable to get your location.');
            },
            { enableHighAccuracy: true, timeout: 15000, maximumAge: 60 * 1000 }
        );
    };

    return (
        <main className="weather-app" data-sky={getSky(weather)}>
            <div className="weather-shell">
                <header className="app-header">
                    <a className="brand" href="/" aria-label="Skycast home">
                        <img className="brand-mark" src="/logo.svg" alt="" width="36" height="36" />
                        <span>skycast</span>
                    </a>
                    <CitySearch
                        value={query}
                        onChange={setQuery}
                        onSearch={load}
                        onLocate={handleLocate}
                        loading={loading}
                        locating={locating}
                        near={weather?.place}
                    />
                </header>

                <section className="weather-content" aria-label="Weather">
                    <h1 className="visually-hidden">Skycast weather</h1>
                    {error && <p className="weather-error" role="alert">{error}</p>}
                    {(loading || locating) && !weather && (
                        <div className="loading-card" role="status">
                            <span className="visually-hidden">Loading weather…</span>
                        </div>
                    )}
                    {weather && (
                        <div className="dashboard">
                            <div className="dashboard-column">
                                <CurrentWeather weather={weather} />
                                <DailyForecast weather={weather} selectedDay={selectedDay} onSelectDay={selectDay} />
                            </div>
                            <div className="dashboard-column">
                                <Conditions weather={weather} fetchedAt={fetchedAt} />
                                <HourlyForecast weather={weather} selectedDay={selectedDay} onClearDay={() => setSelectedDay(null)} />
                            </div>
                        </div>
                    )}
                </section>

                <footer className="app-footer">
                    <span>© {new Date().getFullYear()} Skycast</span>
                    <span className="footer-credits">
                        <span className="credit">Weather data by <a href="https://open-meteo.com/" target="_blank" rel="noreferrer">Open-Meteo.com</a> (CC BY 4.0)</span>
                        <span aria-hidden="true"> · </span>
                        <span className="credit">Maps &amp; places © <a href="https://www.openstreetmap.org/copyright" target="_blank" rel="noreferrer">OpenStreetMap contributors</a></span>
                    </span>
                </footer>
            </div>
        </main>
    );
}

export default Wheather;
