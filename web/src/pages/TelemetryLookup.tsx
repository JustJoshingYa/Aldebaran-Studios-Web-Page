import { useEffect, useMemo, useState } from 'react'
import { Link } from 'react-router'
import { api, type SessionListItem } from '../lib/api.ts'
import CodeForm from '../components/CodeForm.tsx'

const REFRESH_MS = 20_000

function ago(iso: string) {
  const s = Math.max(0, Math.round((Date.now() - Date.parse(iso)) / 1000))
  return s < 60 ? `${s} s ago` : `${Math.round(s / 60)} min ago`
}

function groupByModel(sessions: SessionListItem[]) {
  const groups = new Map<string, SessionListItem[]>()
  for (const s of sessions) {
    const model = typeof s.device.model === 'string' ? s.device.model : 'Unknown device'
    const list = groups.get(model) ?? []
    list.push(s)
    groups.set(model, list)
  }
  return [...groups.entries()]
}

export default function TelemetryLookup() {
  const [sessions, setSessions] = useState<SessionListItem[] | null>(null) // null = loading
  const [failed, setFailed] = useState(false)

  useEffect(() => {
    let cancelled = false
    const load = () =>
      api
        .activeSessions()
        .then((r) => {
          if (cancelled) return
          setSessions(r.sessions)
          setFailed(false)
        })
        .catch(() => {
          if (!cancelled) setFailed(true)
        })

    load()
    const timer = setInterval(load, REFRESH_MS)
    return () => {
      cancelled = true
      clearInterval(timer)
    }
  }, [])

  const groups = useMemo(() => groupByModel(sessions ?? []), [sessions])

  return (
    <section className="section">
      <div className="container">
        <h1>Active sessions</h1>
        <p className="section-intro">Phones that uploaded in the last 5 minutes. Updates every 20 seconds.</p>

        {failed && <p className="error">Couldn’t load sessions right now.</p>}
        {sessions === null && !failed && <p>Loading…</p>}
        {sessions?.length === 0 && <p className="empty">No active sessions right now.</p>}

        <div className="device-grid">
          {groups.map(([model, list]) => (
            <article key={model} className="card">
              <h3>{model}</h3>
              <ul className="session-list">
                {list.map((s) => (
                  <li key={s.code}>
                    <Link to={`/telemetry/${s.code}`} className="mono">{s.display}</Link>
                    <span>{ago(s.lastSeenAt)}</span>
                  </li>
                ))}
              </ul>
            </article>
          ))}
        </div>

        <h2>Have an older code?</h2>
        <CodeForm />
      </div>
    </section>
  )
}