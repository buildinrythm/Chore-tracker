import { useRef, useState } from 'react'
import { RefreshCw } from 'lucide-react'
import '../styles/PullToRefresh.css'

const PULL_THRESHOLD = 64
const MAX_PULL = 110

// Wraps a page's content so dragging down from the very top of the
// document (not just this element) refetches it, the way a native app
// would. html/body sets overscroll-behavior-y: none, so there's no native
// bounce to fight - this is the only pull feedback the page gets.
function PullToRefresh({ onRefresh, children }) {
  const [pull, setPull] = useState(0)
  const [dragging, setDragging] = useState(false)
  const [refreshing, setRefreshing] = useState(false)
  const startY = useRef(null)

  function handleTouchStart(e) {
    if (refreshing || window.scrollY > 0) {
      startY.current = null
      return
    }
    startY.current = e.touches[0].clientY
    setDragging(true)
  }

  function handleTouchMove(e) {
    if (startY.current === null) return
    const delta = e.touches[0].clientY - startY.current
    setPull(delta <= 0 ? 0 : Math.min(MAX_PULL, delta * 0.5))
  }

  async function handleTouchEnd() {
    if (startY.current === null) return
    startY.current = null
    setDragging(false)
    if (pull >= PULL_THRESHOLD) {
      setRefreshing(true)
      setPull(PULL_THRESHOLD)
      try {
        await onRefresh()
      } finally {
        setRefreshing(false)
        setPull(0)
      }
    } else {
      setPull(0)
    }
  }

  const offset = refreshing ? PULL_THRESHOLD : pull
  const transition = dragging ? 'none' : undefined

  return (
    <div
      className="pull-to-refresh"
      onTouchStart={handleTouchStart}
      onTouchMove={handleTouchMove}
      onTouchEnd={handleTouchEnd}
      onTouchCancel={handleTouchEnd}
    >
      <div
        className={`pull-to-refresh-indicator${offset > 0 ? ' visible' : ''}${refreshing ? ' spinning' : ''}`}
        style={{ transform: `translateY(${offset - 36}px)`, transition }}
        aria-hidden="true"
      >
        <RefreshCw size={18} />
      </div>
      <div className="pull-to-refresh-content" style={{ paddingTop: offset, transition }}>
        {children}
      </div>
    </div>
  )
}

export default PullToRefresh
