import { createClient } from 'https://esm.sh/@supabase/supabase-js@2.95.3';
const cfg = window.CASPIAN_CONFIG || {};
const ready = Boolean(cfg.supabaseUrl && cfg.supabasePublishableKey);
const supabase = ready ? createClient(cfg.supabaseUrl, cfg.supabasePublishableKey) : null;
let activeTicketId = null;
let activeStaffMode = false;
let activeAdminRoles = [];
let myTicketRecords = [];
let adminTicketRecords = [];
let activeAdminTicketFilter = 'all';
let activeAdminTicketQuery = '';
const $ = (id) => document.getElementById(id);
const say = (id, message, kind='') => { const el=$(id); if(el){el.textContent=message;el.className='status '+kind;} };
const esc = (value='') => String(value).replace(/[&<>"']/g, c => ({'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;',"'":'&#39;'}[c]));
const fmt = (value) => value ? new Date(value).toLocaleString('fa-IR') : '—';
async function currentUser(){ if(!supabase) return null; try { const {data,error}=await supabase.auth.getUser(); if(error) throw error; return data?.user||null; } catch(error) { console.error('Caspian auth session error:',error); return null; } }
function renderMyTickets(){
  const root=$('ticket-list');if(!root)return;
  const query=($('my-ticket-search')?.value||'').trim().toLocaleLowerCase('fa');
  const status=$('my-ticket-filter')?.value||'all';
  const filtered=myTicketRecords.filter(t=>(status==='all'||t.status===status)&&[t.subject,t.category,t.id].some(v=>String(v||'').toLocaleLowerCase('fa').includes(query)));
  root.innerHTML=filtered.length?'<div class="table-wrap"><table><thead><tr><th>شناسه</th><th>موضوع</th><th>دسته</th><th>وضعیت</th><th>تاریخ</th><th></th></tr></thead><tbody>'+filtered.map(t=>'<tr><td dir="ltr">'+esc(t.id.slice(0,8))+'</td><td>'+esc(t.subject)+'</td><td>'+esc(categoryLabel(t.category))+'</td><td>'+esc(statusLabel(t.status))+'</td><td>'+fmt(t.created_at)+'</td><td><button class="btn secondary" data-open-ticket="'+esc(t.id)+'">گفت‌وگو</button></td></tr>').join('')+'</tbody></table></div>':'<div class="empty">'+(myTicketRecords.length?'نتیجه‌ای با این فیلتر پیدا نشد.':'هنوز تیکتی ثبت نکرده‌ای.')+'</div>';
  root.querySelectorAll('[data-open-ticket]').forEach(b=>b.addEventListener('click',()=>openTicketThread(b.dataset.openTicket,false)));
}
$('my-ticket-search')?.addEventListener('input',renderMyTickets);
$('my-ticket-filter')?.addEventListener('change',renderMyTickets);
async function updateTicketView(){
  const user=await currentUser(); const panel=$('ticket-panel'), mine=$('my-tickets'), out=$('sign-out'), gate=$('account-gate');
  if(panel) panel.classList.toggle('hidden',!user); if(mine) mine.classList.toggle('hidden',!user); if(out) out.classList.toggle('hidden',!user); if(gate) gate.classList.toggle('hidden',Boolean(user));
  if($('auth-status')) say('auth-status',user?'وارد شدی: '+user.email:'برای ثبت و مشاهده تیکت ابتدا وارد حساب شو.',user?'success':'');
  if(user && $('ticket-list')){
    const {data,error}=await supabase.from('tickets').select('id,subject,category,status,created_at').order('created_at',{ascending:false});
    if(error){$('ticket-list').textContent='دریافت تیکت‌ها ناموفق بود. دوباره تلاش کن.';return;}
    myTicketRecords=data||[];
    renderMyTickets();
  }
}
async function openTicketThread(ticketId,staffMode){
  activeTicketId=ticketId;activeStaffMode=staffMode;
  const panel=$(staffMode?'admin-ticket-thread':'ticket-thread');if(panel)panel.classList.remove('hidden');
  await loadTicketMessages();
}
async function loadTicketMessages(){
  const root=$(activeStaffMode?'admin-ticket-messages':'ticket-messages');if(!root||!activeTicketId)return;
  const {data,error}=await supabase.from('ticket_messages').select('message,is_staff,created_at,author_id').eq('ticket_id',activeTicketId).order('created_at');
  if(error){root.textContent='خطا در دریافت پیام‌ها: '+error.message;return;}
  root.innerHTML=data.length?data.map(m=>'<div class="info-card" style="margin-bottom:10px"><span class="tag">'+(m.is_staff?'پاسخ تیم کاسپین':'پیام بازیکن')+' · '+fmt(m.created_at)+'</span><p style="margin:8px 0 0;white-space:pre-wrap">'+esc(m.message)+'</p></div>').join(''):'<div class="empty">هنوز پیامی در این گفت‌وگو ثبت نشده است.</div>';
}
async function sendTicketMessage(staffMode){
  if(!activeTicketId)return;
  const field=$(staffMode?'admin-ticket-reply':'ticket-reply'),status=staffMode?'admin-reply-status':'reply-status',message=field.value.trim();
  if(message.length<1){say(status,'پیام خالی قابل ارسال نیست.','error');return;}
  const user=await currentUser();
  if(!user){say(status,'نشست ورود معتبر نیست؛ دوباره وارد حساب شو.','error');return;}
  const {error}=await supabase.from('ticket_messages').insert({ticket_id:activeTicketId,author_id:user.id,message,is_staff:staffMode});
  if(error){say(status,'ارسال پیام ناموفق بود: '+error.message,'error');return;}
  field.value='';say(status,'پیام ارسال شد.','success');await loadTicketMessages();
}
$('send-ticket-reply')?.addEventListener('click',()=>sendTicketMessage(false));
$('send-admin-reply')?.addEventListener('click',()=>sendTicketMessage(true));
async function authAction(mode){
  if(!supabase){say('auth-status','اتصال دیتابیس تنظیم نشده است. فایل assets/js/config.js باید با URL و کلید عمومی پروژه پر شود.','error');return;}
  const email=$('email')?.value.trim(),password=$('password')?.value;
  if(!email||!password){say('auth-status','ایمیل و رمز عبور را وارد کن.','error');return;}
  let result;
  try { result=mode==='signup'?await supabase.auth.signUp({email,password}):await supabase.auth.signInWithPassword({email,password}); }
  catch(error){say('auth-status','ارتباط با سرویس ورود برقرار نشد. اتصال اینترنت را بررسی و دوباره تلاش کن.','error');return;}
  if(result.error){say('auth-status','عملیات ورود یا ثبت‌نام انجام نشد. اطلاعات حساب و تنظیمات احراز هویت را بررسی کن.','error');return;}
  if(mode==='signup' && !result.data?.session){say('auth-status','حساب ساخته شد. برای فعال شدن ورود، ایمیل تأیید را بررسی کن.','success');return;}
  say('auth-status','ورود موفق بود.','success');await updateTicketView();
}
$('sign-in')?.addEventListener('click',()=>authAction('signin'));
$('sign-up')?.addEventListener('click',()=>authAction('signup'));
$('sign-out')?.addEventListener('click',async()=>{await supabase?.auth.signOut();await updateTicketView();});
$('create-ticket')?.addEventListener('click',async()=>{
  if(!supabase){say('ticket-status','اتصال دیتابیس هنوز تنظیم نشده است.','error');return;}
  const user=await currentUser(),subject=$('subject').value.trim(),message=$('message').value.trim(),category=$('category').value;
  if(!user){say('ticket-status','ابتدا وارد حساب شو.','error');return;}
  if(subject.length<4||message.length<10){say('ticket-status','موضوع و شرح درخواست را کامل‌تر بنویس.','error');return;}
  const {error}=await supabase.from('tickets').insert({user_id:user.id,subject,message,category});
  if(error){say('ticket-status','ثبت تیکت ناموفق بود: '+error.message,'error');return;}
  $('subject').value='';$('message').value='';say('ticket-status','تیکت با موفقیت ثبت شد.','success');await updateTicketView();
});

let publicStaffRecords = [];
function renderPublicStaff(){
  const root=$('staff-list');if(!root)return;
  const q=($('staff-search')?.value||'').trim().toLocaleLowerCase('fa');
  const role=$('staff-role-filter')?.value||'all';
  const rows=publicStaffRecords.filter(p=>(role==='all'||p.role_label===role)&&[p.display_name,p.role_label,p.department,p.bio].some(v=>String(v||'').toLocaleLowerCase('fa').includes(q)));
  root.innerHTML=rows.length?rows.map(p=>'<article class="info-card">'+(p.avatar_url?'<img loading="lazy" decoding="async" src="'+esc(p.avatar_url)+'" alt="" style="width:64px;height:64px;object-fit:cover;border-radius:50%">':'')+'<span class="tag">'+esc(p.department||'CASPIAN TEAM')+'</span><h3>'+esc(p.display_name)+'</h3><span class="role-pill">'+esc(p.role_label)+'</span><p>'+esc(p.bio||'عضو تیم کاسپین')+'</p></article>').join(''):'<div class="empty">'+(publicStaffRecords.length?'عضوی با این فیلتر پیدا نشد.':'هنوز اعضایی برای نمایش ثبت نشده‌اند.')+'</div>';
}
$('staff-search')?.addEventListener('input',renderPublicStaff);
$('staff-role-filter')?.addEventListener('change',renderPublicStaff);

async function loadStaff(){
  const root=$('staff-list');if(!root)return;
  if(!supabase){root.innerHTML='<div class="empty">برای نمایش فهرست زنده، فایل تنظیمات اتصال دیتابیس تکمیل نشده است.</div>';return;}
  const {data,error}=await supabase.from('staff_profiles').select('display_name,role_label,department,bio,avatar_url,sort_order').eq('is_public',true).order('sort_order');
  if(error){root.innerHTML='<div class="empty">دریافت فهرست ممکن نشد: '+esc(error.message)+'</div>';return;}
  publicStaffRecords=data||[];
  const roleSelect=$('staff-role-filter');
  if(roleSelect){const roles=[...new Set(publicStaffRecords.map(p=>p.role_label).filter(Boolean))].sort((a,b)=>a.localeCompare(b,'fa'));roleSelect.innerHTML='<option value="all">همه رتبه‌ها</option>'+roles.map(role=>'<option value="'+esc(role)+'">'+esc(role)+'</option>').join('');}
  renderPublicStaff();
}
async function initAdmin(){
  if(!$('admin-sign-in'))return;
  $('admin-sign-in').addEventListener('click',async()=>{
    if(!supabase){say('admin-status','تنظیمات Supabase تکمیل نشده است.','error');return;}
    const email=$('admin-email').value.trim(),password=$('admin-password').value;
    let login;
    try { login=await supabase.auth.signInWithPassword({email,password}); }
    catch(error){say('admin-status','ارتباط با سرویس ورود برقرار نشد. دوباره تلاش کن.','error');return;}
    if(login.error){say('admin-status','ورود مدیر ناموفق بود. ایمیل و رمز عبور را بررسی کن.','error');return;}
    const signedInUser=login.data?.user || await currentUser();
    if(!signedInUser){await supabase.auth.signOut();say('admin-status','نشست ورود تأیید نشد. دوباره وارد شو.','error');return;}
    const {data:roles,error:roleError}=await supabase.from('user_roles').select('role').eq('user_id',signedInUser.id);
    if(roleError||!roles?.length){await supabase.auth.signOut();say('admin-status','این حساب هیچ دسترسی مدیریتی ثبت‌شده‌ای ندارد.','error');return;}
    const allowed=roles.some(x=>['owner','founder','supervisor','admin','moderator','support'].includes(x.role));
    activeAdminRoles=roles.map(x=>x.role);
    if(!allowed){await supabase.auth.signOut();say('admin-status','سطح دسترسی برای ورود به پنل کافی نیست.','error');return;}
    const canManageSite=activeAdminRoles.some(role=>['owner','founder','supervisor','admin'].includes(role));
    document.querySelectorAll('[data-admin-only]').forEach(section=>section.classList.toggle('hidden',!canManageSite));
    $('admin-login').classList.add('hidden');$('admin-dashboard').classList.remove('hidden');say('admin-status','دسترسی تأیید شد.','success');await loadAdmin();
  });
}
$('admin-sign-out')?.addEventListener('click',async()=>{await supabase?.auth.signOut();activeAdminRoles=[];$('admin-dashboard')?.classList.add('hidden');$('admin-login')?.classList.remove('hidden');say('admin-status','از پنل خارج شدی.','');});
function renderAdminTickets(){
  const body=$('admin-tickets');if(!body)return;
  const filtered=adminTicketRecords.filter(t=>(activeAdminTicketFilter==='all'||t.status===activeAdminTicketFilter)&&[t.id,t.subject,t.category].some(v=>String(v||'').toLocaleLowerCase('fa').includes(activeAdminTicketQuery)));
  body.innerHTML=filtered.length?filtered.map(t=>'<tr><td dir="ltr">'+esc(t.id.slice(0,8))+'</td><td>'+esc(t.subject)+'</td><td>'+esc(categoryLabel(t.category))+'</td><td>'+esc(statusLabel(t.status))+'</td><td>'+fmt(t.created_at)+'</td><td><select data-ticket="'+esc(t.id)+'" aria-label="وضعیت تیکت"><option value="open" '+(t.status==='open'?'selected':'')+'>باز</option><option value="in_progress" '+(t.status==='in_progress'?'selected':'')+'>در حال بررسی</option><option value="answered" '+(t.status==='answered'?'selected':'')+'>پاسخ داده شد</option><option value="closed" '+(t.status==='closed'?'selected':'')+'>بسته</option></select> <button class="btn secondary" data-ticket-thread="'+esc(t.id)+'">پاسخ</button></td></tr>').join(''):'<tr><td colspan="6">تیکتی مطابق فیلترها پیدا نشد.</td></tr>';
  body.querySelectorAll('[data-ticket-thread]').forEach(b=>b.addEventListener('click',()=>openTicketThread(b.dataset.ticketThread,true)));
  body.querySelectorAll('select[data-ticket]').forEach(s=>s.addEventListener('change',async()=>{
    const previous=adminTicketRecords.find(t=>t.id===s.dataset.ticket)?.status;
    if(!confirm('وضعیت این تیکت به‌روزرسانی شود؟')){s.value=previous||'open';return;}
    s.disabled=true;
    const {error}=await supabase.from('tickets').update({status:s.value}).eq('id',s.dataset.ticket);
    if(error){s.disabled=false;say('admin-status','ذخیره وضعیت ناموفق بود. دوباره تلاش کن.','error');s.value=previous||'open';}
    else{const record=adminTicketRecords.find(t=>t.id===s.dataset.ticket);if(record)record.status=s.value;say('admin-status','وضعیت تیکت به‌روزرسانی شد.','success');renderAdminTickets();}
  }));
}
$('admin-ticket-search')?.addEventListener('input',()=>{activeAdminTicketQuery=$('admin-ticket-search').value.trim().toLocaleLowerCase('fa');renderAdminTickets();});
$('admin-ticket-filter')?.addEventListener('change',()=>{activeAdminTicketFilter=$('admin-ticket-filter').value;renderAdminTickets();});
async function loadAdmin(){
  const body=$('admin-tickets');if(!body)return;
  const {data,error}=await supabase.from('tickets').select('id,subject,category,status,created_at').order('created_at',{ascending:false}).limit(100);
  if(error){body.innerHTML='<tr><td colspan="6">دریافت تیکت‌ها ناموفق بود.</td></tr>';return;}
  adminTicketRecords=data||[];renderAdminTickets();
  if(activeAdminRoles.some(role=>['owner','founder','supervisor','admin'].includes(role))) await loadAdminStaff();
}
async function loadAdminStaff(){
  const body=$('staff-admin-list');if(!body)return;
  const {data,error}=await supabase.from('staff_profiles').select('id,display_name,role_label,department,is_public').order('sort_order');
  if(error){body.innerHTML='<tr><td colspan="5">'+esc(error.message)+'</td></tr>';return;}
  body.innerHTML=data.length?data.map(p=>'<tr><td>'+esc(p.display_name)+'</td><td>'+esc(p.role_label)+'</td><td>'+esc(p.department||'—')+'</td><td>'+(p.is_public?'نمایش عمومی':'مخفی')+'</td><td><button data-remove-staff="'+esc(p.id)+'">حذف</button></td></tr>').join(''):'<tr><td colspan="5">عضوی ثبت نشده است.</td></tr>';
  body.querySelectorAll('[data-remove-staff]').forEach(button=>button.addEventListener('click',async()=>{
    if(!confirm('این عضو از فهرست عمومی حذف شود؟'))return;
    const {error}=await supabase.from('staff_profiles').delete().eq('id',button.dataset.removeStaff);
    say('staff-status',error?'حذف ناموفق بود: '+error.message:'عضو حذف شد.',error?'error':'success');
    await loadAdminStaff();
  }));
}
$('add-staff')?.addEventListener('click',async()=>{
  if(!supabase){say('staff-status','اتصال دیتابیس تنظیم نشده است.','error');return;}
  const display_name=$('staff-name').value.trim(),role_label=$('staff-role').value,department=$('staff-department').value.trim(),bio=$('staff-bio').value.trim(),sort_order=Number($('staff-order').value||10);
  let avatar_url=$('staff-avatar').value.trim();
  const avatarFile=$('staff-avatar-file')?.files?.[0];
  if(display_name.length<2){say('staff-status','نام نمایشی را وارد کن.','error');return;}
  if(avatar_url && !/^https:\/\//i.test(avatar_url)){say('staff-status','لینک تصویر باید با https:// شروع شود.','error');return;}
  if(avatarFile){
    const allowedTypes=['image/png','image/jpeg','image/webp','image/avif'];
    if(!allowedTypes.includes(avatarFile.type)||avatarFile.size>5*1024*1024){say('staff-status','فرمت تصویر معتبر نیست یا حجم آن بیشتر از ۵ مگابایت است.','error');return;}
    const ext=({ 'image/png':'png','image/jpeg':'jpg','image/webp':'webp','image/avif':'avif' })[avatarFile.type];
    const objectPath='staff/'+crypto.randomUUID()+'.'+ext;
    const {data:uploaded,error:uploadError}=await supabase.storage.from('staff-avatars').upload(objectPath,avatarFile,{cacheControl:'3600',upsert:false,contentType:avatarFile.type});
    if(uploadError){say('staff-status','بارگذاری تصویر ناموفق بود. دسترسی ذخیره‌سازی را بررسی کن.','error');return;}
    avatar_url=supabase.storage.from('staff-avatars').getPublicUrl(uploaded.path).data.publicUrl;
  }
  const {error}=await supabase.from('staff_profiles').insert({display_name,role_label,department,avatar_url:avatar_url||null,bio,sort_order,is_public:true});
  say('staff-status',error?'ثبت عضو ناموفق بود: '+error.message:'عضو تیم با موفقیت ثبت شد.',error?'error':'success');
  if(!error){$('staff-name').value='';$('staff-department').value='';$('staff-avatar').value='';if($('staff-avatar-file'))$('staff-avatar-file').value='';$('staff-bio').value='';await loadAdminStaff();}
});
function initDonation(){
  const btn=$('donate-button'),status=$('donation-status');if(!btn)return;
  const officialDonationUrl='https://donito.me/dj_caspian';
  btn.href=officialDonationUrl;btn.classList.remove('hidden');
  if(status)status.textContent='مقصد رسمی حمایت: donito.me/dj_caspian';
}
if($('ticket-panel')){if(!ready)say('auth-status','برای فعال‌سازی ورود و تیکت، URL و کلید عمومی Supabase را در assets/js/config.js وارد کن.','error');else updateTicketView();}
loadStaff();initAdmin();initDonation();


// CASPIAN PORTAL UX BATCH 3 — client-side only; no database/schema changes.
function categoryLabel(value){
  return ({technical:'مشکل فنی',report:'گزارش بازیکن',appeal:'اعتراض به مجازات',account:'حساب کاربری',other:'سایر موارد'})[value] || value || '—';
}
function statusLabel(value){
  return ({open:'باز',in_progress:'در حال بررسی',answered:'پاسخ داده شد',closed:'بسته'})[value] || value || '—';
}
function addCharacterCounter(id,min,max){
  const field=$(id); if(!field || field.dataset.counterReady) return;
  field.dataset.counterReady='true';
  const counter=document.createElement('small');
  counter.className='char-counter'; counter.id=id+'-counter';
  counter.setAttribute('aria-live','polite');
  field.insertAdjacentElement('afterend',counter);
  const described=(field.getAttribute('aria-describedby')||'').split(/\s+/).filter(Boolean);
  if(!described.includes(counter.id)) described.push(counter.id);
  field.setAttribute('aria-describedby',described.join(' '));
  const update=()=>{
    const length=field.value.length;
    counter.textContent=length.toLocaleString('fa-IR')+' / '+max.toLocaleString('fa-IR')+' کاراکتر';
    counter.classList.toggle('is-invalid',length>0 && length<min);
    counter.classList.toggle('is-near-limit',length>=max-Math.max(10,Math.round(max*.08)));
  };
  field.addEventListener('input',update); update();
}
function addRefreshButton(containerId,label,action){
  const root=$(containerId); if(!root || root.querySelector('[data-portal-refresh]')) return;
  const button=document.createElement('button');
  button.type='button'; button.className='btn secondary portal-refresh';
  button.dataset.portalRefresh='true'; button.textContent=label;
  button.addEventListener('click',async()=>{
    if(button.disabled)return;
    button.disabled=true; button.textContent='در حال بروزرسانی…';
    try{await action();}finally{button.disabled=false;button.textContent=label;}
  });
  if(containerId==='staff-list') root.insertAdjacentElement('beforebegin',button); else root.insertAdjacentElement('afterbegin',button);
}
function addThreadCloseButton(panelId){
  const panel=$(panelId); if(!panel || panel.querySelector('[data-close-thread]'))return;
  const button=document.createElement('button');
  button.type='button';button.className='btn secondary thread-close';button.dataset.closeThread='true';
  button.textContent='بستن گفت‌وگو';
  button.addEventListener('click',()=>{panel.classList.add('hidden');activeTicketId=null;});
  panel.querySelector('h2')?.insertAdjacentElement('afterend',button);
}
for(const [id,min,max] of [['subject',4,100],['message',10,4000],['ticket-reply',1,4000],['admin-ticket-reply',1,4000],['staff-name',2,80],['staff-bio',0,180]]){
  addCharacterCounter(id,min,max);
}
for(const id of ['auth-status','ticket-status','reply-status','admin-status','admin-reply-status','staff-status']){
  const node=$(id);if(node){node.setAttribute('role','status');node.setAttribute('aria-live','polite');}
}
addRefreshButton('my-tickets','بروزرسانی تیکت‌ها',updateTicketView);
addRefreshButton('admin-dashboard','بروزرسانی فهرست تیکت‌ها',loadAdmin);
addRefreshButton('staff-list','بروزرسانی اعضا',loadStaff);
addThreadCloseButton('ticket-thread');
addThreadCloseButton('admin-ticket-thread');
document.addEventListener('keydown',event=>{
  if(event.key==='Escape'){
    for(const id of ['ticket-thread','admin-ticket-thread'])$(id)?.classList.add('hidden');
    activeTicketId=null;
  }
});
document.addEventListener('error',event=>{
  const target=event.target;
  if(target instanceof HTMLImageElement && target.closest('#staff-list')){
    target.classList.add('image-unavailable');target.removeAttribute('src');target.alt='';
  }
},true);
if(supabase){
  supabase.auth.onAuthStateChange((event,session)=>{
    if(event==='SIGNED_IN'||event==='SIGNED_OUT'||event==='TOKEN_REFRESHED'){
      if($('ticket-panel')) setTimeout(()=>updateTicketView(),0);
    }
  });
}

$('upload-brand-logo')?.addEventListener('click',async()=>{
  if(!activeAdminRoles.some(role=>['owner','founder','supervisor','admin'].includes(role))){say('brand-logo-status','دسترسی لازم برای بارگذاری لوگو وجود ندارد.','error');return;}
  const file=$('brand-logo-file')?.files?.[0];
  if(!file){say('brand-logo-status','ابتدا فایل PNG لوگوی اصلی را انتخاب کن.','error');return;}
  if(file.type!=='image/png'||file.size>5*1024*1024){say('brand-logo-status','فقط فایل PNG با حجم حداکثر ۵ مگابایت مجاز است.','error');return;}
  const {data,error}=await supabase.storage.from('brand-assets').upload('caspian-official-logo.png',file,{cacheControl:'3600',upsert:true,contentType:'image/png'});
  if(error){say('brand-logo-status','بارگذاری لوگو ناموفق بود. دسترسی ذخیره‌سازی را بررسی کن.','error');return;}
  const publicUrl=supabase.storage.from('brand-assets').getPublicUrl(data.path).data.publicUrl;
  say('brand-logo-status','لوگوی رسمی با موفقیت بارگذاری شد. صفحه را تازه‌سازی کن.','success');
  const link=$('brand-logo-public-url');
  if(link){link.value=publicUrl;link.classList.remove('hidden');}
});
