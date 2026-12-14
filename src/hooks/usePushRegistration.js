import { useEffect } from 'react'
import { useNavigate } from 'react-router-dom'
import { Capacitor } from '@capacitor/core'
import { PushNotifications } from '@capacitor/push-notifications'
import { supabase } from '../supabase.js'

// Registers this device for push once we know who's signed in, and routes
// a tapped notification to its chore. No-ops in the browser (dev server,
// `vite preview`) - push only exists on the native Android/iOS builds.
export function usePushRegistration(me) {
  const navigate = useNavigate()

  useEffect(() => {
    if (!me || !Capacitor.isNativePlatform()) return

    let cancelled = false

    async function register() {
      let permission = await PushNotifications.checkPermissions()
      if (permission.receive === 'prompt') {
        permission = await PushNotifications.requestPermissions()
      }
      if (cancelled || permission.receive !== 'granted') return
      await PushNotifications.register()
    }
    register()

    const registrationListener = PushNotifications.addListener('registration', async (token) => {
      const { error } = await supabase.rpc('register_device_token', {
        p_token: token.value,
        p_platform: Capacitor.getPlatform(),
      })
      if (error) console.log(error)
    })

    const registrationErrorListener = PushNotifications.addListener('registrationError', (error) => {
      console.log('Push registration error', error)
    })

    const tapListener = PushNotifications.addListener('pushNotificationActionPerformed', (action) => {
      const taskId = action.notification?.data?.task_id
      if (taskId) navigate(`/chores/${taskId}`)
    })

    return () => {
      cancelled = true
      registrationListener.remove()
      registrationErrorListener.remove()
      tapListener.remove()
    }
    // Re-run only when the signed-in user changes, not on every refetch
    // that returns a new `me` object with the same id.
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [me?.id, navigate])
}
