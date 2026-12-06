// The browser's client for the API. See docs/BUILD-GUIDE.md, step 8.
//
// The types below describe what the API returns (docs/telemetry-api.md). They are the
// contract between the two halves of the project, so they are kept for you.
// In development, vite.config.ts forwards /api to the local API on port 3000.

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
  metrics: MetricSummary[]
}

export interface TelemetryPoint {
  time: string
  metric: string
  value: number | null
  data: unknown
}

/** Thrown when the API answers with an error, so pages can tell 404 apart from other failures. */
export class ApiError extends Error {
  status: number
  constructor(status: number, message: string) {
    super(message)
    this.status = status
  }
}

// TODO(step 8): a helper  async function get<T>(path: string): Promise<T>  that
//  - fetch(`/api${path}`)
//  - reads the JSON body
//  - throws new ApiError(res.status, body.error) when !res.ok
// and then fill in the two functions below with it.

export const api = {
  session: async (_code: string): Promise<SessionSummary> => {
    throw new Error('TODO: api.session')
  },
  telemetry: async (_code: string): Promise<{ points: TelemetryPoint[]; truncated: boolean }> => {
    throw new Error('TODO: api.telemetry')
  },
}
