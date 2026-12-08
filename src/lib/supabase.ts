import {
  createClient,
  type AuthChangeEvent,
  type Session,
  type SupabaseClient,
} from '@supabase/supabase-js'

const supabaseUrl = import.meta.env.VITE_SUPABASE_URL as string | undefined
const supabaseAnonKey = import.meta.env.VITE_SUPABASE_ANON_KEY as string | undefined

function createClientSafely(): SupabaseClient | null {
  if (!supabaseUrl || !supabaseAnonKey) return null
  try {
    return createClient(supabaseUrl, supabaseAnonKey, {
      auth: {
        detectSessionInUrl: true,
        flowType: 'implicit',
      },
    })
  } catch {
    return null
  }
}

export const supabase = createClientSafely()

export function isSupabaseConfigured(): boolean {
  return supabase !== null
}

function resetRedirectUrl(): string {
  const configured = (import.meta.env.VITE_PUBLIC_APP_URL as string | undefined)?.replace(/\/+$/, '')
  const origin = configured || (typeof window !== 'undefined' ? window.location.origin : '')
  return `${origin}/reset-password`
}

export async function requestSupabasePasswordReset(email: string): Promise<void> {
  if (!supabase) throw new Error('Supabase is not configured.')
  const { error } = await supabase.auth.resetPasswordForEmail(email.trim(), {
    redirectTo: resetRedirectUrl(),
  })
  if (error) throw new Error(error.message)
}

export async function getSupabaseSession(): Promise<Session | null> {
  if (!supabase) return null
  const { data, error } = await supabase.auth.getSession()
  if (error) return null
  return data.session
}

export async function restoreSupabaseRecoverySession(): Promise<Session | null> {
  if (!supabase) return null

  const existing = await getSupabaseSession()
  if (existing) return existing

  if (typeof window === 'undefined') return null
  const hash = new URLSearchParams(window.location.hash.replace(/^#/, ''))
  const accessToken = hash.get('access_token')
  const refreshToken = hash.get('refresh_token')
  if (!accessToken || !refreshToken) return null

  const { data, error } = await supabase.auth.setSession({
    access_token: accessToken,
    refresh_token: refreshToken,
  })
  if (error) return null
  return data.session
}

export async function updateSupabasePassword(password: string): Promise<Session> {
  if (!supabase) throw new Error('Supabase is not configured.')
  const { error } = await supabase.auth.updateUser({ password })
  if (error) throw new Error(error.message)

  const session = await getSupabaseSession()
  if (!session?.access_token) {
    throw new Error('Your recovery session expired. Request a new reset link.')
  }
  return session
}

export function onSupabaseAuthChange(
  listener: (event: AuthChangeEvent, session: Session | null) => void,
): () => void {
  if (!supabase) return () => {}
  const { data } = supabase.auth.onAuthStateChange((event, session) => {
    listener(event, session)
  })
  return () => data.subscription.unsubscribe()
}

export function supabaseHashError(): string | null {
  if (typeof window === 'undefined') return null
  const hash = new URLSearchParams(window.location.hash.replace(/^#/, ''))
  const description = hash.get('error_description') || hash.get('error')
  return description ? description.replace(/\+/g, ' ') : null
}

export async function signOutSupabase(): Promise<void> {
  if (!supabase) return
  await supabase.auth.signOut()
}
