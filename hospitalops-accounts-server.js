export function createAccountsHandler({createClient,env}){
 const url=env('SUPABASE_URL'),key=env('SUPABASE_SERVICE_ROLE_KEY');
 const json=(status,body,origin)=>new Response(JSON.stringify(body),{status,headers:{'Content-Type':'application/json','Access-Control-Allow-Origin':origin||'https://dinsudiro.github.io','Access-Control-Allow-Headers':'authorization, apikey, content-type, x-client-info','Access-Control-Allow-Methods':'POST, OPTIONS','Vary':'Origin','Cache-Control':'no-store'}});
 return async request=>{
  const origin=request.headers.get('Origin');if(origin&&origin!=='https://dinsudiro.github.io')return json(403,{error:{code:'origin_denied',message:'Asal permintaan tidak diizinkan.'}},null);
  if(request.method==='OPTIONS')return json(200,{},origin);
  if(request.method!=='POST')return json(405,{error:{code:'method_not_allowed',message:'Gunakan POST.'}},origin);
  const fail=(status,code,message)=>json(status,{error:{code,message}},origin);
  try{
   if(!url||!key)return fail(503,'server_not_configured','Layanan akun belum dikonfigurasi.');
   const token=request.headers.get('Authorization')?.match(/^Bearer\s+(.+)$/i)?.[1];if(!token)return fail(401,'sign_in_required','Silakan masuk kembali.');
   const db=createClient(url,key,{auth:{persistSession:false,autoRefreshToken:false,detectSessionInUrl:false}});
   const verified=await db.auth.getUser(token);if(verified.error||!verified.data?.user)return fail(401,'invalid_session','Sesi tidak valid. Silakan masuk kembali.');
   const user=verified.data.user,text=await request.text();if(text.length>8192)return fail(413,'payload_too_large','Permintaan terlalu besar.');
   let body;try{body=JSON.parse(text)}catch{return fail(400,'invalid_json','Permintaan tidak valid.')}
   if(body.action==='complete-password'){
    const pending=await db.from('hospitalops_members').select('workspace_id').eq('user_id',user.id).eq('password_pending',true);if(pending.error)throw pending.error;
    if(!user.app_metadata?.hospitalops_password_pending&&!pending.data?.length)return fail(409,'setup_not_required','Pengaturan password awal sudah selesai.');
    if(typeof body.password!=='string'||body.password.length<8||body.password.length>128)return fail(400,'weak_password','Gunakan password baru sepanjang 8–128 karakter.');
    const changed=await db.auth.admin.updateUserById(user.id,{password:body.password,app_metadata:{...user.app_metadata,hospitalops_password_pending:false}});if(changed.error)return fail(400,'password_rejected','Password belum memenuhi ketentuan. Gunakan password yang lebih kuat.');
    const done=await db.from('hospitalops_members').update({password_pending:false}).eq('user_id',user.id).eq('password_pending',true);
    if(done.error){await db.auth.admin.updateUserById(user.id,{app_metadata:{...user.app_metadata,hospitalops_password_pending:true}});return fail(503,'setup_incomplete','Password berubah, tetapi aktivasi belum selesai. Masuk dengan password baru lalu ulangi aktivasi.');}
    return json(200,{ok:true},origin);
   }
   if(!['list','create'].includes(body.action)||! /^[a-f0-9-]{36}$/i.test(body.workspace||''))return fail(400,'invalid_request','Pilih organisasi yang valid.');
   const member=await db.from('hospitalops_members').select('role,is_active,password_pending').eq('workspace_id',body.workspace).eq('user_id',user.id).maybeSingle();
   if(member.error)throw member.error;
   if(!member.data||!['owner','manager'].includes(member.data.role)||!member.data.is_active||member.data.password_pending||user.app_metadata?.hospitalops_password_pending)return fail(403,'admin_required','Hanya Administrator atau Manager aktif yang dapat mengelola akun staf.');
   if(body.action==='list'){
    const result=await db.from('hospitalops_members').select('user_id,role,display_name,email,is_active,password_pending').eq('workspace_id',body.workspace).order('role');if(result.error)throw result.error;
    const accounts=await Promise.all(result.data.map(async m=>{if(m.email)return m;const info=await db.auth.admin.getUserById(m.user_id);return {...m,email:info.data?.user?.email||'',display_name:info.data?.user?.user_metadata?.full_name||''}}));
    return json(200,{accounts},origin);
   }
   const name=String(body.name||'').trim(),email=String(body.email||'').trim().toLowerCase(),role=body.role||'staff',password=body.password,picId=body.picId||'';
   if(!name||name.length>100||email.length>254||! /^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(email)||!['staff','manager'].includes(role)||typeof password!=='string'||password.length<8||password.length>128||picId&&!/^[a-z0-9-]{1,128}$/.test(picId))return fail(400,'invalid_profile','Periksa nama, email, peran, PIC, dan password sementara (8–128 karakter).');
   if(role==='manager'&&member.data.role!=='owner')return fail(403,'owner_required','Hanya pemilik organisasi yang dapat membuat akun Manager.');
   const created=await db.auth.admin.createUser({email,password,email_confirm:true,user_metadata:{full_name:name},app_metadata:{hospitalops_password_pending:true}});
   if(created.error||!created.data?.user){const duplicate=['email_exists','email_already_exists','user_already_exists'].includes(created.error?.code);return fail(duplicate?409:400,duplicate?'account_exists':'creation_failed',duplicate?'Email sudah terdaftar. Akun lama tidak diubah; hubungi Administrator untuk akses organisasi.':'Akun belum dibuat. Periksa email dan ketentuan password.');}
   const target=created.data.user.id,chosen=picId||'staff-'+target;
   const provision=await db.rpc('hospitalops_provision_staff',{w:body.workspace,actor_id:user.id,target_id:target,staff_role:role,staff_name:name,staff_email:email,pic_id:chosen});
   if(provision.error){const cleanup=await db.auth.admin.deleteUser(target);return fail(409,'provision_failed',cleanup.error?'Penautan gagal; akun belum memiliki akses RS. Hubungi Administrator sebelum mencoba lagi.':'Penautan PIC atau organisasi gagal. Periksa PIC belum ditautkan, lalu coba lagi.');}
   return json(201,{ok:true,userId:target,picId:chosen},origin);
  }catch{return fail(503,'service_unavailable','Layanan pengelolaan akun belum dapat dihubungi. Coba lagi.');}
 };
}

// Proposed deployment: verify_jwt=true; activation requires approval.
if(typeof Deno!=='undefined'){
 const {createClient}=await import('npm:@supabase/supabase-js@2.119.0');
 Deno.serve(createAccountsHandler({createClient,env:name=>Deno.env.get(name)}));
}
