import { useCallback, useEffect, useState } from 'react'
import { supabase } from '../supabase.js'
import { endOfWeek } from '../lib/chores.js'

export function useChoreData() {
  const [household, setHousehold] = useState(null)
  const [me, setMe] = useState(null)
  const [rooms, setRooms] = useState([])
  const [tasks, setTasks] = useState([])
  const [members, setMembers] = useState([])
  const [logs, setLogs] = useState([])
  const [notifications, setNotifications] = useState([])
  const [loading, setLoading] = useState(true)

  const fetchAll = useCallback(async () => {
    const { data: { user } } = await supabase.auth.getUser()
    if (!user) {
      setLoading(false)
      return
    }

    const meRes = await supabase.from('users').select('*').eq('id', user.id).maybeSingle()
    if (meRes.error) console.log(meRes.error)

    // A row with no household_id (just removed, or never finished
    // onboarding) is treated the same as no row at all - straight back to
    // Onboarding rather than a broken, household-less dashboard.
    if (!meRes.data || !meRes.data.household_id) {
      setMe(null)
      setHousehold(null)
      setLoading(false)
      return
    }
    setMe(meRes.data)

    const [householdRes, roomsRes, tasksRes, membersRes, logsRes, notificationsRes] = await Promise.all([
      supabase.from('households').select('*').eq('id', meRes.data.household_id).maybeSingle(),
      supabase.from('rooms').select('*').order('position'),
      supabase.from('tasks').select('*').order('created_at'),
      supabase.from('users').select('*').order('created_at'),
      supabase.from('logs').select('*').order('completed_at'),
      supabase.from('notifications').select('*').order('created_at', { ascending: false }),
    ])

    if (householdRes.error) console.log(householdRes.error)
    else setHousehold(householdRes.data)

    if (roomsRes.error) console.log(roomsRes.error)
    else setRooms(roomsRes.data)

    if (tasksRes.error) console.log(tasksRes.error)
    else setTasks(tasksRes.data)

    if (membersRes.error) console.log(membersRes.error)
    else setMembers(membersRes.data)

    if (logsRes.error) console.log(logsRes.error)
    else setLogs(logsRes.data)

    if (notificationsRes.error) console.log(notificationsRes.error)
    else setNotifications(notificationsRes.data)

    setLoading(false)
  }, [])

  useEffect(() => {
    // eslint-disable-next-line react-hooks/set-state-in-effect -- one-time fetch on mount, no data-fetching library in use
    fetchAll()
  }, [fetchAll])

  async function createHousehold(name) {
    const { error } = await supabase.rpc('create_household', { household_name: name })
    if (error) console.log(error)
    else await fetchAll()
    return { error }
  }

  async function joinHousehold(code) {
    const { error } = await supabase.rpc('join_household', { code })
    if (error) console.log(error)
    else await fetchAll()
    return { error }
  }

  async function addRoom(name) {
    const nextPosition = rooms.length > 0 ? Math.max(...rooms.map((room) => room.position ?? 0)) + 1 : 0
    const { data, error } = await supabase.from('rooms').insert({
      name,
      household_id: household.id,
      decay_rate: 7,
      last_cleaned: new Date().toISOString(),
      position: nextPosition,
    }).select().single()
    if (error) console.log(error)
    else await fetchAll()
    return { error, data }
  }

  // Optimistically reorders locally first so the drag feels immediate, then
  // persists each room's new position - reverting on failure.
  async function reorderRooms(orderedRoomIds) {
    const previousRooms = rooms
    const reordered = orderedRoomIds
      .map((roomId, index) => {
        const room = rooms.find((item) => item.id === roomId)
        return room ? { ...room, position: index } : null
      })
      .filter(Boolean)
    setRooms(reordered)

    const results = await Promise.all(
      orderedRoomIds.map((roomId, index) =>
        supabase.from('rooms').update({ position: index }).eq('id', roomId)
      )
    )
    const failed = results.find((result) => result.error)
    if (failed) {
      console.log(failed.error)
      setRooms(previousRooms)
    }
    return { error: failed ? failed.error : null }
  }

  async function updateRoom(roomId, { name, decayRate }) {
    const { error } = await supabase
      .from('rooms')
      .update({ name, decay_rate: decayRate })
      .eq('id', roomId)
    if (error) console.log(error)
    else await fetchAll()
    return { error }
  }

  async function deleteRoom(roomId) {
    const { error } = await supabase.from('rooms').delete().eq('id', roomId)
    if (error) console.log(error)
    else await fetchAll()
    return { error }
  }

  async function markRoomCleaned(roomId) {
    const { error } = await supabase
      .from('rooms')
      .update({ last_cleaned: new Date().toISOString() })
      .eq('id', roomId)
    if (error) console.log(error)
    else await fetchAll()
    return { error }
  }

  async function addTask({ roomId, name, assignedTo, frequency, dueDate }) {
    const { error } = await supabase.from('tasks').insert({
      room_id: roomId,
      household_id: household.id,
      name,
      assigned_to: assignedTo || null,
      frequency: frequency || null,
      due_date: frequency ? null : (dueDate || null),
    })
    if (error) console.log(error)
    else await fetchAll()
    return { error }
  }

  // room is optional, created_by tracks who asked for it (for "Waiting on
  // others"), and a one-off chore always gets a due date - defaulting to
  // the end of this week when none is given.
  async function addChore({ name, roomId, assignedTo, dueDate, frequency, rotation, description }) {
    const { data, error } = await supabase.from('tasks').insert({
      household_id: household.id,
      room_id: roomId || null,
      name,
      description: description?.trim() || null,
      assigned_to: assignedTo || null,
      created_by: me.id,
      frequency: frequency || null,
      due_date: frequency ? null : (dueDate || endOfWeek().toISOString().slice(0, 10)),
      rotation: rotation && rotation.length > 0 ? rotation : null,
    }).select().single()
    if (error) console.log(error)
    else await fetchAll()
    return { error, data }
  }

  async function updateChore(choreId, { name, roomId, assignedTo, dueDate, frequency, rotation, description }) {
    const { error } = await supabase
      .from('tasks')
      .update({
        name,
        room_id: roomId || null,
        description: description?.trim() || null,
        assigned_to: assignedTo || null,
        frequency: frequency || null,
        due_date: frequency ? null : (dueDate || endOfWeek().toISOString().slice(0, 10)),
        rotation: rotation && rotation.length > 0 ? rotation : null,
      })
      .eq('id', choreId)
    if (error) console.log(error)
    else await fetchAll()
    return { error }
  }

  async function deleteChore(choreId) {
    const { error } = await supabase.from('tasks').delete().eq('id', choreId)
    if (error) console.log(error)
    else await fetchAll()
    return { error }
  }

  // Credits whoever actually ticked it off (auth.uid(), inside the RPC) and
  // advances the chore's rotation, if it has one - both handled server-side
  // in one transaction so they can't drift apart.
  async function completeChore(chore) {
    const { error } = await supabase.rpc('complete_chore', { chore_id: chore.id })
    if (error) console.log(error)
    else await fetchAll()
    return { error }
  }

  // "I'll do it" on an unassigned chore.
  async function claimChore(chore) {
    const { error } = await supabase.rpc('claim_chore', { chore_id: chore.id })
    if (error) console.log(error)
    else await fetchAll()
    return { error }
  }

  // "Ask [name]" from Mum's "Waiting on others" - handing an unclaimed
  // chore to a specific person, as opposed to claiming it for yourself.
  async function assignChore(chore, userId) {
    const { error } = await supabase.from('tasks').update({ assigned_to: userId }).eq('id', chore.id)
    if (error) console.log(error)
    else await fetchAll()
    return { error }
  }

  // Moves a rotating chore's turn on without crediting anyone.
  async function skipTurn(chore) {
    const { error } = await supabase.rpc('skip_turn', { chore_id: chore.id })
    if (error) console.log(error)
    else await fetchAll()
    return { error }
  }

  async function markNotificationRead(notificationId) {
    setNotifications((current) =>
      current.map((item) => (item.id === notificationId && !item.read_at
        ? { ...item, read_at: new Date().toISOString() }
        : item))
    )
    const { error } = await supabase
      .from('notifications')
      .update({ read_at: new Date().toISOString() })
      .eq('id', notificationId)
      .is('read_at', null)
    if (error) console.log(error)
    return { error }
  }

  async function markAllNotificationsRead() {
    const unreadIds = notifications.filter((item) => !item.read_at).map((item) => item.id)
    if (unreadIds.length === 0) return { error: null }

    const readAt = new Date().toISOString()
    setNotifications((current) =>
      current.map((item) => (unreadIds.includes(item.id) ? { ...item, read_at: readAt } : item))
    )
    const { error } = await supabase
      .from('notifications')
      .update({ read_at: readAt })
      .in('id', unreadIds)
    if (error) console.log(error)
    return { error }
  }

  async function updateTask(taskId, { name, roomId, assignedTo, frequency, dueDate }) {
    const { error } = await supabase
      .from('tasks')
      .update({
        name,
        room_id: roomId,
        assigned_to: assignedTo || null,
        frequency: frequency || null,
        due_date: frequency ? null : (dueDate || null),
      })
      .eq('id', taskId)
    if (error) console.log(error)
    else await fetchAll()
    return { error }
  }

  async function deleteTask(taskId) {
    const { error } = await supabase.from('tasks').delete().eq('id', taskId)
    if (error) console.log(error)
    else await fetchAll()
    return { error }
  }

  // Kept for TasksPage, which still calls this directly - it now just
  // forwards to completeChore, which correctly credits whoever tapped it
  // (not whoever the chore was assigned to) and advances any rotation.
  // TasksPage switches to calling completeChore directly in Phase 5.
  async function markTaskComplete(task) {
    return completeChore(task)
  }

  // Any household member can remove any other member, including
  // themselves ("leave household") - there's no separate admin role.
  async function removeMember(memberId) {
    const { error } = await supabase.rpc('remove_member', { member_id: memberId })
    if (error) console.log(error)
    else await fetchAll()
    return { error }
  }

  async function updateMyProfile({ name, avatar }) {
    if (!me) return { error: new Error('Not in a household yet') }
    const { error } = await supabase.from('users').update({ name, avatar }).eq('id', me.id)
    if (error) console.log(error)
    else await fetchAll()
    return { error }
  }

  return {
    household,
    me,
    rooms,
    tasks,
    members,
    logs,
    notifications,
    loading,
    refetch: fetchAll,
    createHousehold,
    joinHousehold,
    addRoom,
    updateRoom,
    deleteRoom,
    reorderRooms,
    markRoomCleaned,
    addTask,
    updateTask,
    deleteTask,
    markTaskComplete,
    addChore,
    updateChore,
    deleteChore,
    completeChore,
    claimChore,
    assignChore,
    skipTurn,
    markNotificationRead,
    markAllNotificationsRead,
    removeMember,
    updateMyProfile,
  }
}
