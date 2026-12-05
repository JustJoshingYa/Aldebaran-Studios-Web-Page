import { Link } from 'react-router'
import { site } from '../site.ts'

function Cards({ items }: { items: readonly { title: string; body: string }[] }) {
  return (
    <div className="cards">
      {items.map((p) => (
        <article key={p.title} className="card">
          <h3>{p.title}</h3>
          <p>{p.body}</p>
        </article>
      ))}
    </div>
  )
}

export default function Home() {
  return (
    <>
      <section className="hero">
        <div className="container">
          <p className="eyebrow">{site.studio}</p>
          <h1>{site.product}</h1>
          <p className="lede">{site.tagline}</p>
          <div className="actions">
            <a href="#how-to" className="btn">
              How it works
            </a>
            <Link to="/telemetry" className="btn btn-ghost">
              View telemetry
            </Link>
          </div>
        </div>
      </section>

      <section id="problem" className="section">
        <div className="container">
          <h2>{site.problem.heading}</h2>
          <p className="section-intro">{site.problem.intro}</p>
          <Cards items={site.problem.points} />
        </div>
      </section>

      <section id="solution" className="section alt">
        <div className="container">
          <h2>{site.solution.heading}</h2>
          <p className="section-intro">{site.solution.intro}</p>
          <Cards items={site.solution.points} />
        </div>
      </section>

      <section id="how-to" className="section">
        <div className="container">
          <h2>{site.howTo.heading}</h2>
          <ol className="steps">
            {site.howTo.steps.map((s) => (
              <li key={s.title}>
                <h3>{s.title}</h3>
                <p>{s.body}</p>
              </li>
            ))}
          </ol>
          <Link to="/telemetry" className="btn">
            Enter a session code
          </Link>
        </div>
      </section>
    </>
  )
}
