import { useState, useEffect } from 'react'
import { BrowserRouter, Routes, Route, Navigate } from 'react-router-dom'
import { supabase } from './supabase.js'
import Dashboard from './components/Dashboard.jsx'
import Login from './components/Login.jsx'
import Onboarding from './components/Onboarding.jsx'
import TasksPage from './components/TasksPage.jsx'
import ChoreDetails from './components/ChoreDetails.jsx'
import HouseholdPage from './components/HouseholdPage.jsx'
import { useChoreData } from './hooks/useChoreData.js'
import { usePushRegistration } from './hooks/usePushRegistration.js'

// Rendered inside BrowserRouter purely so the push hook can navigate on a
// notification tap - useNavigate only works below the router.
function PushNotificationsBridge({ me }) {
  usePushRegistration(me)
  return null
}

function AuthenticatedApp() {
  const { me, loading, createHousehold, joinHousehold } = useChoreData()

  if (loading) return null
  if (!me) return <Onboarding onCreate={createHousehold} onJoin={joinHousehold} />

  return (
    <BrowserRouter>
      <PushNotificationsBridge me={me} />
      <Routes>
        <Route path="/" element={<Dashboard />} />
        <Route path="/chores" element={<TasksPage />} />
        <Route path="/chores/:id" element={<ChoreDetails />} />
        <Route path="/household" element={<HouseholdPage />} />
        <Route path="/tasks" element={<Navigate to="/chores" replace />} />
        <Route path="/users" element={<Navigate to="/household" replace />} />
        <Route path="/analytics" element={<Navigate to="/household" replace />} />
      </Routes>
    </BrowserRouter>
  )
}

function App() {
  const [session, setSession] = useState(null)
  const [checkedSession, setCheckedSession] = useState(false)

  useEffect(() => {
    supabase.auth.getSession().then(({ data: { session } }) => {
      setSession(session)
      setCheckedSession(true)
    })

    const { data: subscription } = supabase.auth.onAuthStateChange((_event, session) => {
      setSession(session)
    })

    return () => subscription.subscription.unsubscribe()
  }, [])

  function handleSession(session) {
    setSession(session)
  }

  if (!checkedSession) return null
  if (!session) return <Login onSession={handleSession} />

  return <AuthenticatedApp />
}

export default App
