// Typed client for the read-only endpoints the website uses.
// Request/response shapes are documented in docs/telemetry-api.md.

export interface MetricSummary {
  metric: string
  count: number
  first: string
  last: string
}

export interface SessionSummary {
  code: string
  display: string
  device: Record<string, unknown>
  createdAt: string
  lastSeenAt: string
  /** When the app reported it closed; null while running. */
  endedAt: string | null
  /** When the current model was uploaded; null when there is no downloadable model. */
  modelUpdatedAt: string | null
  metrics: MetricSummary[]
}

/**
 * Where a session's STL model downloads from. The version (its upload time) makes the URL
 * change whenever a new model is uploaded, so browsers never reuse an old copy.
 */
export function modelUrl(code: string, version: string): string {
  return `/api/sessions/${code}/model?v=${encodeURIComponent(version)}`
}

export interface TelemetryPoint {
  time: string
  metric: string
  value: number | null
  data: unknown
}

export interface SessionListItem {
  code: string
  display: string
  device: Record<string, unknown>
  createdAt: string
  lastSeenAt: string
}

export class ApiError extends Error {
  status: number
  constructor(status: number, message: string) {
    super(message)
    this.status = status
  }
}

async function get<T>(path: string): Promise<T> {
  const res = await fetch(`/api${path}`)
  const body = await res.json().catch(() => ({}))
  if (!res.ok) throw new ApiError(res.status, body.error ?? `Request failed (${res.status})`)
  return body as T
}

export const api = {
  session: (code: string) => get<SessionSummary>(`/sessions/${code}`),
  telemetry: (code: string) =>
    get<{ points: TelemetryPoint[]; truncated: boolean }>(`/sessions/${code}/telemetry`),
  activeSessions: (minutes = 5) =>
    get<{ sessions: SessionListItem[] }>(`/sessions?activeMinutes=${minutes}`),
}
