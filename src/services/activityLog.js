import { supabase } from '../lib/supabaseClient.js'

const recentEvents = new Map()
const allowedActions = new Set(['signup','login','logout','view_program','apply','save_program','unsave_program','profile_update','email_verified','organization_application','organization_approved'])

export async function logActivity(action, { entityType = null, entityId = null, metadata = {}, dedupeMs = 30000 } = {}) {
  try {
    if (!supabase || !allowedActions.has(action)) return false
    const { data: { user } } = await supabase.auth.getUser()
    if (!user) return false
    const safeMetadata = Object.fromEntries(Object.entries(metadata).filter(([key, value]) => !/pass(word)?|token|secret|message|email/i.test(key) && ['string','number','boolean'].includes(typeof value)))
    const dedupeKey = `${user.id}:${action}:${entityType || ''}:${entityId || ''}`
    const now = Date.now()
    if (dedupeMs && now - (recentEvents.get(dedupeKey) || 0) < dedupeMs) return true
    recentEvents.set(dedupeKey, now)
    const { error } = await supabase.from('activity_logs').insert({ user_id: user.id, action, entity_type: entityType, entity_id: entityId, metadata: safeMetadata })
    return !error
  } catch {
    return false
  }
}

export const logSignup = () => logActivity('signup', { dedupeMs: 0 })
export const logLogin = () => logActivity('login', { dedupeMs: 0 })
export const logLogout = () => logActivity('logout', { dedupeMs: 0 })
export const logProgramView = (id) => logActivity('view_program', { entityType: 'program', entityId: id })
export const logApplication = (id) => logActivity('apply', { entityType: 'program', entityId: id, dedupeMs: 0 })
export const logSaveProgram = (id) => logActivity('save_program', { entityType: 'program', entityId: id })
export const logProfileUpdate = () => logActivity('profile_update', { entityType: 'profile', dedupeMs: 0 })
