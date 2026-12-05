import { Link } from 'react-router'

export default function NotFound() {
  return (
    <section className="section">
      <div className="container narrow">
        <h1>Page not found</h1>
        <Link to="/" className="btn">
          Back home
        </Link>
      </div>
    </section>
  )
}
