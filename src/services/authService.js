import { supabase } from '../lib/supabaseClient.js'
import { backendWarning } from './supabaseService.js'
import { isStrongPassword } from '../components/PasswordStrength.jsx'
import { logLogin, logLogout } from './activityLog.js'

export function isBackendReady() { return Boolean(supabase) }
export async function signIn(email, password) {
  if (!supabase) throw new Error('Supabase bağlantısı qurulmayıb. Lokal demo rejimində autentifikasiya aktiv deyil.')
  const { data: response, error } = await supabase.functions.invoke('auth-login', { body: { email, password } })
  if (error) {
    const responseBody = await error.context?.json?.().catch(() => null)
    if (responseBody?.error) throw new Error(responseBody.error)
    backendWarning(error)
    throw new Error('Supabase giriş xidməti əlçatan deyil. Function deploy və APP_ORIGIN konfiqurasiyasını yoxlayın.')
  }
  if (response?.error) throw new Error(response.error)
  const { data, error: sessionError } = await supabase.auth.setSession({ access_token: response.access_token, refresh_token: response.refresh_token })
  if (sessionError) throw new Error('Giriş sessiyasını yaratmaq mümkün olmadı.')
  const { data: { user } } = await supabase.auth.getUser()
  if (user) {
    const { data: profile } = await supabase.from('profiles').select('is_blocked').eq('id', user.id).maybeSingle()
    if (profile?.is_blocked) { await supabase.auth.signOut(); throw new Error('Hesabınız bloklanıb. Əlavə məlumat üçün platforma administratoru ilə əlaqə saxlayın.') }
  }
  void logLogin()
  return data
}
export async function signUp({ email, password, fullName, phone, privacyAccepted = false, termsAccepted = false, accountType = 'user', organization = null }) {
  if (!supabase) throw new Error('Supabase bağlantısı qurulmayıb. Lokal demo rejimində qeydiyyat aktiv deyil.')
  if (!isStrongPassword(password)) throw new Error('Şifrə ən azı 8 simvol olmalı, kiçik və böyük hərf, rəqəm və !@#$%^&* simvollarından birini saxlamalıdır.')
  if (!privacyAccepted || !termsAccepted) throw new Error('Davam etmək üçün məxfilik siyasəti və istifadə şərtləri ilə razılaş.')
  const { data, error } = await supabase.auth.signUp({ email, password, options: { data: { full_name: fullName, phone, privacy_accepted: true, privacy_policy_version: '1.0', terms_version:'1.0', account_type: accountType, organization } } })
  if (error) {
    if (error.message.toLowerCase().includes('already registered')) throw new Error('Bu e-poçt artıq qeydiyyatdan keçib')
    backendWarning(error)
    if (error.message.toLowerCase().includes('fetch')) throw new Error('Supabase bağlantısı əlçatan deyil. Lokal demo məlumatları göstərilir.')
    throw error
  }
  return data
}
export async function signOut() {
  if (!supabase) return
  await logLogout()
  const { error } = await supabase.auth.signOut()
  if (error) { backendWarning(error); throw error }
}
export async function loadSession() {
  if (!supabase) return { session: null, profile: null }
  const { data: { session }, error } = await supabase.auth.getSession()
  if (error) { backendWarning(error); return { session: null, profile: null } }
  if (!session) return { session: null, profile: null }
  const { data: profile, error: profileError } = await supabase.from('profiles').select('*').eq('id', session.user.id).maybeSingle()
  if (profileError) backendWarning(profileError)
  return { session, profile: profile || null }
}
