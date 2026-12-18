import { createClient } from 'https://esm.sh/@supabase/supabase-js@2'

const localOrigin='http://localhost:5173'
const cors=(req:Request)=>{const allowed=Deno.env.get('APP_ORIGIN')||localOrigin;const origin=req.headers.get('Origin')||'';return {'Access-Control-Allow-Origin':origin===allowed?origin:allowed,'Access-Control-Allow-Headers':'authorization, x-client-info, apikey, content-type','Access-Control-Allow-Methods':'POST, OPTIONS','Vary':'Origin'}}
const reply=(req:Request,body:unknown,status=200)=>new Response(JSON.stringify(body),{status,headers:{...cors(req),'Content-Type':'application/json','Cache-Control':'no-store'}})
Deno.serve(async req=>{
 if(req.method==='OPTIONS')return new Response('ok',{headers:cors(req)})
 if(req.method!=='POST')return reply(req,{error:'Method not allowed'},405)
 const origin=req.headers.get('Origin')||'';const allowed=Deno.env.get('APP_ORIGIN')||localOrigin;if(origin&&origin!==allowed)return reply(req,{error:'Origin not allowed'},403)
 let body:{email?:unknown;password?:unknown};try{body=await req.json()}catch{return reply(req,{error:'Sorğu düzgün deyil.'},400)}
 const email=typeof body.email==='string'?body.email.trim().toLowerCase():'';const password=typeof body.password==='string'?body.password:''
 if(email.length<3||email.length>254||!email.includes('@')||password.length<1||password.length>256)return reply(req,{error:'E-poçt və ya şifrə yanlışdır'},400)
 const url=Deno.env.get('SUPABASE_URL')!,anon=Deno.env.get('SUPABASE_ANON_KEY')!,service=Deno.env.get('SUPABASE_SERVICE_ROLE_KEY')!
 const admin=createClient(url,service,{auth:{persistSession:false,autoRefreshToken:false}})
 const {data:limit,error:limitError}=await admin.rpc('check_login_attempt_limit',{input_email:email})
 if(limitError)return reply(req,{error:'Giriş yoxlaması hazırda əlçatan deyil. Sonra yenidən yoxlayın.'},503)
 if(limit?.[0]?.is_locked)return reply(req,{error:'Çox sayda uğursuz giriş cəhdi. Zəhmət olmasa 60 saniyə gözləyin.',retryAfter:limit[0].retry_after},429)
 // Forward credentials only over TLS to Supabase Auth. Never log or persist the password.
 let authResponse:Response
 try{authResponse=await fetch(`${url}/auth/v1/token?grant_type=password`,{method:'POST',headers:{apikey:anon,'Content-Type':'application/json'},body:JSON.stringify({email,password}),cache:'no-store'})}catch{await admin.rpc('clear_login_attempts',{input_email:email});return reply(req,{error:'Supabase bağlantısı əlçatan deyil.'},503)}
 const data=await authResponse.json().catch(()=>({}))
 if(!authResponse.ok){const code=String(data.error_code||data.code||'');if(authResponse.status===400&&(['invalid_credentials','invalid_grant'].includes(code)||String(data.msg||data.message||'').toLowerCase().includes('invalid login'))){const {data:failed}=await admin.rpc('record_login_failure',{input_email:email});if(failed?.[0]?.is_locked)return reply(req,{error:'Çox sayda uğursuz giriş cəhdi. Zəhmət olmasa 60 saniyə gözləyin.',retryAfter:failed[0].retry_after},429);return reply(req,{error:'E-poçt və ya şifrə yanlışdır'},401)}
  await admin.rpc('clear_login_attempts',{input_email:email})
  if(code==='email_not_confirmed')return reply(req,{error:'Daxil olmamışdan əvvəl e-poçtunu təsdiqlə.'},401)
  if(authResponse.status===429)return reply(req,{error:'Sorğu limiti dolub. Bir az sonra yenidən yoxlayın.'},429)
  return reply(req,{error:'Giriş zamanı xəta baş verdi. Sonra yenidən yoxlayın.'},401)
 }
 await admin.rpc('clear_login_attempts',{input_email:email})
 return reply(req,{access_token:data.access_token,refresh_token:data.refresh_token,expires_in:data.expires_in,expires_at:data.expires_at,token_type:data.token_type,user:data.user})
})
