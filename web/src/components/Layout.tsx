import { NavLink, Outlet } from 'react-router'
import { site } from '../site.ts'

const YEAR = new Date().getFullYear()

export default function Layout() {
  return (
    <>
      <header className="nav">
        <div className="container nav-inner">
          <NavLink to="/" className="brand">
            {site.product}
          </NavLink>
          <nav>
            <NavLink to="/" end>
              Overview
            </NavLink>
            <NavLink to="/telemetry">Telemetry</NavLink>
          </nav>
        </div>
      </header>
      <main>
        <Outlet />
      </main>
      <footer className="footer">
        <div className="container">© {YEAR} {site.studio}</div>
      </footer>
    </>
  )
}
