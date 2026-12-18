import { supabase, supabaseConfigured } from '../lib/supabaseClient.js'

let demoMode = !supabaseConfigured
let lastWarning = ''
let lastWarningAt = 0

export function isDemoMode() { return demoMode }

export function setDemoMode(value) {
  demoMode = Boolean(value)
  if (typeof window !== 'undefined') window.dispatchEvent(new CustomEvent('vh-demo-mode', { detail: demoMode }))
}

export function backendWarning(error) {
  const missingConfig = !supabaseConfigured
  const unavailable = missingConfig || isBackendUnavailable(error)
  const message = missingConfig
    ? 'Supabase açarları tapılmadı. Lokal demo məlumatları göstərilir.'
    : unavailable
      ? 'Supabase bağlantısı mümkün olmadı. Lokal demo məlumatları göstərilir.'
      : 'Məlumat əməliyyatı alınmadı. İcazələri və məlumatları yoxlayın.'
  const detail = `${error?.code || ''}:${error?.message || ''}`
  const now = Date.now()
  if (detail !== lastWarning || now - lastWarningAt > 5000) {
    console.error('[Volunteer Hub backend]', { code: error?.code, message: error?.message, details: error?.details })
    lastWarning = detail
    lastWarningAt = now
    if (typeof window !== 'undefined') window.dispatchEvent(new CustomEvent('vh-backend-warning', { detail: message }))
  }
}

export function isBackendUnavailable(error) {
  const message = String(error?.message || '').toLowerCase()
  return error?.status === 0 || error?.status === 502 || error?.status === 503 || (error instanceof TypeError && /fetch|network|load failed/.test(message))
}

export async function safeQuery(query, fallback) {
  if (!supabaseConfigured || !supabase) {
    backendWarning({ message: 'Supabase açarları tapılmadı. Lokal demo məlumatları göstərilir.' })
    return fallback
  }
  try {
    const { data, error } = await query
    if (error) {
      if (isBackendUnavailable(error)) { backendWarning(error); return fallback }
      backendWarning(error)
      throw error
    }
    return data ?? fallback
  } catch (error) {
    if (isBackendUnavailable(error)) { backendWarning(error); return fallback }
    throw error
  }
}

export function toProgram(row) {
  const organization = row.organizations || {}
  return { ...row, id: row.id, isDemo: Boolean(row.is_demo), organizationClaimed: organization.is_claimed ?? (row.source_url && row.official_url ? false : undefined), organization: organization.name || '', organizationInitials: organization.initials || '', organizationAbout: organization.about || '', organizationLogo: row.logo_url || organization.logo_url || '', logoUrl: row.logo_url || organization.logo_url || '', coverImage: row.cover_image_url || '', opportunityType: row.opportunity_type || '', startDate: row.start_date, endDate: row.end_date, deadline: row.deadline, createdAt: row.created_at, fullDescription: row.full_description || '', objectives: row.objectives || [], responsibilities: row.responsibilities || [], requirements: row.requirements || [], skills: row.skills || [], benefits: row.benefits || [] }
}
