import '../styles/Header.css'
import { NavLink, useLocation } from 'react-router-dom'
import { Home, ListChecks, Users, BarChart3 } from 'lucide-react'

const NAV_ITEMS = [
  { to: '/', label: 'Home', Icon: Home, end: true },
  { to: '/tasks', label: 'Tasks', Icon: ListChecks },
  { to: '/users', label: 'People', Icon: Users },
  { to: '/analytics', label: 'Stats', Icon: BarChart3 },
]

const HEADER_CONFIG = {
  '/': { eyebrow: 'Household', title: 'ChoreTracker' },
  '/tasks': { title: 'Tasks' },
  '/users': { title: 'People' },
  '/analytics': { title: 'Stats', subtitle: 'Household insights' },
}

function Header({ subtitle, rightAction }) {
  const location = useLocation()
  const config = HEADER_CONFIG[location.pathname] || { title: 'ChoreTracker' }
  const shownSubtitle = subtitle || config.subtitle

  return (
    <div id="navbar">
      <div id="header-top">
        <div id="header-text">
          {config.eyebrow && <span id="header-eyebrow">{config.eyebrow}</span>}
          <h1>{config.title}</h1>
          {shownSubtitle && <p>{shownSubtitle}</p>}
        </div>
        {rightAction}
      </div>
      <nav id="nav-links">
        {NAV_ITEMS.map((item) => (
          <NavLink key={item.to} to={item.to} end={item.end} className={({ isActive }) => (isActive ? 'nav-link active' : 'nav-link')}>
            <item.Icon size={18} />
            {item.label}
          </NavLink>
        ))}
      </nav>
    </div>
  )
}

export default Header
