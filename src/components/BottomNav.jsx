import '../styles/Header.css'
import { NavLink } from 'react-router-dom'
import { Home, ListChecks, Users, BarChart3 } from 'lucide-react'

const NAV_ITEMS = [
  { to: '/', label: 'Home', Icon: Home, end: true },
  { to: '/tasks', label: 'Tasks', Icon: ListChecks },
  { to: '/users', label: 'People', Icon: Users },
  { to: '/analytics', label: 'Stats', Icon: BarChart3 },
]

function BottomNav() {
  return (
    <nav id="nav-links">
      {NAV_ITEMS.map((item) => (
        <NavLink key={item.to} to={item.to} end={item.end} className={({ isActive }) => (isActive ? 'nav-link active' : 'nav-link')}>
          <item.Icon size={18} />
          {item.label}
        </NavLink>
      ))}
    </nav>
  )
}

export default BottomNav
