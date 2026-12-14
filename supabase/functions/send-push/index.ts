// Called by the `on_notification_created_send_push` Postgres trigger
// (supabase/migrations/20261214000005_push_notifications.sql) right after a
// row lands in `notifications`. Looks up who it's for, what it's about, and
// pushes it to their registered devices via FCM.
//
// Auth is a shared secret (PUSH_WEBHOOK_SECRET), not a user JWT - the
// caller is Postgres itself. Deploy with verify_jwt = false
// (see supabase/config.toml) so Supabase doesn't also demand a JWT.
import { createClient } from 'jsr:@supabase/supabase-js@2'

const WEBHOOK_SECRET = Deno.env.get('PUSH_WEBHOOK_SECRET')
const SERVICE_ACCOUNT_JSON = Deno.env.get('FCM_SERVICE_ACCOUNT_JSON')
const SUPABASE_URL = Deno.env.get('SUPABASE_URL')
const SERVICE_ROLE_KEY = Deno.env.get('SUPABASE_SERVICE_ROLE_KEY')

function base64url(bytes: Uint8Array): string {
  let str = ''
  for (const byte of bytes) str += String.fromCharCode(byte)
  return btoa(str).replace(/\+/g, '-').replace(/\//g, '_').replace(/=+$/, '')
}

function pemToArrayBuffer(pem: string): ArrayBuffer {
  const b64 = pem
    .replace(/-----BEGIN PRIVATE KEY-----/, '')
    .replace(/-----END PRIVATE KEY-----/, '')
    .replace(/\s+/g, '')
  const binary = atob(b64)
  const bytes = new Uint8Array(binary.length)
  for (let i = 0; i < binary.length; i++) bytes[i] = binary.charCodeAt(i)
  return bytes.buffer
}

// Google's server-to-server OAuth2 flow (JWT Bearer grant): sign a short-
// lived claim with the service account's private key, trade it for an
// access token scoped to Firebase Cloud Messaging.
async function getFcmAccessToken(serviceAccount: { client_email: string; private_key: string }) {
  const now = Math.floor(Date.now() / 1000)
  const encoder = new TextEncoder()
  const headerB64 = base64url(encoder.encode(JSON.stringify({ alg: 'RS256', typ: 'JWT' })))
  const claimB64 = base64url(encoder.encode(JSON.stringify({
    iss: serviceAccount.client_email,
    scope: 'https://www.googleapis.com/auth/firebase.messaging',
    aud: 'https://oauth2.googleapis.com/token',
    iat: now,
    exp: now + 3600,
  })))
  const signingInput = `${headerB64}.${claimB64}`

  const key = await crypto.subtle.importKey(
    'pkcs8',
    pemToArrayBuffer(serviceAccount.private_key),
    { name: 'RSASSA-PKCS1-v1_5', hash: 'SHA-256' },
    false,
    ['sign'],
  )
  const signature = await crypto.subtle.sign('RSASSA-PKCS1-v1_5', key, encoder.encode(signingInput))
  const jwt = `${signingInput}.${base64url(new Uint8Array(signature))}`

  const response = await fetch('https://oauth2.googleapis.com/token', {
    method: 'POST',
    headers: { 'Content-Type': 'application/x-www-form-urlencoded' },
    body: new URLSearchParams({
      grant_type: 'urn:ietf:params:oauth:grant-type:jwt-bearer',
      assertion: jwt,
    }),
  })
  if (!response.ok) {
    throw new Error(`Failed to get FCM access token: ${response.status} ${await response.text()}`)
  }
  const data = await response.json()
  return data.access_token as string
}

function notificationText(notification: { type: string }, actorName: string, taskName: string) {
  if (notification.type === 'turn_passed') {
    return `${actorName} skipped their turn on "${taskName}" - it's your turn now.`
  }
  return `${actorName} updated "${taskName}".`
}

Deno.serve(async (req) => {
  if (req.method !== 'POST') return new Response('Method not allowed', { status: 405 })
  if (!WEBHOOK_SECRET || req.headers.get('x-webhook-secret') !== WEBHOOK_SECRET) {
    return new Response('Unauthorized', { status: 401 })
  }

  const { notification_id } = await req.json()
  if (!notification_id) return new Response('Missing notification_id', { status: 400 })

  const supabase = createClient(SUPABASE_URL!, SERVICE_ROLE_KEY!)

  const { data: notification, error: notificationError } = await supabase
    .from('notifications')
    .select('id, user_id, actor_id, task_id, type')
    .eq('id', notification_id)
    .maybeSingle()

  if (notificationError || !notification) {
    console.log('send-push: notification not found', notification_id, notificationError)
    return new Response('ok', { status: 200 })
  }

  const { data: tokens } = await supabase
    .from('device_tokens')
    .select('id, token, platform')
    .eq('user_id', notification.user_id)

  if (!tokens || tokens.length === 0) return new Response('ok', { status: 200 })

  if (!SERVICE_ACCOUNT_JSON) {
    console.log('send-push: FCM_SERVICE_ACCOUNT_JSON not configured, skipping')
    return new Response('ok', { status: 200 })
  }

  const [{ data: actor }, { data: task }] = await Promise.all([
    notification.actor_id
      ? supabase.from('users').select('name').eq('id', notification.actor_id).maybeSingle()
      : Promise.resolve({ data: null }),
    notification.task_id
      ? supabase.from('tasks').select('name').eq('id', notification.task_id).maybeSingle()
      : Promise.resolve({ data: null }),
  ])

  const actorName = actor?.name?.trim() || 'Someone'
  const taskName = task?.name || 'a chore'
  const body = notificationText(notification, actorName, taskName)

  const serviceAccount = JSON.parse(SERVICE_ACCOUNT_JSON)
  const accessToken = await getFcmAccessToken(serviceAccount)

  for (const device of tokens) {
    // iOS devices can register tokens once push-notifications is wired up
    // there too, but sending to them needs an APNs key uploaded to
    // Firebase first - skip them until that's in place.
    if (device.platform !== 'android') continue

    const response = await fetch(
      `https://fcm.googleapis.com/v1/projects/${serviceAccount.project_id}/messages:send`,
      {
        method: 'POST',
        headers: {
          Authorization: `Bearer ${accessToken}`,
          'Content-Type': 'application/json',
        },
        body: JSON.stringify({
          message: {
            token: device.token,
            notification: { title: 'ChoreTracker', body },
            data: notification.task_id ? { task_id: notification.task_id } : {},
          },
        }),
      },
    )

    if (!response.ok) {
      const text = await response.text()
      console.log('send-push: FCM send failed', device.token, response.status, text)
      if (response.status === 404 || text.includes('UNREGISTERED') || text.includes('NOT_FOUND')) {
        await supabase.from('device_tokens').delete().eq('id', device.id)
      }
    }
  }

  return new Response('ok', { status: 200 })
})
