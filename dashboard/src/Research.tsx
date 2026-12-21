import React, { useEffect, useState } from 'react';

type TabKey = 'highways' | 'analytics' | 'replay' | 'competitors' | 'quality' | 'warnings';

const API_BASE = import.meta.env.VITE_API_BASE_URL || '';
const API_TIMEOUT_MS = 70_000;
const API_RETRY_DELAY_MS = 1_500;

async function fetchApi(path: string): Promise<Response> {
  for (let attempt = 1; attempt <= 2; attempt += 1) {
    const controller = new AbortController();
    const timeout = window.setTimeout(() => controller.abort(), API_TIMEOUT_MS);
    try {
      const response = await fetch(`${API_BASE}${path}`, { signal: controller.signal });
      if (attempt === 1 && [502, 503, 504].includes(response.status)) {
        await new Promise((resolve) => window.setTimeout(resolve, API_RETRY_DELAY_MS));
        continue;
      }
      return response;
    } catch (error) {
      if (attempt === 2) throw error;
      await new Promise((resolve) => window.setTimeout(resolve, API_RETRY_DELAY_MS));
    } finally {
      window.clearTimeout(timeout);
    }
  }
  throw new Error('Backend request failed after retry.');
}

export default function Research() {
  const [tab, setTab] = useState<TabKey>('highways');
  const [highways, setHighways] = useState<any[]>([]);
  const [accidents, setAccidents] = useState<any[]>([]);
  const [replay, setReplay] = useState<any[]>([]);
  const [competitors, setCompetitors] = useState<any[]>([]);
  const [warnings, setWarnings] = useState<any>(null);
  const [quality, setQuality] = useState<any>(null);
  const [error, setError] = useState<string | null>(null);

  useEffect(() => {
    setError(null);
    const load = async () => {
      try {
        if (tab === 'warnings') {
          const r = await fetchApi('/api/warnings');
          if (!r.ok) throw new Error(`Warnings HTTP ${r.status}`);
          setWarnings(await r.json());
        } else if (tab === 'highways') {
          const r = await fetchApi('/api/highways');
          const d = await r.json();
          setHighways(d.items || []);
        } else if (tab === 'analytics') {
          const r = await fetchApi('/api/accidents');
          const d = await r.json();
          setAccidents(d.series || []);
        } else if (tab === 'replay') {
          const r = await fetchApi('/api/replay');
          const d = await r.json();
          setReplay(d.items || []);
        } else if (tab === 'competitors') {
          const r = await fetchApi('/api/competitors');
          const d = await r.json();
          setCompetitors(d.items || []);
        } else if (tab === 'quality') {
          const r = await fetchApi('/api/data-quality');
          setQuality(await r.json());
        }
      } catch (e: any) {
        setError(e?.message || 'Backend unreachable. Start FastAPI on port 8000.');
      }
    };
    load();
  }, [tab]);

  return (
    <div className="container">
      <header>
        <div>
          <h1 style={{ margin: 0 }}>FogShield — Research Dashboard</h1>
          <div className="muted">Does not guarantee safe travel or prevent accidents. Verify official warnings at mausam.imd.gov.in.</div>
        </div>
        <span className="badge">v0.3.0-final</span>
      </header>

      <div className="tabs">
        {(['highways', 'analytics', 'replay', 'competitors', 'quality', 'warnings'] as TabKey[]).map((k) => (
          <button key={k} className={`tab ${tab === k ? 'active' : ''}`} onClick={() => setTab(k)}>
            {k.toUpperCase()}
          </button>
        ))}
      </div>

      {error && <div className="card" style={{ borderColor: '#ef4444' }}>Error: {error}</div>}

      {tab === 'warnings' && <div className="card"><h2>Official warning references</h2><p>{warnings?.note || 'Loading warning availability…'}</p><a href="https://mausam.imd.gov.in/">Verify with IMD</a></div>}
      {tab === 'highways' && (
        <div className="card">
          <h2>Highways & Corridor Registry (Approximate Markers)</h2>
          <table>
            <thead><tr><th>Code</th><th>Name</th><th>State</th><th>Length (km)</th><th>Sensitivity</th><th>Status</th></tr></thead>
            <tbody>
              {highways.map((h) => (
                <tr key={h.code}>
                  <td>{h.code}</td><td>{h.name}</td><td>{h.state}</td><td>{h.length_km}</td>
                  <td>{h.fog_sensitivity}</td><td><span className="badge">{h.verification_status}</span></td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      )}

      {tab === 'analytics' && (
        <div className="card">
          <h2>Historical Fog Accident Series (2012–2026)</h2>
          <p className="muted">2012–2013 entries are missing; 2025 fog subset unaudited; 2026 pending without synthetic imputation.</p>
          <table>
            <thead><tr><th>Year</th><th>Row Data</th></tr></thead>
            <tbody>
              {accidents.map((row, idx) => (
                <tr key={idx}><td>{row.year || '-'}</td><td>{JSON.stringify(row)}</td></tr>
              ))}
            </tbody>
          </table>
        </div>
      )}

      {tab === 'replay' && (
        <div>
          {replay.map((item) => (
            <div className="card" key={item.id}>
              <h3>{item.title}</h3>
              <div className="muted">{item.region} · {item.season} · <span className="badge">{item.verification_status}</span></div>
              <ul>
                {(item.timeline || []).map((t: any, i: number) => (
                  <li key={i}><strong>{t.stage}:</strong> {t.visibility_note} ({t.data_status})</li>
                ))}
              </ul>
              <div className="muted">{item.disclaimer}</div>
            </div>
          ))}
        </div>
      )}

      {tab === 'competitors' && (
        <div className="card">
          <h2>Evidence-Based Ecosystem Comparison</h2>
          <table>
            <thead><tr><th>Platform</th><th>Details</th></tr></thead>
            <tbody>
              {competitors.map((c, idx) => (
                <tr key={idx}><td>{c.name || c.platform || idx}</td><td>{JSON.stringify(c)}</td></tr>
              ))}
            </tbody>
          </table>
        </div>
      )}

      {tab === 'quality' && (
        <div className="card">
          <h2>Data Quality Manifest</h2>
          <p className="muted">{quality?.policy}</p>
          {(quality?.datasets || []).map((ds: any) => (
            <div key={ds.file} style={{ marginBottom: 12, borderBottom: '1px solid #334155', paddingBottom: 8 }}>
              <strong>{ds.file}</strong> <span className="badge">{ds.verification_status}</span>
              <div className="muted">Coverage: {ds.coverage} | Source: {ds.source_url}</div>
              <div className="muted">Known gaps: {(ds.gaps || []).join('; ')}</div>
            </div>
          ))}
        </div>
      )}
    </div>
  );
}
