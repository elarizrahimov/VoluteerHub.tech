import { supabase } from '../lib/supabaseClient.js'
import { backendWarning } from './supabaseService.js'

function logApplicationError(error) {
  console.error('[Volunteer Hub] Müraciət xətası', { message: error?.message, code: error?.code, details: error?.details })
}

export async function getApplicationForProgram(programId) {
  if (!supabase) return null
  const { data: { user }, error: authError } = await supabase.auth.getUser()
  if (authError) { logApplicationError(authError); throw new Error('Müraciət vəziyyətini yoxlamaq mümkün olmadı.') }
  if (!user) return null
  const { data, error } = await supabase.from('applications').select('id,status').eq('user_id', user.id).eq('program_id', programId).maybeSingle()
  if (error) { logApplicationError(error); throw new Error('Müraciət vəziyyətini yoxlamaq mümkün olmadı.') }
  return data
}

export async function submitApplication(programId, message = '') {
  if (!supabase) throw new Error('Müraciət üçün Supabase bağlantısı qurulmayıb.')
  const { data: { user }, error: authError } = await supabase.auth.getUser()
  if (authError) { logApplicationError(authError); backendWarning(authError); throw new Error('Müraciət göndərilmədi. Bir az sonra yenidən yoxla.') }
  if (!user) throw new Error('Müraciət üçün əvvəlcə hesabına daxil ol.')
  const { data: program, error: programError } = await supabase.from('programs').select('id,status,deadline,start_date').eq('id', programId).maybeSingle()
  if (programError) { logApplicationError(programError); backendWarning(programError); throw new Error('Elanın məlumatlarını yoxlamaq mümkün olmadı.') }
  if (!program) throw new Error('Elan tapılmadı.')
  const today = new Date().toISOString().slice(0,10)
  const status = program.deadline && program.deadline < today ? 'closed' : program.status === 'closed' ? 'closed' : program.start_date && program.start_date > today ? 'upcoming' : 'active'
  if (status !== 'active') throw new Error(status === 'upcoming' ? 'Qəbul tezliklə başlayacaq.' : 'Müraciət müddəti bitib.')
  const { error } = await supabase.from('applications').insert({ user_id: user.id, program_id: program.id, status: 'gözləyir', message })
  if (error) {
    logApplicationError(error)
    if (error.code === '23505') throw new Error('Siz bu elana artıq müraciət etmisiniz.')
    backendWarning(error)
    throw new Error('Müraciət göndərilmədi. Bir az sonra yenidən yoxlayın.')
  }
  return true
}
