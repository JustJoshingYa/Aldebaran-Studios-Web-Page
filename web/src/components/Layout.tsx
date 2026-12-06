// The frame around every page: header with navigation, the page itself, footer.
// main.tsx renders this for every route; <Outlet /> is where the current page appears.
// See docs/BUILD-GUIDE.md, step 2.
import { Outlet } from 'react-router'

export default function Layout() {
  return (
    <>
      {/* TODO(step 2): a <header> with the product name and links to "/" and "/telemetry".
          Use <NavLink> from 'react-router' instead of <a>: it changes page without a reload,
          and adds class="active" to the link for the current page, so you can style it. */}
      <main>
        <Outlet />
      </main>
      {/* TODO(step 2): a <footer> with © year and the studio name (from site.ts). */}
    </>
  )
}
