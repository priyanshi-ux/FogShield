import React, { useEffect, useState } from 'react';
import Research from './Research';
import './site.css';

const API = import.meta.env.VITE_API_BASE_URL || '';
const CITIES: Record<string, [number, number]> = {
  Kanpur: [26.4499, 80.3319], Lucknow: [26.8467, 80.9462], Delhi: [28.6139, 77.209], Agra: [27.1767, 78.0081],
  Noida: [28.5355, 77.391], Bareilly: [28.367, 79.4304], Meerut: [28.9845, 77.7064], Ambala: [30.3782, 76.7767],
  Jaipur: [26.9124, 75.7873], Prayagraj: [25.4358, 81.8463], Varanasi: [25.3176, 82.9739], Mathura: [27.4924, 77.6737],
};
const NAV = [['/', 'Home'], ['/dashboard', 'Dashboard'], ['/journey', 'Journey'], ['/map', 'Corridors'], ['/alerts', 'Alerts'], ['/research', 'Research'], ['/about', 'About'], ['/privacy', 'Privacy']];
const WARNING = 'FogShield shows model forecasts, not official warnings, and cannot tell you a road is safe.';

async function call(path: string, init?: RequestInit) {
  const r = await fetch(API + path, { ...init, signal: AbortSignal.timeout(70000) });
  if (!r.ok) throw new Error(r.status === 429 ? 'Too many requests. Wait a minute and try again.' : `The server could not complete this (error ${r.status}).`);
  return r.json();
}

// The hosting server can be rate limited by Open-Meteo, so the browser asks Open-Meteo itself when that happens.
async function direct(city: string, date?: string, at?: string) {
  const [lat, lon] = CITIES[city];
  const fields = 'temperature_2m,relative_humidity_2m,visibility,wind_speed_10m';
  const r = await fetch(`https://api.open-meteo.com/v1/forecast?latitude=${lat}&longitude=${lon}&current=${fields}&hourly=${fields}&timezone=Asia%2FKolkata&forecast_days=16`, { signal: AbortSignal.timeout(20000) });
  if (!r.ok) throw new Error('Weather provider error');
  const d = await r.json();
  let row = d.current;
  let time = d.current?.time;
  if (date && at) {
    const i = d.hourly.time.indexOf(`${date}T${at.slice(0, 2)}:00`);
    time = d.hourly.time[i];
    row = i < 0 ? {} : Object.fromEntries(fields.split(',').map((f) => [f, d.hourly[f][i]]));
  }
  return { live_telemetry_connected: true, observation_time: time, fetched_at_iso: new Date().toISOString(),
    visibility_m: row.visibility, temperature_c: row.temperature_2m, humidity_pct: row.relative_humidity_2m, wind_speed_kmh: row.wind_speed_10m };
}

function band(v: number) {
  if (v < 50) return 'Very dense fog';
  if (v < 200) return 'Dense fog';
  if (v < 500) return 'Moderate fog';
  if (v < 1000) return 'Light fog';
  return 'No fog indicated by visibility';
}

function Reading({ title, wx }: { title: string; wx: any }) {
  const v = wx?.visibility_m;
  const known = typeof v === 'number';
  return (
    <section className="reading">
      <h2>{title}</h2>
      <p className="distance">{known ? (v >= 1000 ? `${(v / 1000).toFixed(1)} km` : `${Math.round(v)} m`) : 'Unavailable'}</p>
      <p><strong>{known ? band(v) : 'No forecast for this place and time. Fog risk is unknown.'}</strong></p>
      {known && 'speechSynthesis' in window && <button type="button" onClick={() => { speechSynthesis.cancel(); speechSynthesis.speak(new SpeechSynthesisUtterance(`${title}. Forecast for ${String(wx.observation_time).replace('T', ' ')}. ${band(v)}. Visibility ${Math.round(v)} metres. This is not an official warning.`)); }}>Read aloud</button>}
      {known && <>
        <p>Temperature {wx.temperature_c ?? '–'} °C, humidity {wx.humidity_pct ?? '–'}%, wind {wx.wind_speed_kmh ?? '–'} km/h</p>
        <p className="note">Open-Meteo forecast for {String(wx.observation_time).replace('T', ' ')} IST. Fetched {new Date(wx.fetched_at_iso).toLocaleString('en-IN', { timeZone: 'Asia/Kolkata' })}.</p>
      </>}
    </section>
  );
}

function CitySelect({ label, value, set }: { label: string; value: string; set: (v: string) => void }) {
  return <label>{label}<select value={value} onChange={(e) => set(e.target.value)}>{Object.keys(CITIES).map((c) => <option key={c}>{c}</option>)}</select></label>;
}

function Home() {
  const [city, setCity] = useState('Kanpur');
  const [wx, setWx] = useState<any>(null);
  const [error, setError] = useState('');
  const [attempt, setAttempt] = useState(0);
  useEffect(() => {
    let live = true;
    setWx(null); setError('');
    const [lat, lon] = CITIES[city];
    const key = `fog:${city}`;
    const fallback = (message: string) => {
      if (!live) return;
      try {
        const saved = JSON.parse(localStorage.getItem(key) || 'null');
        if (saved) { setWx(saved); setError(`${message} Showing a saved, out-of-date forecast.`); return; }
      } catch { /* storage unavailable */ }
      setError(message);
    };
    call(`/api/weather/live?lat=${lat}&lon=${lon}`)
      .then((d) => (d.live_telemetry_connected ? d : direct(city)))
      .catch(() => direct(city))
      .then((d) => {
      try { localStorage.setItem(key, JSON.stringify(d)); } catch { /* storage unavailable */ }
      if (live) setWx(d);
    }).catch(() => fallback('The weather provider is unavailable.'));
    return () => { live = false; };
  }, [city, attempt]);
  return <>
    <h1>Visibility overview</h1>
    <p>Check forecast visibility for north Indian cities before you set out.</p>
    <CitySelect label="City" value={city} set={setCity} />
    {error && <p role="alert">{error} <button onClick={() => setAttempt(attempt + 1)}>Try again</button></p>}
    {wx ? <Reading title={error ? `${city}, saved` : `${city} now`} wx={wx} />
      : !error && <p role="status">Loading the forecast. The server can take a minute to wake up.</p>}
  </>;
}

function Journey() {
  const today = new Date().toLocaleDateString('en-CA', { timeZone: 'Asia/Kolkata' });
  const [source, setSource] = useState('Kanpur');
  const [destination, setDestination] = useState('Lucknow');
  const [date, setDate] = useState(today);
  const [at, setAt] = useState('06:00');
  const [language, setLanguage] = useState('en');
  const [brief, setBrief] = useState<any>(null);
  const [status, setStatus] = useState('');
  async function submit(e: React.FormEvent) {
    e.preventDefault();
    setBrief(null); setStatus('Checking the forecast…');
    try {
      const result = await call('/api/journey/brief', { method: 'POST', headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ source, destination, travel_date: date, departure_time: at, language }) });
      const w = result.weather_forecasts;
      if (!w.origin.live_telemetry_connected || !w.destination.live_telemetry_connected) {
        [w.origin, w.destination] = await Promise.all([direct(source, date, at), direct(destination, date, at)]);
        result.summary = language === 'hi' ? 'यह Open-Meteo का मॉडल पूर्वानुमान है, आधिकारिक IMD चेतावनी नहीं।' : 'This is an Open-Meteo model forecast, not an official IMD warning.';
      }
      setBrief(result);
      setStatus('');
    } catch (err: any) { setStatus(err.message); }
  }
  return <>
    <h1>Plan a journey</h1>
    <p>Compares both ends at your departure hour. It does not cover the road in between or your arrival time.</p>
    <form onSubmit={submit}>
      <CitySelect label="From" value={source} set={setSource} />
      <CitySelect label="To" value={destination} set={setDestination} />
      <label>Date<input type="date" required min={today} value={date} onChange={(e) => setDate(e.target.value)} /></label>
      <label>Departure (IST)<input type="time" required value={at} onChange={(e) => setAt(e.target.value)} /></label>
      <label>Summary language<select value={language} onChange={(e) => setLanguage(e.target.value)}><option value="en">English</option><option value="hi">हिन्दी</option></select></label>
      <button>Check journey</button>
    </form>
    <p role="status">{status}</p>
    {brief && <>
      <p>{brief.summary}</p>
      <Reading title={source} wx={brief.weather_forecasts.origin} />
      <Reading title={destination} wx={brief.weather_forecasts.destination} />
    </>}
  </>;
}

function Corridors() {
  const [items, setItems] = useState<any[] | null>(null);
  const [query, setQuery] = useState('');
  const [error, setError] = useState('');
  useEffect(() => { call('/api/highways').then((d) => setItems(d.items)).catch((e) => setError(e.message)); }, []);
  const shown = (items ?? []).filter((h) => `${h.code} ${h.name} ${h.state}`.toLowerCase().includes(query.toLowerCase()));
  return <>
    <h1>Highway corridors</h1>
    <p>A limited list, not national coverage. Map points are approximate markers, not road geometry, and fog sensitivity is not a live condition.</p>
    <label>Search by name or state<input value={query} onChange={(e) => setQuery(e.target.value)} /></label>
    <p role="status">{error || (items ? `${shown.length} corridors` : 'Loading corridors…')}</p>
    {shown.map((h) => <section className="reading" key={h.code}><h2>{h.name}</h2><p>{h.state}. {h.length_km} km. Fog sensitivity: {h.fog_sensitivity}.</p>
      <p><a href={`https://www.openstreetmap.org/?mlat=${h.lat}&mlon=${h.lon}#map=9/${h.lat}/${h.lon}`}>Open approximate location on a map</a></p></section>)}
  </>;
}

function Dashboard() {
  return <><div className="hero"><span>FOG AWARENESS • INDIA</span><h1>Know the conditions before you travel.</h1><p>Explore weather forecasts, plan a journey and check official advisories.</p></div>
  <div className="overview"><section className="surface"><Home /></section><section className="surface map-panel"><h2>Explore the map</h2><p className="note">Reference map only — no live fog overlay or route tracking yet.</p><iframe title="OpenStreetMap reference map of northern India" loading="lazy" src="https://www.openstreetmap.org/export/embed.html?bbox=77.0%2C25.0%2C82.0%2C29.0&amp;layer=mapnik" /><a href="/map">Explore highway corridors →</a></section></div>
  <div className="overview"><section className="surface"><Journey /></section><section className="surface"><Alerts /><h2>Quick actions</h2><div className="quick"><a href="/map">Highways</a><a href="/research">Research analytics</a><a href="/privacy">Privacy</a></div></section></div></>;
}

function Alerts() {
  const [note, setNote] = useState('Checking warning availability…');
  useEffect(() => { call('/api/warnings').then((d) => setNote(d.note)).catch(() => setNote('Could not check warning availability. Use the official sites below.')); }, []);
  return <><h1>Official alerts</h1><p role="status">{note}</p>
    <ul><li><a href="https://mausam.imd.gov.in/">India Meteorological Department</a></li><li><a href="https://nhai.gov.in/">National Highways Authority of India</a></li></ul></>;
}

const TEXT: Record<string, React.ReactNode> = {
  '/about': <><h1>About FogShield</h1><p>A fog awareness project by Priyanshi Kushwaha. It is not affiliated with any government body.</p>
    <p>Fog categories come from fixed visibility thresholds. They are not produced by a trained machine-learning model.</p></>,
  '/privacy': <><h1>Privacy</h1><p>This website does not ask for your device location or an account. The cities and times you choose are sent to the FogShield server, and city coordinates are sent to Open-Meteo, either by the server or directly by your browser. In the second case Open-Meteo also receives your IP address. The last forecast for each city is saved in this browser; clearing site data removes it.</p>
    <p>The server keeps a request log that includes your IP address. Our hosting provider may keep its own logs.</p></>,
};

export default function App() {
  const [path, setPath] = useState(window.location.pathname);
  const [theme, setTheme] = useState(() => { try { const t = localStorage.getItem('fogshield-theme'); return t === 'light' || t === 'dark' ? t : 'system'; } catch { return 'system'; } });
  useEffect(() => { try { localStorage.setItem('fogshield-theme', theme); } catch { /* storage unavailable */ } }, [theme]);
  useEffect(() => {
    const onPop = () => setPath(window.location.pathname);
    window.addEventListener('popstate', onPop);
    return () => window.removeEventListener('popstate', onPop);
  }, []);
  const route = path.replace(/\/+$/, '') || '/';
  function go(e: React.MouseEvent, to: string) {
    if (e.ctrlKey || e.metaKey || e.shiftKey) return;
    e.preventDefault(); window.history.pushState(null, '', to); setPath(to);
  }
  return <div className="site" data-theme={theme}>
    <div className="brandbar"><div><strong>◈ FogShield <em>AI</em></strong><small>Fog awareness & travel assistant</small></div><label>Appearance <select aria-label="Appearance" value={theme} onChange={e => setTheme(e.target.value)}><option value="system">System</option><option value="light">Light</option><option value="dark">Dark</option></select></label></div>
    <nav aria-label="Main">{NAV.map(([to, name]) => <a key={to} href={to} aria-current={route === to ? 'page' : undefined} onClick={(e) => go(e, to)}>{name}</a>)}</nav>
    {route === '/research' ? <Research /> : <main className={route === '/' || route === '/dashboard' ? 'wide' : ''}>
      {route === '/' || route === '/dashboard' ? <Dashboard /> : route === '/journey' ? <Journey /> : route === '/map' ? <Corridors /> : route === '/alerts' ? <Alerts /> : TEXT[route] ?? <h1>Page not found</h1>}
    </main>}
    <footer>{WARNING}</footer>
  </div>;
}
