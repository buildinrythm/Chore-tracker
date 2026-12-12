import '../styles/Header.css'
import { useLocation } from 'react-router-dom'
import BottomNav from './BottomNav.jsx'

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
      <BottomNav />
    </div>
  )
}

export default Header
