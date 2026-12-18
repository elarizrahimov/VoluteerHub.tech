import { supabase } from '../lib/supabaseClient.js'

const allowedTypes = ['image/jpeg','image/png','image/webp']
export async function uploadAdminImage(file, bucket) {
  if (!allowedTypes.includes(file.type)) throw new Error('Yalnız JPG, PNG və WEBP şəkilləri qəbul olunur.')
  if (file.size > 5 * 1024 * 1024) throw new Error('Şəkil 5 MB-dan böyük ola bilməz.')
  const bytes = new Uint8Array(await file.slice(0, 12).arrayBuffer())
  const isJpeg = bytes[0] === 0xff && bytes[1] === 0xd8 && bytes[2] === 0xff
  const isPng = bytes[0] === 0x89 && bytes[1] === 0x50 && bytes[2] === 0x4e && bytes[3] === 0x47 && bytes[4] === 0x0d && bytes[5] === 0x0a && bytes[6] === 0x1a && bytes[7] === 0x0a
  const isWebp = bytes[0] === 0x52 && bytes[1] === 0x49 && bytes[2] === 0x46 && bytes[3] === 0x46 && bytes[8] === 0x57 && bytes[9] === 0x45 && bytes[10] === 0x42 && bytes[11] === 0x50
  if ((file.type === 'image/jpeg' && !isJpeg) || (file.type === 'image/png' && !isPng) || (file.type === 'image/webp' && !isWebp)) throw new Error('Şəklin məzmunu seçilən JPG, PNG və ya WEBP formatına uyğun deyil.')
  const path = `${crypto.randomUUID()}-${file.name.replace(/[^a-zA-Z0-9._-]/g,'_')}`
  const { error } = await supabase.storage.from(bucket).upload(path,file,{upsert:false,contentType:file.type})
  if (error) throw error
  return supabase.storage.from(bucket).getPublicUrl(path).data.publicUrl
}
export async function saveOrganization(values, id) {
  const request = id ? supabase.from('organizations').update(values).eq('id',id) : supabase.from('organizations').insert(values)
  const {error}=await request; if(error) throw error
}
export async function deleteOrganization(id) { const {error}=await supabase.from('organizations').delete().eq('id',id);if(error)throw error }
export async function saveProgram(values, id) {
  const request=id?supabase.from('programs').update(values).eq('id',id):supabase.from('programs').insert(values)
  const {error}=await request;if(error)throw error
}
export async function deleteProgram(id) { const {error}=await supabase.from('programs').delete().eq('id',id);if(error)throw error }
