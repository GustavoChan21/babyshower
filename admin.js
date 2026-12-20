import {$,SUPABASE_URL,MEDIA_BUCKET,request,rpc,DEFAULT_EVENT,DEFAULT_GIFT_MESSAGE,INVITATION_SECTIONS,invitationSectionOrder,DESIGNS,dateLabel,timeLabel,httpsUrl,mediaUrl,randomToken,inviteURL,el,coverArt} from './config.js?v=20261220-10';
const SESSION_KEY='lia-session:'+new URL('./',import.meta.url).pathname;
const base=new URL('./',import.meta.url).href;
const state={session:null,guests:[],event:{...DEFAULT_EVENT},editing:null,busy:false,uploading:false};
let refreshTask=null,tab='guests',settingsLoaded=false,toastTimer=null;
const txt=(id,value)=>$(id).textContent=String(value??'');
const show=(id,yes)=>$(id).hidden=!yes;
const notice=(message,error=false)=>{clearTimeout(toastTimer);const n=$('admin-toast');n.textContent=message;n.classList.toggle('error',error);n.hidden=false;toastTimer=setTimeout(()=>n.hidden=true,6500)};
function sessionStore(value){state.session=value;if(value){try{sessionStorage.setItem(SESSION_KEY,JSON.stringify(value))}catch{}}else{try{sessionStorage.removeItem(SESSION_KEY)}catch{}}}
function sessionFrom(data){return {access_token:data.access_token,refresh_token:data.refresh_token,expires_at:data.expires_at||Math.floor(Date.now()/1000)+Number(data.expires_in||3600)}}
async function accessToken(){const s=state.session;if(!s)throw Error('Inicia sesión.');if(s.expires_at>Date.now()/1000+60)return s.access_token;if(!refreshTask){refreshTask=request('/auth/v1/token?grant_type=refresh_token',{method:'POST',body:{refresh_token:s.refresh_token}}).then(data=>{sessionStore(sessionFrom(data));return state.session.access_token}).catch(()=>{sessionStore(null);openLogin('La sesión expiró. Inicia sesión de nuevo.');throw Error('La sesión expiró.')}).finally(()=>refreshTask=null)}return refreshTask}
async function api(path,options={}){return request(path,{...options,token:await accessToken()})}
async function authorize(){if(!await rpc('lia_is_admin',{},await accessToken()))throw Error('Esta cuenta no está autorizada para organizar el evento.')}
function openLogin(message=''){show('loading-screen',false);show('organizer',false);show('guest-modal',false);show('login-screen',true);txt('login-notice',message);show('login-notice',!!message)}
async function signOut(){try{if(state.session)await api('/auth/v1/logout?scope=local',{method:'POST'})}catch{}sessionStore(null);state.guests=[];settingsLoaded=false;$('guest-rows').replaceChildren();$('settings-form').reset();selectTab('guests');openLogin()}
async function openOrganizer(){await authorize();await Promise.all([loadGuests(),loadSettings()]);show('loading-screen',false);show('login-screen',false);show('organizer',true);renderGuests()}
$('login-form').addEventListener('submit',async e=>{e.preventDefault();$('login-button').disabled=true;txt('login-button','Ingresando…');show('login-notice',false);try{const data=await request('/auth/v1/token?grant_type=password',{method:'POST',body:{email:$('login-email').value.trim(),password:$('login-password').value}});sessionStore(sessionFrom(data));$('login-password').value='';await openOrganizer()}catch(e){sessionStore(null);openLogin(e.message==='Email not confirmed'?'Confirma tu correo de Supabase y vuelve a entrar.':e.message)}finally{$('login-button').disabled=false;txt('login-button','Entrar al panel')}});
$('logout').addEventListener('click',signOut);
async function start(){try{const raw=sessionStorage.getItem(SESSION_KEY);if(raw){state.session=JSON.parse(raw);await openOrganizer();return}}catch(e){sessionStore(null);openLogin('Inicia sesión nuevamente.');return}openLogin()}
function selectTab(name){tab=name;document.querySelectorAll('[data-tab]').forEach(b=>b.classList.toggle('active',b.dataset.tab===name));show('guests-view',name==='guests');show('settings-view',name==='settings');txt('page-title',name==='guests'?'Control de invitados':'Configuración del evento');txt('page-subtitle',name==='guests'?'Gestiona invitaciones, pases y confirmaciones.':'Los cambios guardados se reflejan en todas las invitaciones.');if(name==='settings'&&!settingsLoaded)loadSettings().catch(e=>notice(e.message,true))}
document.querySelectorAll('[data-tab]').forEach(b=>b.addEventListener('click',()=>selectTab(b.dataset.tab)));
async function loadGuests(){state.guests=await api('/rest/v1/lia_guests?select=*&order=created_at.desc')||[];renderGuests()}
async function loadSettings(){const rows=await api('/rest/v1/lia_event?select=*&id=eq.1');if(!rows?.length)throw Error('No se encontró la configuración del evento. Vuelve a ejecutar supabase.sql.');state.event={...DEFAULT_EVENT,...rows[0]};settingsLoaded=true;renderSettings();txt('side-date',dateLabel(state.event.event_date));txt('admin-kicker','BABY SHOWER · '+state.event.baby.toUpperCase())}
const labels={pending:'Pendiente',yes:'Confirmado',no:'No asistirá'};
const makeButton=(title,label,action)=>{const b=el('button','icon-button',label);b.type='button';b.title=title;b.setAttribute('aria-label',title);b.addEventListener('click',action);return b};
function inviteLink(g){return inviteURL(g.token,base)}
async function copy(value){try{await navigator.clipboard.writeText(value);notice('Enlace copiado al portapapeles.')}catch{window.prompt('Copia este enlace:',value)}}
function renderGuests(){const all=state.guests;const yes=all.filter(g=>g.status==='yes');txt('m-guests',all.length);txt('m-passes',all.reduce((s,g)=>s+g.passes,0)+' pases asignados');txt('m-attending',yes.reduce((s,g)=>s+g.attendees,0));txt('m-yes',yes.length+' invitaciones confirmadas');txt('m-pending',all.filter(g=>g.status==='pending').length);txt('m-no',all.filter(g=>g.status==='no').length);
 const query=$('guest-search').value.trim().toLowerCase(),filter=$('status-filter').value;const items=all.filter(g=>(filter==='all'||g.status===filter)&&(g.name.toLowerCase().includes(query)||g.phone.includes(query)));txt('guest-count',items.length+' de '+all.length+' invitaciones');show('guests-table',!!items.length);show('no-guests',!items.length);txt('empty-title',all.length?'Sin resultados':'Aún no hay invitados');txt('empty-description',all.length?'Prueba con otro filtro.':'Agrega a tu primer invitado para generar su enlace único.');const tbody=$('guest-rows');tbody.replaceChildren();
 for(const g of items){const row=el('tr');const guestCell=el('div','guest-cell');const identity=el('div');identity.append(el('strong','',g.name),el('small','',g.phone||'Sin teléfono'));if(g.gift_visible===false)identity.append(el('small','guest-gift-hidden','Regalo oculto en este enlace'));if(g.message){const m=el('small','',g.message.slice(0,42)+(g.message.length>42?'…':''));m.title=g.message;identity.append(m)}guestCell.append(el('span','avatar',g.name.slice(0,1).toUpperCase()),identity);const name=el('td');name.append(guestCell);row.append(name,el('td','',g.passes));const status=el('td');status.append(el('span','status-badge '+g.status,labels[g.status]));row.append(status,el('td','',g.attendees));const links=el('td'),la=el('div','row-actions');
 la.append(makeButton('Copiar enlace','Copiar',()=>copy(inviteLink(g))),makeButton('Compartir por WhatsApp','WhatsApp',()=>{const phone=g.phone.replace(/\D/g,'');const message='¡Hola, '+g.name+'! 💗 Te invitamos al Baby Shower de '+state.event.baby+'. Confirma tu asistencia aquí: '+inviteLink(g);window.open('https://wa.me/'+phone+'?text='+encodeURIComponent(message),'_blank','noopener,noreferrer')}));const view=el('a','icon-button','Abrir');view.href=inviteLink(g);view.target='_blank';view.rel='noopener noreferrer';view.title='Abrir invitación';la.append(view);links.append(la);row.append(links);
 const actions=el('td'),ra=el('div','row-actions');ra.append(makeButton('Editar invitado','Editar',()=>editGuest(g)),makeButton('Regenerar enlace','Renovar',()=>{if(confirm('¿Invalidar el enlace anterior y generar otro?'))mutateGuest(g,'regenerate')}),makeButton('Eliminar invitado','Eliminar',()=>{if(confirm('¿Eliminar a '+g.name+' y desactivar su enlace?'))mutateGuest(g,'delete')}));actions.append(ra);row.append(actions);tbody.append(row)}
}
$('guest-search').addEventListener('input',renderGuests);$('status-filter').addEventListener('change',renderGuests);$('refresh-guests').addEventListener('click',()=>loadGuests().catch(e=>notice(e.message,true)));
function editGuest(g=null){state.editing=g;$('edit-name').value=g?.name||'';$('edit-gift-visible').checked=g?.gift_visible!==false;$('edit-phone').value=g?.phone||'';$('edit-passes').value=g?.passes||1;$('edit-status').value=g?.status||'pending';$('edit-attendees').max=g?.passes||1;$('edit-attendees').value=g?.attendees||g?.passes||1;$('edit-message').value=g?.message||'';show('edit-status-field',!!g);show('edit-message-field',!!g?.message);show('edit-attendees-field',g?.status==='yes');$('edit-attendees').disabled=g?.status!=='yes';txt('modal-title',g?'Editar invitado':'Nuevo invitado');txt('save-guest',g?'Guardar cambios':'Generar invitación');show('guest-modal',true);$('edit-name').focus()}
function closeModal(){show('guest-modal',false);state.editing=null}
$('new-guest').addEventListener('click',()=>editGuest());$('close-modal').addEventListener('click',closeModal);$('cancel-modal').addEventListener('click',closeModal);$('guest-modal').addEventListener('click',e=>{if(e.target===$('guest-modal'))closeModal()});document.addEventListener('keydown',e=>{if(e.key==='Escape'&&!$('guest-modal').hidden)closeModal()});$('edit-status').addEventListener('change',()=>{const yes=$('edit-status').value==='yes';show('edit-attendees-field',yes);$('edit-attendees').disabled=!yes});$('edit-passes').addEventListener('change',()=>{$('edit-attendees').max=$('edit-passes').value;$('edit-attendees').value=String(Math.min(Number($('edit-attendees').value)||1,Number($('edit-passes').value)||1))});
$('guest-form').addEventListener('submit',async e=>{e.preventDefault();if(state.busy)return;const name=$('edit-name').value.trim(),passes=Number($('edit-passes').value),status=state.editing?$('edit-status').value:'pending',attendees=status==='yes'?Number($('edit-attendees').value):0;if(!name||!Number.isInteger(passes)||passes<1||passes>100||status==='yes'&&(!Number.isInteger(attendees)||attendees<1||attendees>passes)){notice('Revisa el nombre y los pases.',true);return}state.busy=true;$('save-guest').disabled=true;try{const body={name,gift_visible:$('edit-gift-visible').checked,phone:$('edit-phone').value.trim(),passes,status,attendees,answered_at:status==='pending'?null:state.editing?.status===status&&state.editing?.answered_at?state.editing.answered_at:new Date().toISOString()};if(state.editing)await api('/rest/v1/lia_guests?id=eq.'+state.editing.id,{method:'PATCH',body,headers:{Prefer:'return=representation'}});else await api('/rest/v1/lia_guests',{method:'POST',body,headers:{Prefer:'return=representation'}});closeModal();await loadGuests();notice('Invitación guardada.')}catch(e){notice(e.message,true)}finally{state.busy=false;$('save-guest').disabled=false}});
async function mutateGuest(g,action){if(state.busy)return;state.busy=true;try{if(action==='delete')await api('/rest/v1/lia_guests?id=eq.'+g.id,{method:'DELETE',headers:{Prefer:'return=representation'}});else await api('/rest/v1/lia_guests?id=eq.'+g.id,{method:'PATCH',body:{token:randomToken()},headers:{Prefer:'return=representation'}});await loadGuests();notice(action==='delete'?'Invitación eliminada.':'Nuevo enlace generado; el anterior ya no es válido.')}catch(e){notice(e.message,true)}finally{state.busy=false}}
$('export').addEventListener('click',()=>{const cell=value=>{let s=String(value??'');if(/^[=+@\-\t\r]/.test(s))s="'"+s;return '"'+s.replaceAll('"','""')+'"'};const rows=[['Invitado','Teléfono','Pases','Estado','Asistentes','Mensaje','Confirmación','Enlace'],...state.guests.map(g=>[g.name,g.phone,g.passes,labels[g.status],g.attendees,g.message,g.answered_at,inviteLink(g)])];const a=el('a'),url=URL.createObjectURL(new Blob(['\ufeff'+rows.map(r=>r.map(cell).join(',')).join('\r\n')],{type:'text/csv;charset=utf-8'}));a.href=url;a.download='invitados-lia.csv';a.click();setTimeout(()=>URL.revokeObjectURL(url),1000)});
function renderDesignOptions(){const container=$('design-options');container.replaceChildren();for(const d of DESIGNS){const div=el('div','design-option'+(state.event.hero_design===d.id?' chosen':''));const label=el('label');const thumb=el('div','design-thumbnail thumb-'+d.id);const art=coverArt(d.id);thumb.innerHTML='<div class="thumbnail-canopy"></div><div class="thumbnail-title"><span>Baby Shower</span><strong>Lia Sheccid</strong></div><div class="mini-art">'+art.top+art.stage+'</div>';const title=el('div','design-choice-title');const radio=el('input');radio.type='radio';radio.name='hero-design';radio.value=d.id;radio.checked=state.event.hero_design===d.id;radio.addEventListener('change',()=>{state.event.hero_design=d.id;container.querySelectorAll('.design-option').forEach(n=>n.classList.toggle('chosen',n.contains(radio)))});title.append(radio,el('strong','',d.title));label.append(thumb,title,el('p','',d.description));const view=el('a','design-preview-link','Ver versión');view.href=new URL('?diseno='+d.id,base).href;view.target='_blank';view.rel='noopener noreferrer';div.append(label,view);container.append(div)}}
function renderGiftSettings() {
 const v = state.event;
 $('set-gift-enabled').checked = v.gift_enabled === true;
 $('set-gift-card').value = v.gift_card || '';
 $('set-gift-recipient').value = v.gift_recipient || '';
 $('set-gift-bank').value = v.gift_bank || '';
 $('set-gift-message').value = v.gift_message || DEFAULT_GIFT_MESSAGE;
}
function giftSettings() {
 const number = $('set-gift-card').value.replace(/[\s-]/g, '');
 const enabled = $('set-gift-enabled').checked;
 if ((enabled || number) && !/^[0-9]{16}$/.test(number)) {
  notice('Escribe los 16 dígitos de la tarjeta VISA.', true);
  $('set-gift-card').focus();
  return null;
 }
 return {
  gift_enabled: enabled,
  gift_card: number,
  gift_recipient: $('set-gift-recipient').value.trim(),
  gift_bank: $('set-gift-bank').value.trim(),
  gift_message: $('set-gift-message').value.trim()
 };
}
function renderSectionOrder(focusId, focusStep) {
 const list = $('section-order-list');
 list.replaceChildren();
 const order = invitationSectionOrder(state.event.section_order);
 let nextFocus;
 order.forEach((id, position) => {
  const label = INVITATION_SECTIONS[id];
  const row = el('li', 'section-order-row');
  row.dataset.sectionId = id;
  const name = el('span', 'section-order-name', label);
  const actions = el('div', 'section-order-actions');
  const buttons = [-1, 1].map(step => {
   const verb = step < 0 ? 'Subir' : 'Bajar';
   const button = el('button', 'outline-button', verb);
   button.type = 'button';
   button.setAttribute('aria-label', verb + ' ' + label);
   button.disabled = position + step < 0 || position + step >= order.length;
   button.addEventListener('click', () => {
    const destination = position + step;
    [order[position], order[destination]] = [order[destination], order[position]];
    state.event.section_order = order;
    txt('section-order-status', label + ' quedó en la posición ' + (destination + 1) + ' de ' + order.length + '.');
    renderSectionOrder(id, step);
   });
   actions.append(button);
   return button;
  });
  if (focusId === id) {
   const preferred = focusStep < 0 ? buttons[0] : buttons[1];
   nextFocus = preferred.disabled ? buttons.find(button => !button.disabled) : preferred;
  }
  row.append(name, actions);
  list.append(row);
 });
 nextFocus?.focus({preventScroll:true});
}

$('reset-section-order').addEventListener('click', () => {
 state.event.section_order = invitationSectionOrder();
 renderSectionOrder();
 txt('section-order-status', 'Orden inicial restaurado. Guarda la configuración para aplicarlo.');
});

function renderSettings(){const v=state.event;renderSectionOrder();$('set-baby').value=v.baby;$('set-date').value=v.event_date;$('set-time').value=v.event_time.slice(0,5);$('set-message').value=v.message;$('set-venue').value=v.venue;$('set-address').value=v.address;$('set-map').value=v.map_url;$('set-music-title').value=v.music_title;$('music-mode').value=v.music==='music:1'||v.music==='music:2'||v.music===''?v.music:'custom';$('set-music').value=v.music;$('set-video').value=v.video;$('set-video-sound').checked=v.video_sound;renderGiftSettings();renderDesignOptions();previewMedia()}
function previewMedia(){const m=mediaUrl($('set-music').value),v=mediaUrl($('set-video').value);if(m){$('preview-music').src=m;show('preview-music',true)}else{$('preview-music').removeAttribute('src');show('preview-music',false)}if(v){$('preview-video').src=v;show('preview-video',true)}else{$('preview-video').removeAttribute('src');show('preview-video',false)}show('music-url-field',$('music-mode').value==='custom')}
$('music-mode').addEventListener('change',()=>{const mode=$('music-mode').value;if(mode==='music:1'||mode==='music:2'){ $('set-music').value=mode;$('set-music-title').value=mode==='music:1'?'Melodía del bosque':'Dulce bienvenida'}else if(mode==='')$('set-music').value='';else if(!httpsUrl($('set-music').value))$('set-music').value='';previewMedia()});
$('set-music').addEventListener('change',previewMedia);$('set-video').addEventListener('change',previewMedia);
const allowedMime={'audio/mpeg':'mp3','audio/mp4':'m4a','audio/aac':'aac','audio/wav':'wav','audio/x-wav':'wav','audio/ogg':'ogg','video/mp4':'mp4','video/webm':'webm'};
async function upload(file,kind){if(!file||state.uploading)return;if(!allowedMime[file.type]||!file.type.startsWith(kind==='music'?'audio/':'video/')||file.size>25*1024*1024){notice('El archivo debe ser un audio/video admitido de máximo 25 MB.',true);return}state.uploading=true;$('save-settings').disabled=true;txt('upload-status','Subiendo archivo…');try{const key=randomToken()+'.'+allowedMime[file.type];await api('/storage/v1/object/'+MEDIA_BUCKET+'/'+key,{method:'POST',body:file,raw:true,headers:{'Content-Type':file.type,'x-upsert':'false'}});const url=SUPABASE_URL+'/storage/v1/object/public/'+MEDIA_BUCKET+'/'+key;if(kind==='music'){$('music-mode').value='custom';$('set-music').value=url;$('set-music-title').value=file.name.replace(/\.[^.]+$/,'').slice(0,100)}else $('set-video').value=url;previewMedia();txt('upload-status','Archivo cargado. Guarda la configuración para publicarlo.')}catch(e){txt('upload-status','Error: '+e.message);notice(e.message,true)}finally{state.uploading=false;$('save-settings').disabled=false}}
$('upload-music').addEventListener('change',()=>upload($('upload-music').files?.[0],'music'));$('upload-video').addEventListener('change',()=>upload($('upload-video').files?.[0],'video'));
$('settings-form').addEventListener('submit',async e=>{e.preventDefault();if(state.busy||state.uploading)return;const music=$('set-music').value.trim(),video=$('set-video').value.trim(),map=$('set-map').value.trim();if((music&&!['music:1','music:2'].includes(music)&&!httpsUrl(music))||(video&&!httpsUrl(video))||(map&&!httpsUrl(map))){notice('Los enlaces personalizados deben usar HTTPS.',true);return}const baby=$('set-baby').value.trim();if(!baby){notice('Escribe el nombre de la bebé.',true);return}const gift=giftSettings();if(!gift)return;state.busy=true;$('save-settings').disabled=true;try{const body={...gift,section_order:invitationSectionOrder(state.event.section_order),baby,event_date:$('set-date').value,event_time:$('set-time').value,venue:$('set-venue').value.trim(),address:$('set-address').value.trim(),map_url:map,music,music_title:$('set-music-title').value.trim(),video,video_sound:$('set-video-sound').checked,message:$('set-message').value.trim(),hero_design:state.event.hero_design,updated_at:new Date().toISOString()};const result=await api('/rest/v1/lia_event?id=eq.1',{method:'PATCH',body,headers:{Prefer:'return=representation'}});if(!result?.length)throw Error('No se guardaron cambios. Verifica permisos.');await loadSettings();notice('Configuración guardada.')}catch(e){notice(e.message,true)}finally{state.busy=false;$('save-settings').disabled=false}});
setInterval(()=>{if(state.session&&tab==='guests'&&document.visibilityState==='visible'&&!state.busy)loadGuests().catch(()=>{})},20000);
start();
