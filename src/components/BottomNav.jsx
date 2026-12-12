import '../styles/Header.css'
import { NavLink } from 'react-router-dom'
import { Home, ListChecks, Users } from 'lucide-react'

const NAV_ITEMS = [
  { to: '/', label: 'Home', Icon: Home, end: true },
  { to: '/chores', label: 'Chores', Icon: ListChecks },
  { to: '/household', label: 'Household', Icon: Users },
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
