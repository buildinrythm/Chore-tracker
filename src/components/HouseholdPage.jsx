import Header from './Header.jsx'
import UsersPage from './UsersPage.jsx'
import AnalyticsPage from './AnalyticsPage.jsx'

// Temporary bridge for Phase 2 (3-tab nav): People and Stats share one tab
// now, so they share one header here too, instead of each rendering its
// own. Phase 6 replaces this whole file with the real Household page
// (This week / People / Rooms / Settings) and deletes UsersPage/AnalyticsPage.
function HouseholdPage() {
  return (
    <>
      <Header />
      <UsersPage embedded />
      <h3 className="section-label">Insights</h3>
      <AnalyticsPage embedded />
    </>
  )
}

export default HouseholdPage
