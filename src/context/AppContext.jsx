import { createContext, useCallback, useContext, useEffect, useMemo, useState } from 'react'
import { useAuth } from './AuthContext.jsx'
import { supabase } from '../lib/supabaseClient.js'
import { backendWarning } from '../services/supabaseService.js'
import { logSaveProgram, logActivity } from '../services/activityLog.js'

const AppContext = createContext(null)
const read = (key, fallback) => { try { return JSON.parse(localStorage.getItem(key)) ?? fallback } catch { return fallback } }
export function AppProvider({ children }) {
  const { user } = useAuth()
  const [saved, setSaved] = useState(() => read('vh-saved', []))
  const [recent, setRecent] = useState(() => read('vh-recent', []))
  const [toast, setToast] = useState('')
  useEffect(() => {
    if (!user || !supabase) return
    supabase.from('saved_programs').select('program_id').eq('user_id', user.id).then(({data,error}) => {
      if (error) { backendWarning(error); return }
      const ids = data.map(row => row.program_id)
      if (!ids.length) { setSaved([]); return }
      supabase.from('programs').select('id,slug').in('id', ids).then(({data:programs,error:queryError}) => {
        if (queryError) { backendWarning(queryError); return }
        setSaved(programs.map(program => program.id))
      })
    })
  }, [user])
  const notify = useCallback((message) => { setToast(message); window.clearTimeout(notify.timer); notify.timer = window.setTimeout(() => setToast(''), 3000) }, [])
  const toggleSaved = useCallback((id) => setSaved((current) => { const exists=current.includes(id); const next = exists ? current.filter((value) => value !== id) : [id, ...current]; localStorage.setItem('vh-saved', JSON.stringify(next)); notify(exists ? 'Seçilmişlərdən çıxarıldı' : 'Seçilmişlərə əlavə edildi'); if(user&&supabase){(async()=>{const {data,error}=await supabase.from('programs').select('id').or(`id.eq.${id},slug.eq.${id}`).limit(1).maybeSingle();if(error||!data){backendWarning(error||new Error('Elan tapılmadı'));return}const result=exists?await supabase.from('saved_programs').delete().eq('user_id',user.id).eq('program_id',data.id):await supabase.from('saved_programs').insert({user_id:user.id,program_id:data.id});if(result.error)backendWarning(result.error);else if(exists)void logActivity('unsave_program',{entityType:'program',entityId:data.id});else void logSaveProgram(data.id)})()}return next }), [notify,user])
  const addRecent = useCallback((id) => setRecent((current) => { const next = [id, ...current.filter((value) => value !== id)].slice(0,8); localStorage.setItem('vh-recent', JSON.stringify(next)); return next }), [])
  const value = useMemo(() => ({ saved, recent, toast, notify, toggleSaved, addRecent }), [saved, recent, toast, notify, toggleSaved, addRecent])
  return <AppContext.Provider value={value}>{children}{toast && <div className="toast" role="status"><span>✓</span>{toast}</div>}</AppContext.Provider>
}
export const useApp = () => useContext(AppContext)
