import { useState, type FormEvent } from 'react'
import { useNavigate } from 'react-router'
import { normalizeCode } from '../lib/code.ts'

export default function CodeForm() {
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
    <>
      <form onSubmit={onSubmit} className="code-form">
        {/* the same <input> and <button> as now, unchanged */}
      </form>
      {error && <p className="error">{error}</p>}
    </>
  )
}