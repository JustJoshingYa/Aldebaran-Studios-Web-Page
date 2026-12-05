import { useState, type FormEvent } from 'react'
import { useNavigate } from 'react-router'
import { normalizeCode } from '../lib/code.ts'

export default function TelemetryLookup() {
  const [input, setInput] = useState('')
  const [error, setError] = useState<string | null>(null)
  const navigate = useNavigate()

  function onSubmit(e: FormEvent) {
    e.preventDefault()
    const code = normalizeCode(input)
    if (!code) {
      setError('Codes are 12 letters and numbers, like K7QF-9XM2-PR4D.')
      return
    }
    navigate(`/telemetry/${code}`)
  }

  return (
    <section className="section">
      <div className="container narrow">
        <h1>View telemetry</h1>
        <p className="section-intro">Enter the session code shown in the app.</p>
        <form onSubmit={onSubmit} className="code-form">
          <input
            value={input}
            onChange={(e) => {
              setInput(e.target.value)
              setError(null)
            }}
            placeholder="XXXX-XXXX-XXXX"
            aria-label="Session code"
            autoComplete="off"
            spellCheck={false}
            maxLength={20}
          />
          <button type="submit" className="btn">
            View
          </button>
        </form>
        {error && <p className="error">{error}</p>}
      </div>
    </section>
  )
}
