import { createContext, useContext, useEffect, useMemo, useState } from 'react'
import { isBackendReady, loadSession, signIn, signOut, signUp } from '../services/authService.js'
import { supabase } from '../lib/supabaseClient.js'
import { backendWarning } from '../services/supabaseService.js'

const AuthContext = createContext(null)
export function AuthProvider({ children }) {
  const [user, setUser] = useState(null)
  const [profile, setProfile] = useState(null)
  const [loading, setLoading] = useState(true)
  useEffect(() => {
    if (!supabase) backendWarning()
    let alive = true
    loadSession().then(async ({ session, profile: current }) => { if (!alive) return; if (current?.is_blocked) { await supabase?.auth.signOut(); setUser(null); setProfile(null); return } setUser(session?.user || null); setProfile(current) }).finally(() => { if (alive) setLoading(false) })
    const { data } = supabase?.auth.onAuthStateChange((_event, session) => {
      setUser(session?.user || null)
      if (!session) setProfile(null)
      else setTimeout(() => loadSession().then(async value => { if(value.profile?.is_blocked){await supabase?.auth.signOut();setUser(null);setProfile(null)}else setProfile(value.profile) }), 0)
    }) || { data: null }
    return () => { alive = false; data?.subscription.unsubscribe() }
  }, [])
  const refreshProfile = async () => { if (!user || !supabase) return; const { data, error } = await supabase.from('profiles').select('*').eq('id',user.id).maybeSingle(); if (!error && data) setProfile(data) }
  const value = useMemo(() => ({ user, profile, loading, ready: isBackendReady(), signIn, signUp, refreshProfile, signOut: async () => { try { await signOut() } catch { /* Keep the local session UI responsive when the service is offline. */ } finally { setUser(null); setProfile(null) } } }), [user, profile, loading])
  return <AuthContext.Provider value={value}>{children}</AuthContext.Provider>
}
export const useAuth = () => useContext(AuthContext)
