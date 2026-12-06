// "/telemetry/:code": loads one session from the API and shows it.
// See docs/BUILD-GUIDE.md, steps 8-9.
import { useParams } from 'react-router'

export default function TelemetrySession() {
  const { code = '' } = useParams() // the :code part of the URL

  // TODO(step 8): load the data
  //  - normalizeCode(code); if null, show "not a valid code"
  //  - useEffect(() => { ... }, [code]) that calls api.session(code) and api.telemetry(code)
  //  - keep a state for loading / error / ready. A 404 from the API means "no such session".
  //
  // TODO(step 8): show the session's device info and start/last-upload times.
  //
  // TODO(step 9): charts
  //  - group points by metric; points with value === null are events, not chart data
  //  - one Recharts <LineChart> per metric (https://recharts.org/en-US/examples)
  //  - a table for the events
  return (
    <section>
      <h1>Session {code}</h1>
      <p>TODO: load and show this session.</p>
    </section>
  )
}
