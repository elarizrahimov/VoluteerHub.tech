import { createClient } from 'https://esm.sh/@supabase/supabase-js@2'
const corsHeaders = { 'Access-Control-Allow-Origin': Deno.env.get('APP_ORIGIN') ?? 'https://localhost', 'Access-Control-Allow-Headers': 'authorization, x-client-info, apikey, content-type', 'Access-Control-Allow-Methods': 'POST, OPTIONS', 'Vary': 'Origin' }
Deno.serve(async req=>{
 if(req.method==='OPTIONS')return new Response('ok',{headers:corsHeaders})
 if(req.method!=='POST')return new Response(JSON.stringify({error:'Method not allowed'}),{status:405,headers:{...corsHeaders,'Content-Type':'application/json'}})
 const reply=(body:unknown,status=200)=>new Response(JSON.stringify(body),{status,headers:{...corsHeaders,'Content-Type':'application/json'}})
 const token=req.headers.get('Authorization')?.replace(/^Bearer /,'');if(!token)return reply({error:'Authentication required'},401)
 const url=Deno.env.get('SUPABASE_URL')!,anon=Deno.env.get('SUPABASE_ANON_KEY')!,key=Deno.env.get('SUPABASE_SERVICE_ROLE_KEY')!
 const caller=createClient(url,anon,{global:{headers:{Authorization:`Bearer ${token}`}},auth:{persistSession:false}}),admin=createClient(url,key,{auth:{persistSession:false}})
 const {data:{user},error}=await caller.auth.getUser(token);if(error||!user)return reply({error:'Invalid session'},401)
 const {data:profile}=await admin.from('profiles').select('role').eq('id',user.id).maybeSingle();if(profile?.role==='admin')return reply({error:'Admin account deletion requires a separate verified procedure'},403)
 const {data:owned}=await admin.from('organizations').select('id').eq('owner_user_id',user.id).maybeSingle();if(owned)return reply({error:'Transfer organization ownership before deleting this account'},409)
 const {error:deleteError}=await admin.auth.admin.deleteUser(user.id);if(deleteError)return reply({error:deleteError.message},500)
 return reply({ok:true})
})
