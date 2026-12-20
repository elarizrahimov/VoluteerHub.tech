import { opportunities } from '../data/opportunities.js'
import { supabase } from '../lib/supabaseClient.js'
import { safeQuery, setDemoMode, toProgram } from './supabaseService.js'
import { formatDate } from '../utils/formatDate.js'

const localSearch = (filters = {}) => {
  const norm = (value = '') => value.toLocaleLowerCase('az').normalize('NFD').replace(/[\u0300-\u036f]/g, '')
  return opportunities.filter((item) => {
    const haystack = norm([item.title, item.organization, item.description, item.category].join(' '))
    return (!filters.query || haystack.includes(norm(filters.query))) && (!filters.category || item.category === filters.category) && (!filters.organization || item.organization === filters.organization) && (!filters.city || item.city === filters.city) && (!filters.type || item.opportunityType === filters.type) && (!filters.status || getStatus(item) === filters.status)
  }).sort((a,b) => filters.sort === 'deadline' ? a.deadline.localeCompare(b.deadline) : b.createdAt.localeCompare(a.createdAt)).map(item => ({ ...item, isDemo: true }))
}
export async function getOpportunities() {
  const rows = await safeQuery(supabase?.from('programs').select('*, organizations(name, initials, about, logo_url, is_claimed)').order('created_at', { ascending: false }), null)
  if (!rows) { setDemoMode(true); return opportunities.map(item => ({ ...item, isDemo: true })) }
  const results = rows.map(toProgram)
  setDemoMode(results.some(item => item.isDemo))
  return results
}
export async function getOpportunityById(id) {
  const request = supabase?.from('programs').select('*, organizations(name, initials, about, logo_url, is_claimed)')
  const isUuid = /^[0-9a-f]{8}-[0-9a-f]{4}-[1-8][0-9a-f]{3}-[89ab][0-9a-f]{3}-[0-9a-f]{12}$/i.test(id)
  const rows = await safeQuery((isUuid ? request?.or(`id.eq.${id},slug.eq.${id}`) : request?.eq('slug', id))?.limit(1), null)
  if (!rows) { setDemoMode(true); return opportunities.find((item) => item.id === id || item.slug === id) ? { ...opportunities.find((item) => item.id === id || item.slug === id), isDemo: true } : null }
  const result = rows.length ? toProgram(rows[0]) : null
  if (result?.isDemo) setDemoMode(true)
  return result
}
export async function searchOpportunities(filters = {}) {
  if (!supabase) { setDemoMode(true); return localSearch(filters) }
  let request = supabase.from('programs').select('*, organizations(name, initials, about, logo_url, is_claimed)')
  if (filters.category) request = request.eq('category', filters.category)
  if (filters.organization) request = request.eq('organizations.name', filters.organization)
  if (filters.city) request = request.eq('city', filters.city)
  if (filters.type) request = request.eq('opportunity_type', filters.type)
  if (filters.query) request = request.or(`title.ilike.%${filters.query}%,description.ilike.%${filters.query}%`)
  request = request.order(filters.sort === 'deadline' ? 'deadline' : 'created_at', { ascending: filters.sort === 'deadline' })
  const rows = await safeQuery(request, null)
  if (!rows) { setDemoMode(true); return localSearch(filters) }
  const results = rows.map(toProgram)
  setDemoMode(results.some(item => item.isDemo))
  return filters.status ? results.filter(item => getStatus(item) === filters.status) : results
}
export function getStatus(item) {
  const today = new Date().toISOString().slice(0, 10)
  if (item.status === 'closed' || (item.deadline && item.deadline < today)) return 'closed'
  if (!item.deadline) return 'active'
  return item.startDate && item.startDate > today ? 'upcoming' : 'active'
}
export { formatDate }
