// Integrations are optional until the owner creates/configures the corresponding free services.
let supabaseClient=null, installPrompt=null;
window.addEventListener('beforeinstallprompt', e=>{e.preventDefault();installPrompt=e;});
function openSettings(){document.getElementById('settings').classList.remove('hidden')}
function closeSettings(){document.getElementById('settings').classList.add('hidden')}
async function enableNotifications(){
 const out=document.getElementById('notifyStatus');
 if(!('Notification'in window)){out.textContent='This browser does not support notifications. Use calendar export instead.';return}
 try{let p=await Notification.requestPermission();out.textContent=p==='granted'?'Notifications enabled while Later is open. Add dated items to your calendar for dependable reminders.':'Permission not granted. You can still export calendar reminders.'}
 catch(e){out.textContent='Could not enable notifications on this browser.'}
}
async function installLater(){
 const out=document.getElementById('installStatus');
 if(installPrompt){installPrompt.prompt();let result=await installPrompt.userChoice;out.textContent=result.outcome==='accepted'?'Later is being installed.':'Install dismissed.';installPrompt=null;return}
 out.textContent=/iphone|ipad|ipod/i.test(navigator.userAgent)?'On iPhone: open Later in Safari, tap Share, then Add to Home Screen.':'Use your browser menu and choose Install app or Add to Home Screen.';
}
function getSupabase(){
 const url=document.getElementById('sbUrl').value.trim(),key=document.getElementById('sbKey').value.trim();
 if(!url||!key)throw new Error('Add your Supabase project URL and public anon key first.');
 if(!window.supabase)throw new Error('Cloud library could not load. Check your internet connection.');
 if(!supabaseClient||supabaseClient.supabaseUrl!==url)supabaseClient=window.supabase.createClient(url,key);
 return supabaseClient;
}
async function cloudAuth(mode){
 const out=document.getElementById('cloudStatus');
 try{
  const sb=getSupabase(),email=document.getElementById('sbEmail').value.trim(),password=document.getElementById('sbPassword').value;
  if(!email||!password)throw new Error('Enter your email and password.');
  const result=mode==='signup'?await sb.auth.signUp({email,password}):await sb.auth.signInWithPassword({email,password});
  if(result.error)throw result.error;
  out.textContent=mode==='signup'?'Account created. Check your email if confirmation is enabled, then log in.':'Logged in. Tap Sync now to back up your saved items.';
 }catch(e){out.textContent=e.message||'Cloud account setup failed.'}
}
async function cloudSync(){
 const out=document.getElementById('cloudStatus');
 try{
  const sb=getSupabase(),{data:{user},error}=await sb.auth.getUser();if(error)throw error;if(!user)throw new Error('Log in to your Later account first.');
  const rows=items.map(x=>({user_id:user.id,item_id:String(x.id),title:x.title,details:x.details||'',due_date:x.date||null,due_time:x.time||null,updated_at:new Date().toISOString()}));
  if(rows.length){const {error:upErr}=await sb.from('later_items').upsert(rows,{onConflict:'user_id,item_id'});if(upErr)throw upErr;}
  const {data,error:readErr}=await sb.from('later_items').select('item_id,title,details,due_date,due_time').eq('user_id',user.id).order('updated_at',{ascending:false});
  if(readErr)throw readErr;
  const localIds=new Set(items.map(x=>String(x.id)));
  (data||[]).forEach(r=>{if(!localIds.has(r.item_id))items.push({id:Number(r.item_id)||Date.now()+Math.random(),title:r.title,details:r.details,date:r.due_date||'',time:r.due_time||'09:00'})});
  localStorage.setItem('laterItems',JSON.stringify(items));renderItems();out.textContent='Sync complete. Your saved items are backed up.'; 
 }catch(e){out.textContent=e.message||'Sync failed. Check your Supabase setup.'}
}
async function verifyPlus(){
 const out=document.getElementById('plusStatus'),key=document.getElementById('licenseKey').value.trim();
 if(!key){out.textContent='Enter the license key from your purchase receipt.';return}
 if(!LATER_CONFIG.gumroadVerifyEndpoint){out.textContent='Purchase verification is not live yet. The secure verification endpoint must be deployed and configured first.';return}
 try{
  const r=await fetch(LATER_CONFIG.gumroadVerifyEndpoint,{method:'POST',headers:{'Content-Type':'application/json'},body:JSON.stringify({license_key:key})});
  const data=await r.json();if(!r.ok||!data.success)throw new Error(data.message||'License could not be verified.');
  localStorage.setItem('laterPlus','true');out.textContent='Later Plus activated on this device. Thank you!';
 }catch(e){out.textContent=e.message||'Could not verify the purchase.'}
}
function notifySavedItem(item){
 if(!item.date||!('Notification'in window)||Notification.permission!=='granted')return;
 const target=new Date(item.date+'T'+(item.time||'09:00')+':00').getTime(),delay=target-Date.now();
 if(delay>0&&delay<2147480000){setTimeout(()=>{if(Notification.permission==='granted')new Notification('Later reminder',{body:item.title,icon:'icon-192.png'})},delay)}
}

