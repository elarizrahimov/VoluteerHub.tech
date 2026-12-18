import { createClient } from 'https://esm.sh/@supabase/supabase-js@2'

const corsHeaders = { 'Access-Control-Allow-Origin': Deno.env.get('APP_ORIGIN') ?? 'https://localhost', 'Access-Control-Allow-Headers': 'authorization, x-client-info, apikey, content-type', 'Access-Control-Allow-Methods': 'POST, OPTIONS', 'Vary': 'Origin' }
const json = (body: unknown, status = 200) => new Response(JSON.stringify(body), { status, headers: { ...corsHeaders, 'Content-Type': 'application/json' } })

Deno.serve(async req => {
  if (req.method === 'OPTIONS') return new Response('ok', { headers: corsHeaders })
  if (req.method !== 'POST') return json({ error: 'Method not allowed' }, 405)
  const authorization = req.headers.get('Authorization')
  if (!authorization?.startsWith('Bearer ')) return json({ error: 'Authentication required' }, 401)
  const url = Deno.env.get('SUPABASE_URL')!, anonKey = Deno.env.get('SUPABASE_ANON_KEY')!, serviceKey = Deno.env.get('SUPABASE_SERVICE_ROLE_KEY')!
  const token = authorization.slice(7)
  const userClient = createClient(url, anonKey, { global: { headers: { Authorization: `Bearer ${token}` } }, auth: { persistSession: false } })
  const admin = createClient(url, serviceKey, { auth: { persistSession: false } })
  const { data: { user }, error: authError } = await userClient.auth.getUser(token)
  if (authError || !user) return json({ error: 'Invalid session' }, 401)
  const { data: caller } = await admin.from('profiles').select('role,is_blocked').eq('id', user.id).maybeSingle()
  if (caller?.role !== 'admin' || caller.is_blocked) return json({ error: 'Admin access required' }, 403)
  const { data: aal, error: aalError } = await userClient.auth.mfa.getAuthenticatorAssuranceLevel()
  if (aalError || aal?.currentLevel !== 'aal2') return json({ error: 'Admin MFA (AAL2) required' }, 403)

  let body: Record<string, unknown>
  try { body = await req.json() } catch { return json({ error: 'Invalid JSON' }, 400) }
  const action = body.action
  const actorId = user.id
  if (action === 'list-users') {
    const profiles: any[] = [], authUsers: any[] = []
    for (let page=0; page<40; page++) {
      const [profilePage,authPage]=await Promise.all([admin.from('profiles').select('id,full_name,phone,role,is_blocked,blocked_at,blocked_reason,last_seen_at,created_at').order('created_at',{ascending:false}).range(page*500,page*500+499),admin.auth.admin.listUsers({page:page+1,perPage:500})])
      if(profilePage.error||authPage.error)return json({error:'Users could not be loaded'},500)
      profiles.push(...(profilePage.data||[]));authUsers.push(...authPage.data.users)
      if((profilePage.data?.length||0)<500&&authPage.data.users.length<500)break
    }
    const byId=new Map(authUsers.map(item=>[item.id,item]))
    return json({users:profiles.map(profile=>{const auth=byId.get(String(profile.id));return {...profile,email:auth?.email??'',auth_created_at:auth?.created_at??profile.created_at,last_sign_in_at:auth?.last_sign_in_at??profile.last_seen_at}})})
  }
  if (action === 'list-pending-organizations') {
    const {data,error}=await admin.from('organizations').select('id,name,initials,about,status,is_trusted,created_at,organization_private(contact_person,email,phone,website_url)').eq('status','pending').order('created_at',{ascending:false})
    if(error)return json({error:'Pending organizations could not be loaded'},500)
    return json({organizations:data||[]})
  }
  if (action === 'list-organizations') {
    const {data,error}=await admin.from('organizations').select('id,name,initials,status,is_trusted,rejection_reason,created_at,organization_private(contact_person,email,phone)').order('created_at',{ascending:false})
    if(error)return json({error:'Organizations could not be loaded'},500)
    return json({organizations:data||[]})
  }
  if (action === 'block' || action === 'unblock' || action === 'delete') {
    const targetId = String(body.userId || '')
    if (!/^[0-9a-f]{8}-[0-9a-f]{4}-[1-8][0-9a-f]{3}-[89ab][0-9a-f]{3}-[0-9a-f]{12}$/i.test(targetId)) return json({ error: 'Invalid user id' }, 400)
    if (targetId === actorId) return json({ error: 'You cannot moderate your own admin account' }, 400)
    const { data: target } = await admin.from('profiles').select('id,role,is_blocked').eq('id',targetId).maybeSingle()
    if (!target) return json({ error: 'User not found' }, 404)
    const { data: org } = await admin.from('organizations').select('id').eq('owner_user_id',targetId).maybeSingle()
    if (action === 'delete' && org) return json({ error: 'Transfer organization ownership before deleting this account' }, 409)
    if (action === 'delete' && target.role === 'admin') {
      const { count, error } = await admin.from('profiles').select('id',{count:'exact',head:true}).eq('role','admin').eq('is_blocked',false)
      if (error || (count ?? 0) <= 1) return json({ error: 'The last active administrator cannot be deleted' }, 409)
    }
    if (action === 'block' && target.role === 'admin') return json({ error: 'Admin accounts cannot be blocked here' }, 409)
    const reason = action === 'block' ? String(body.reason || '').trim().slice(0,500) : ''
    if (action === 'block' && !reason) return json({ error: 'A block reason is required' }, 400)
    let operationError: { message: string } | null = null
    if (action === 'delete') {
      const { error } = await admin.auth.admin.deleteUser(targetId)
      operationError = error
    } else {
      const { error: profileError } = await admin.from('profiles').update({ is_blocked: action === 'block', blocked_at: action === 'block' ? new Date().toISOString() : null, blocked_reason: action === 'block' ? reason : null }).eq('id',targetId)
      if (profileError) operationError = profileError
      if (!operationError) {
        const { error } = await admin.auth.admin.updateUserById(targetId,{ban_duration:action==='block'?'876000h':'none'})
        if (error) { await admin.from('profiles').update({is_blocked:action==='unblock',blocked_at:null,blocked_reason:null}).eq('id',targetId); operationError=error }
      }
    }
    if (operationError) return json({ error: operationError.message }, 500)
    const { error: auditError } = await admin.from('admin_audit_log').insert({ admin_user_id:actorId, action:action==='delete'?'user_deleted':action==='block'?'user_blocked':'user_unblocked', entity_type:'profile', entity_id:targetId, target_user_id:targetId, metadata:action==='block'?{reason}:{}})
    if (auditError) return json({ error: 'Operation completed but audit write failed; contact the platform operator' }, 500)
    return json({ ok:true })
  }
  if (action === 'review-organization' || action === 'review-program') {
    const id = String(body.id || ''), decision = String(body.decision || ''), reason = String(body.reason || '').trim().slice(0,500)
    if (!id || !['approved','rejected'].includes(decision) || (decision==='rejected'&&!reason)) return json({error:'Invalid review request'},400)
    const table = action === 'review-organization' ? 'organizations' : 'programs'
    const fields = action === 'review-organization' ? {status:decision,is_trusted:body.trusted===true,approved_at:decision==='approved'?new Date().toISOString():null,approved_by:actorId,rejection_reason:decision==='rejected'?reason:null} : {status:decision==='approved'?'active':'rejected',approved_at:decision==='approved'?new Date().toISOString():null,rejection_reason:decision==='rejected'?reason:null}
    const { error } = await admin.from(table).update(fields).eq('id',id)
    if (error) return json({error:error.message},500)
    const { error:auditError } = await admin.from('admin_audit_log').insert({admin_user_id:actorId,action:`${table}_${decision}`,entity_type:table.slice(0,-1),entity_id:id,metadata:{trusted:body.trusted===true,reason:decision==='rejected'?reason:undefined}})
    if (auditError) return json({error:'Review completed but audit write failed'},500)
    if (table==='organizations'&&decision==='approved') { const {data:organization}=await admin.from('organizations').select('owner_user_id').eq('id',id).maybeSingle();if(organization?.owner_user_id)await admin.from('profiles').update({role:'organization'}).eq('id',organization.owner_user_id) }
    return json({ok:true})
  }
  return json({ error: 'Unsupported action' }, 400)
})
