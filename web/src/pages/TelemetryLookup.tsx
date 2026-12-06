// "/telemetry": the visitor types a session code and goes to /telemetry/<code>.
// See docs/BUILD-GUIDE.md, step 7.

export default function TelemetryLookup() {
  // TODO(step 7):
  //  - useState for the input text and for an error message
  //  - a <form onSubmit={...}> with an <input> and a submit <button>
  //  - on submit: e.preventDefault(), then normalizeCode(input) from '../lib/code.ts'
  //      null  -> show an error message
  //      valid -> navigate(`/telemetry/${code}`) with useNavigate() from 'react-router'
  return (
    <section>
      <h1>View telemetry</h1>
      <p>TODO: code entry form</p>
    </section>
  )
}
