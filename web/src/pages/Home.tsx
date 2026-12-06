// The pitch page at "/". See docs/BUILD-GUIDE.md, steps 1-3.
import { site } from '../site.ts'

export default function Home() {
  return (
    <section>
      <p>{site.studio}</p>
      <h1>{site.product}</h1>
      <p>{site.tagline}</p>

      {/* TODO(step 1): sections for the problem, how you solve it, and how to use it.
          Read the text from site.ts, and use .map() to turn each list into elements:
            {site.problem.points.map((p) => <article key={p.title}>...</article>)}
          Once the same card markup appears twice, move it into its own component,
          e.g. function Cards({ items }) { ... }, and reuse it.

          TODO(step 3): a button linking to /telemetry. Use <Link to="/telemetry"> from 'react-router'. */}
    </section>
  )
}
