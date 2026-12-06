import { lazy, Suspense, useEffect, useMemo, useState } from 'react'
import { Link, useParams } from 'react-router'
import { CartesianGrid, Line, LineChart, ResponsiveContainer, Tooltip, XAxis, YAxis } from 'recharts'
import { api, ApiError, modelUrl, type SessionSummary, type TelemetryPoint } from '../lib/api.ts'
import { formatCode, normalizeCode } from '../lib/code.ts'

// three.js is large; only download it when this session actually has a model.
const ModelViewer = lazy(() => import('../components/ModelViewer.tsx'))

type State =
  | { kind: 'loading' }
  | { kind: 'error'; message: string }
  | { kind: 'ready'; session: SessionSummary; points: TelemetryPoint[]; truncated: boolean }

const fmtTime = (ms: number) => new Date(ms).toLocaleTimeString([], { hour: '2-digit', minute: '2-digit' })

export default function TelemetrySession() {
  const { code: raw = '' } = useParams()
  const code = normalizeCode(raw)
  const [state, setState] = useState<State>({ kind: 'loading' })

  useEffect(() => {
    if (!code) return
    let cancelled = false
    setState({ kind: 'loading' })
    Promise.all([api.session(code), api.telemetry(code)])
      .then(([session, t]) => {
        if (!cancelled) setState({ kind: 'ready', session, points: t.points, truncated: t.truncated })
      })
      .catch((err: unknown) => {
        if (cancelled) return
        const message =
          err instanceof ApiError && err.status === 404
            ? 'No session found with that code. Check it and try again.'
            : 'Could not load telemetry right now.'
        setState({ kind: 'error', message })
      })
    return () => {
      cancelled = true
    }
  }, [code])

  // Numeric readings become charts, one per metric. Readings with no value are listed as events.
  const { series, events } = useMemo(() => {
    const series = new Map<string, { t: number; v: number }[]>()
    const events: TelemetryPoint[] = []
    if (state.kind === 'ready') {
      for (const p of state.points) {
        if (p.value === null) {
          events.push(p)
          continue
        }
        const arr = series.get(p.metric) ?? []
        arr.push({ t: Date.parse(p.time), v: p.value })
        series.set(p.metric, arr)
      }
    }
    return { series: [...series.entries()], events }
  }, [state])

  if (!code) return <Message text="That isn’t a valid session code." />
  if (state.kind === 'loading') return <Message text="Loading…" plain />
  if (state.kind === 'error') return <Message text={state.message} />

  const { session } = state
  return (
    <section className="section">
      <div className="container">
        <p className="eyebrow">Session</p>
        <h1 className="mono">{formatCode(session.code)}</h1>
        <dl className="meta">
          {Object.entries(session.device).map(([k, v]) => (
            <div key={k}>
              <dt>{k}</dt>
              <dd>{String(v)}</dd>
            </div>
          ))}
          <div>
            <dt>started</dt>
            <dd>{new Date(session.createdAt).toLocaleString()}</dd>
          </div>
          <div>
            <dt>last upload</dt>
            <dd>{new Date(session.lastSeenAt).toLocaleString()}</dd>
          </div>
        </dl>

        <ModelCard session={session} />

        {state.truncated && <p className="error">Showing the first 10,000 readings only.</p>}
        {series.length === 0 && events.length === 0 && <p>No readings uploaded yet.</p>}

        <div className="charts">
          {series.map(([metric, data]) => (
            <article key={metric} className="card">
              <h3>{metric}</h3>
              <ResponsiveContainer width="100%" height={220}>
                <LineChart data={data} margin={{ top: 8, right: 8, bottom: 0, left: -16 }}>
                  <CartesianGrid stroke="var(--border)" vertical={false} />
                  <XAxis dataKey="t" type="number" domain={['dataMin', 'dataMax']} scale="time" tickFormatter={fmtTime} stroke="var(--text)" fontSize={12} />
                  <YAxis stroke="var(--text)" fontSize={12} domain={['auto', 'auto']} />
                  <Tooltip labelFormatter={(t) => new Date(Number(t)).toLocaleString()} />
                  <Line type="monotone" dataKey="v" name={metric} stroke="var(--accent)" dot={false} strokeWidth={2} isAnimationActive={false} />
                </LineChart>
              </ResponsiveContainer>
            </article>
          ))}
        </div>

        {events.length > 0 && (
          <>
            <h2>Events</h2>
            <table className="events">
              <thead>
                <tr>
                  <th>Time</th>
                  <th>Metric</th>
                  <th>Data</th>
                </tr>
              </thead>
              <tbody>
                {events.map((e, i) => (
                  <tr key={i}>
                    <td>{new Date(e.time).toLocaleString()}</td>
                    <td>{e.metric}</td>
                    <td className="mono">{e.data === null ? '' : JSON.stringify(e.data)}</td>
                  </tr>
                ))}
              </tbody>
            </table>
          </>
        )}
      </div>
    </section>
  )
}

// The session's STL model: 3D preview and download, or why there isn't one (D11-D13).
function ModelCard({ session }: { session: SessionSummary }) {
  const { modelUpdatedAt } = session
  const url = modelUpdatedAt ? modelUrl(session.code, modelUpdatedAt) : null

  return (
    <article className="card model" aria-labelledby="model-heading">
      <div className="model-head">
        <div>
          <h2 id="model-heading">Model</h2>
          <p>
            {modelUpdatedAt
              ? `Uploaded at ${new Date(modelUpdatedAt).toLocaleTimeString([], { hour: '2-digit', minute: '2-digit' })}. Drag to rotate, scroll or pinch to zoom.`
              : session.endedAt
                ? 'This session has ended, so its model was removed.'
                : 'No model yet. Press Upload in the app to share it here.'}
          </p>
        </div>
        {url && (
          <a className="btn" href={url} download={`${formatCode(session.code)}.stl`}>
            Download STL
          </a>
        )}
      </div>
      {url && (
        <Suspense fallback={<div className="model-view" />}>
          <ModelViewer key={url} url={url} />
        </Suspense>
      )}
    </article>
  )
}

function Message({ text, plain }: { text: string; plain?: boolean }) {
  return (
    <section className="section">
      <div className="container narrow">
        <p>{text}</p>
        {!plain && (
          <Link to="/telemetry" className="btn">
            Try another code
          </Link>
        )}
      </div>
    </section>
  )
}
