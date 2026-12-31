import {$,SUPABASE_URL,MEDIA_BUCKET,request,rpc,DEFAULT_EVENT,DEFAULT_GIFT_MESSAGE,INVITATION_SECTIONS,invitationSectionOrder,DESIGNS,dateLabel,timeLabel,httpsUrl,mediaUrl,MUSIC_TRACKS,isMusicTrack,randomToken,inviteURL,el,coverArt} from './config.js?v=20261220-13';
const SESSION_KEY='lia-session:'+new URL('./',import.meta.url).pathname;
const base=new URL('./',import.meta.url).href;
const state={session:null,guests:[],groups:[],event:{...DEFAULT_EVENT},editing:null,busy:false,uploading:false};
let refreshTask=null,tab='guests',settingsLoaded=false,toastTimer=null;
const txt=(id,value)=>$(id).textContent=String(value??'');
const show=(id,yes)=>$(id).hidden=!yes;
const notice=(message,error=false)=>{clearTimeout(toastTimer);const n=$('admin-toast');n.textContent=message;n.classList.toggle('error',error);n.hidden=false;toastTimer=setTimeout(()=>n.hidden=true,6500)};
function sessionStore(value){state.session=value;if(value){try{sessionStorage.setItem(SESSION_KEY,JSON.stringify(value))}catch{}}else{try{sessionStorage.removeItem(SESSION_KEY)}catch{}}}
function sessionFrom(data){return {access_token:data.access_token,refresh_token:data.refresh_token,expires_at:data.expires_at||Math.floor(Date.now()/1000)+Number(data.expires_in||3600)}}
async function accessToken(){const s=state.session;if(!s)throw Error('Inicia sesión.');if(s.expires_at>Date.now()/1000+60)return s.access_token;if(!refreshTask){refreshTask=request('/auth/v1/token?grant_type=refresh_token',{method:'POST',body:{refresh_token:s.refresh_token}}).then(data=>{sessionStore(sessionFrom(data));return state.session.access_token}).catch(()=>{sessionStore(null);openLogin('La sesión expiró. Inicia sesión de nuevo.');throw Error('La sesión expiró.')}).finally(()=>refreshTask=null)}return refreshTask}
async function api(path,options={}){return request(path,{...options,token:await accessToken()})}
async function authorize(){if(!await rpc('lia_is_admin',{},await accessToken()))throw Error('Esta cuenta no está autorizada para organizar el evento.')}
function openLogin(message=''){if(groupDialog.open)groupDialog.close();show('loading-screen',false);show('organizer',false);show('guest-modal',false);show('login-screen',true);txt('login-notice',message);show('login-notice',!!message)}
async function signOut(){try{if(state.session)await api('/auth/v1/logout?scope=local',{method:'POST'})}catch{}sessionStore(null);state.guests=[];state.groups=[];resetGuestSelection();visibleGuestIds=[];updateBulkGuestControls();guestListLoad++;$('guest-group-filter').value='';expenses=[];expenseTagCatalog=[];latestExpenseLoad++;collapsedExpenseCategories.clear();if(expenseDialog.open)expenseDialog.close();renderExpenses();settingsLoaded=false;$('guest-rows').replaceChildren();$('settings-form').reset();selectTab('guests');openLogin()}
async function openOrganizer(){await authorize();await Promise.all([loadGuests(),loadSettings()]);show('loading-screen',false);show('login-screen',false);show('organizer',true);renderGuests()}
$('login-form').addEventListener('submit',async e=>{e.preventDefault();$('login-button').disabled=true;txt('login-button','Ingresando…');show('login-notice',false);try{const data=await request('/auth/v1/token?grant_type=password',{method:'POST',body:{email:$('login-email').value.trim(),password:$('login-password').value}});sessionStore(sessionFrom(data));$('login-password').value='';await openOrganizer()}catch(e){sessionStore(null);openLogin(e.message==='Email not confirmed'?'Confirma tu correo de Supabase y vuelve a entrar.':e.message)}finally{$('login-button').disabled=false;txt('login-button','Entrar al panel')}});
$('logout').addEventListener('click',signOut);
async function start(){try{const raw=sessionStorage.getItem(SESSION_KEY);if(raw){state.session=JSON.parse(raw);await openOrganizer();return}}catch(e){sessionStore(null);openLogin('Inicia sesión nuevamente.');return}openLogin()}
function selectTab(name){
 tab=name;
 document.querySelectorAll('[data-tab]').forEach(b=>b.classList.toggle('active',b.dataset.tab===name));
 for (const view of ['guests','expenses','settings']) show(view+'-view',view===name);
 const labels = {
  guests:['Control de invitados','Gestiona invitaciones, pases y confirmaciones.'],
  expenses:['Control de gastos','Consulta los importes, registra abonos y revisa el saldo por concepto.'],
  settings:['Configuración del evento','Los cambios guardados se reflejan en todas las invitaciones.']
 };
 const [title,description] = labels[name];
 txt('page-title',title);
 txt('page-subtitle',description);
 if (name==='settings'&&!settingsLoaded) loadSettings().catch(e=>notice(e.message,true));
 if (name==='expenses') loadExpenses();
}
document.querySelectorAll('[data-tab]').forEach(b=>b.addEventListener('click',()=>selectTab(b.dataset.tab)));
async function loadGuests() {
 const load=++guestListLoad;
 const [guests,groups]=await Promise.all([
  api('/rest/v1/lia_guests?select=*&order=created_at.desc'),
  api('/rest/v1/lia_guest_groups?select=id,name&order=name.asc')
 ]);
 if(load!==guestListLoad || !state.session)return;
 state.guests=guests||[];
 state.groups=groups||[];
 renderGroupControls();
 renderGuests();
}
async function loadSettings(){const rows=await api('/rest/v1/lia_event?select=*&id=eq.1');if(!rows?.length)throw Error('No se encontró la configuración del evento. Vuelve a ejecutar supabase.sql.');state.event={...DEFAULT_EVENT,...rows[0]};settingsLoaded=true;renderSettings();txt('side-date',dateLabel(state.event.event_date));txt('admin-kicker','BABY SHOWER · '+state.event.baby.toUpperCase())}
const labels={pending:'Pendiente',yes:'Confirmado',no:'No asistirá'};
const makeButton=(title,label,action)=>{const b=el('button','icon-button',label);b.type='button';b.title=title;b.setAttribute('aria-label',title);b.addEventListener('click',action);return b};
function inviteLink(g){return inviteURL(g.token,base)}
async function copyInvitation(guest) {
 const value='Invitación '+guest.name.trim().replace(/\s+/g,' ')+': '+inviteLink(guest);
 try {
  await navigator.clipboard.writeText(value);
  notice('Invitación copiada al portapapeles.');
 } catch {
  window.prompt('Copia el texto de la invitación:',value);
 }
}
const normalizeGuestSearch = value => String(value??'').normalize('NFD').replace(/\p{M}/gu,'').toLocaleLowerCase('es-MX');
function renderGuests(){
 const all=state.guests;
 renderGuestStatistics(all,state.groups);
 const query=normalizeGuestSearch($('guest-search').value.trim()),filter=$('status-filter').value;const group=$('guest-group-filter').value;
 const items=all.filter(g=>(filter==='all'||g.status===filter)
  && (!group||(group==='unassigned'?!g.group_id:g.group_id===group))
  && (normalizeGuestSearch(g.name).includes(query)||g.phone.includes(query)||normalizeGuestSearch(g.internal_tag).includes(query)));
 visibleGuestIds = items.map(guest=>guest.id);
 const visibleSet = new Set(visibleGuestIds);
 for (const id of selectedGuests) if (!visibleSet.has(id)) selectedGuests.delete(id);
 show('guest-group-summary',Boolean(group));
 if(group) {
  const passes=items.reduce((n,g)=>n+g.passes,0);
  const attending=items.reduce((n,g)=>n+(g.status==='yes'?g.attendees:0),0);
  txt('guest-group-summary',groupLabel(group)+' · '+items.length+' invitaciones · '+passes+' pases · '+attending+' personas confirmadas');
 }txt('guest-count',items.length+' de '+all.length+' invitaciones');show('guests-table',!!items.length);show('no-guests',!items.length);txt('empty-title',all.length?'Sin resultados':'Aún no hay invitados');txt('empty-description',all.length?'Prueba con otro filtro.':'Agrega a tu primer invitado para generar su enlace único.');const tbody=$('guest-rows');tbody.replaceChildren();
 for(const g of items){const row=el('tr');const guestCell=el('div','guest-cell');const identity=el('div');identity.append(el('strong','',g.name));if(g.internal_tag)identity.append(el('small','guest-internal-tag',g.internal_tag));identity.append(el('small','',g.phone||'Sin teléfono'),el('small','guest-group-chip',groupLabel(g.group_id)));if(g.gift_visible===false)identity.append(el('small','guest-gift-hidden','Regalo oculto en este enlace'));if(g.message){const m=el('small','',g.message.slice(0,42)+(g.message.length>42?'…':''));m.title=g.message;identity.append(m)}guestCell.append(el('span','avatar',g.name.slice(0,1).toUpperCase()),identity);const name=el('td');name.append(guestCell);row.append(guestSelectionCell(g),name,el('td','',g.passes));const status=el('td');status.append(el('span','status-badge '+g.status,labels[g.status]));row.append(status,el('td','',g.attendees));const links=el('td'),la=el('div','row-actions');
 la.append(makeButton('Copiar enlace','Copiar',()=>copyInvitation(g)),makeButton('Compartir por WhatsApp','WhatsApp',()=>{const phone=g.phone.replace(/\D/g,'');const message='¡Hola, '+g.name+'! 💗 Te invitamos al Baby Shower de '+state.event.baby+'. Confirma tu asistencia aquí: '+inviteLink(g);window.open('https://wa.me/'+phone+'?text='+encodeURIComponent(message),'_blank','noopener,noreferrer')}));const view=el('a','icon-button','Abrir');view.href=inviteLink(g);view.target='_blank';view.rel='noopener noreferrer';view.title='Abrir invitación';la.append(view);links.append(la);row.append(links);
 const actions=el('td'),ra=el('div','row-actions');ra.append(makeButton('Editar invitado','Editar',()=>editGuest(g)),makeButton('Regenerar enlace','Renovar',()=>{if(confirm('¿Invalidar el enlace anterior y generar otro?'))mutateGuest(g,'regenerate')}),makeButton('Eliminar invitado','Eliminar',()=>{if(confirm('¿Eliminar a '+g.name+' y desactivar su enlace?'))mutateGuest(g,'delete')}));actions.append(ra);row.append(actions);tbody.append(row)}
 updateBulkGuestControls();
}
function renderFilteredGuests() {
 resetGuestSelection();
 renderGuests();
}
$('guest-search').addEventListener('input',renderFilteredGuests);$('status-filter').addEventListener('change',renderFilteredGuests);$('refresh-guests').addEventListener('click',()=>loadGuests().catch(e=>notice(e.message,true)));
function editGuest(g=null){state.editing=g;
 const groups=$('edit-guest-group');
 groups.replaceChildren(new Option('Sin grupo',''),...state.groups.map(group=>new Option(group.name,group.id)));
 const groupId=g ? g.group_id : $('guest-group-filter').value;
 groups.value=state.groups.some(group=>group.id===groupId) ? groupId : '';
 $('edit-name').value=g?.name||'';$('edit-guest-tag').value=g?.internal_tag||'';$('edit-gift-visible').checked=g?.gift_visible!==false;$('edit-phone').value=g?.phone||'';$('edit-passes').value=g?.passes||1;$('edit-status').value=g?.status||'pending';$('edit-attendees').max=g?.passes||1;$('edit-attendees').value=g?.attendees||g?.passes||1;$('edit-message').value=g?.message||'';show('edit-status-field',!!g);show('edit-message-field',!!g?.message);show('edit-attendees-field',g?.status==='yes');$('edit-attendees').disabled=g?.status!=='yes';txt('modal-title',g?'Editar invitado':'Nuevo invitado');txt('save-guest',g?'Guardar cambios':'Generar invitación');show('guest-modal',true);$('edit-name').focus()}
function closeModal(){show('guest-modal',false);state.editing=null}
$('new-guest').addEventListener('click',()=>editGuest());$('close-modal').addEventListener('click',closeModal);$('cancel-modal').addEventListener('click',closeModal);$('guest-modal').addEventListener('click',e=>{if(e.target===$('guest-modal'))closeModal()});document.addEventListener('keydown',e=>{if(e.key==='Escape'&&!$('guest-modal').hidden)closeModal()});$('edit-status').addEventListener('change',()=>{const yes=$('edit-status').value==='yes';show('edit-attendees-field',yes);$('edit-attendees').disabled=!yes});$('edit-passes').addEventListener('change',()=>{$('edit-attendees').max=$('edit-passes').value;$('edit-attendees').value=String(Math.min(Number($('edit-attendees').value)||1,Number($('edit-passes').value)||1))});
$('guest-form').addEventListener('submit',async e=>{e.preventDefault();if(state.busy)return;const name=$('edit-name').value.trim(),passes=Number($('edit-passes').value),status=state.editing?$('edit-status').value:'pending',attendees=status==='yes'?Number($('edit-attendees').value):0;if(!name||!Number.isInteger(passes)||passes<1||passes>100||status==='yes'&&(!Number.isInteger(attendees)||attendees<1||attendees>passes)){notice('Revisa el nombre y los pases.',true);return}state.busy=true;$('save-guest').disabled=true;try{const body={name,internal_tag:$('edit-guest-tag').value.trim(),group_id:$('edit-guest-group').value||null,gift_visible:$('edit-gift-visible').checked,phone:$('edit-phone').value.trim(),passes,status,attendees,answered_at:status==='pending'?null:state.editing?.status===status&&state.editing?.answered_at?state.editing.answered_at:new Date().toISOString()};if(state.editing)await api('/rest/v1/lia_guests?id=eq.'+state.editing.id,{method:'PATCH',body,headers:{Prefer:'return=representation'}});else await api('/rest/v1/lia_guests',{method:'POST',body,headers:{Prefer:'return=representation'}});closeModal();await loadGuests();notice('Invitación guardada.')}catch(e){notice(e.message,true)}finally{state.busy=false;$('save-guest').disabled=false}});
async function mutateGuest(g,action){if(state.busy)return;state.busy=true;try{if(action==='delete')await api('/rest/v1/lia_guests?id=eq.'+g.id,{method:'DELETE',headers:{Prefer:'return=representation'}});else await api('/rest/v1/lia_guests?id=eq.'+g.id,{method:'PATCH',body:{token:randomToken()},headers:{Prefer:'return=representation'}});await loadGuests();notice(action==='delete'?'Invitación eliminada.':'Nuevo enlace generado; el anterior ya no es válido.')}catch(e){notice(e.message,true)}finally{state.busy=false}}
$('export').addEventListener('click',()=>{const cell=value=>{let s=String(value??'');if(/^[=+@\-\t\r]/.test(s))s="'"+s;return '"'+s.replaceAll('"','""')+'"'};const rows=[['Invitado','Grupo','Teléfono','Pases','Estado','Asistentes','Mensaje','Confirmación','Enlace'],...state.guests.map(g=>[g.name,groupLabel(g.group_id),g.phone,g.passes,labels[g.status],g.attendees,g.message,g.answered_at,inviteLink(g)])];const a=el('a'),url=URL.createObjectURL(new Blob(['\ufeff'+rows.map(r=>r.map(cell).join(',')).join('\r\n')],{type:'text/csv;charset=utf-8'}));a.href=url;a.download='invitados-lia.csv';a.click();setTimeout(()=>URL.revokeObjectURL(url),1000)});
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

function renderSettings(){const v=state.event;renderSectionOrder();$('set-baby').value=v.baby;$('set-date').value=v.event_date;$('set-time').value=v.event_time.slice(0,5);$('set-message').value=v.message;$('set-venue').value=v.venue;$('set-address').value=v.address;$('set-map').value=v.map_url;$('set-music-title').value=v.music_title;$('music-mode').value=isMusicTrack(v.music)||v.music===''?v.music:'custom';$('set-music').value=v.music;$('set-video').value=v.video;$('set-video-sound').checked=v.video_sound;renderGiftSettings();renderDesignOptions();previewMedia()}
function previewMedia(){const m=mediaUrl($('set-music').value),v=mediaUrl($('set-video').value);if(m){$('preview-music').src=m;show('preview-music',true)}else{$('preview-music').removeAttribute('src');show('preview-music',false)}if(v){$('preview-video').src=v;show('preview-video',true)}else{$('preview-video').removeAttribute('src');show('preview-video',false)}show('music-url-field',$('music-mode').value==='custom')}
$('music-mode').addEventListener('change',()=>{const mode=$('music-mode').value;if(isMusicTrack(mode)){ $('set-music').value=mode;$('set-music-title').value=MUSIC_TRACKS[mode].title}else if(mode==='')$('set-music').value='';else if(!httpsUrl($('set-music').value))$('set-music').value='';previewMedia()});
$('set-music').addEventListener('change',previewMedia);$('set-video').addEventListener('change',previewMedia);
const allowedMime={'audio/mpeg':'mp3','audio/mp4':'m4a','audio/aac':'aac','audio/wav':'wav','audio/x-wav':'wav','audio/ogg':'ogg','video/mp4':'mp4','video/webm':'webm'};
async function upload(file,kind){if(!file||state.uploading)return;if(!allowedMime[file.type]||!file.type.startsWith(kind==='music'?'audio/':'video/')||file.size>25*1024*1024){notice('El archivo debe ser un audio/video admitido de máximo 25 MB.',true);return}state.uploading=true;$('save-settings').disabled=true;txt('upload-status','Subiendo archivo…');try{const key=randomToken()+'.'+allowedMime[file.type];await api('/storage/v1/object/'+MEDIA_BUCKET+'/'+key,{method:'POST',body:file,raw:true,headers:{'Content-Type':file.type,'x-upsert':'false'}});const url=SUPABASE_URL+'/storage/v1/object/public/'+MEDIA_BUCKET+'/'+key;if(kind==='music'){$('music-mode').value='custom';$('set-music').value=url;$('set-music-title').value=file.name.replace(/\.[^.]+$/,'').slice(0,100)}else $('set-video').value=url;previewMedia();txt('upload-status','Archivo cargado. Guarda la configuración para publicarlo.')}catch(e){txt('upload-status','Error: '+e.message);notice(e.message,true)}finally{state.uploading=false;$('save-settings').disabled=false}}
$('upload-music').addEventListener('change',()=>upload($('upload-music').files?.[0],'music'));$('upload-video').addEventListener('change',()=>upload($('upload-video').files?.[0],'video'));
$('settings-form').addEventListener('submit',async e=>{e.preventDefault();if(state.busy||state.uploading)return;const music=$('set-music').value.trim(),video=$('set-video').value.trim(),map=$('set-map').value.trim();if((music&&!isMusicTrack(music)&&!httpsUrl(music))||(video&&!httpsUrl(video))||(map&&!httpsUrl(map))){notice('Los enlaces personalizados deben usar HTTPS.',true);return}const baby=$('set-baby').value.trim();if(!baby){notice('Escribe el nombre de la bebé.',true);return}const gift=giftSettings();if(!gift)return;state.busy=true;$('save-settings').disabled=true;try{const body={...gift,section_order:invitationSectionOrder(state.event.section_order),baby,event_date:$('set-date').value,event_time:$('set-time').value,venue:$('set-venue').value.trim(),address:$('set-address').value.trim(),map_url:map,music,music_title:$('set-music-title').value.trim(),video,video_sound:$('set-video-sound').checked,message:$('set-message').value.trim(),hero_design:state.event.hero_design,updated_at:new Date().toISOString()};const result=await api('/rest/v1/lia_event?id=eq.1',{method:'PATCH',body,headers:{Prefer:'return=representation'}});if(!result?.length)throw Error('No se guardaron cambios. Verifica permisos.');await loadSettings();notice('Configuración guardada.')}catch(e){notice(e.message,true)}finally{state.busy=false;$('save-settings').disabled=false}});
setInterval(()=>{if(state.session&&tab==='guests'&&document.visibilityState==='visible'&&!state.busy)loadGuests().catch(()=>{})},20000);
// Gastos privados del organizador
const money = new Intl.NumberFormat('es-MX', {style:'currency', currency:'MXN'});
const mxn = cents => money.format(cents / 100);
const expenseDialog = $('expense-dialog');
let expenses = [];
let expenseTagCatalog = [];
const collapsedExpenseCategories = new Set();
const expenseTagPresets = [
  'Dinero apartado',
  'Pagado con dinero apartado',
  'Se pagará con tarjeta',
  'Se pagará con tarjeta y dinero apartado',
  'Se pagará el día del evento'
];
let expenseEditor = null;
let savingExpense = false;
let latestExpenseLoad = 0;
const NO_EXPENSE_CATEGORY = 'Sin categoría';
const expenseCategoryPresets = ['Evento','Decoración','Local','Alimentos y bebidas (AyB)','Papelería e impresos','Otros',NO_EXPENSE_CATEGORY];
const expenseCategoryCollator = new Intl.Collator('es-MX');

function categoryLabel(value) {
  return String(value ?? '').trim().replace(/\s+/g,' ') || NO_EXPENSE_CATEGORY;
}

function categoryKey(label) {
  return categoryLabel(label).toLocaleLowerCase('es-MX');
}

function knownExpenseCategories() {
  const categories = new Map(expenseCategoryPresets.map(label=>[categoryKey(label),label]));
  for (const {category} of expenses) {
    const key = categoryKey(category);
    if (!categories.has(key)) categories.set(key,categoryLabel(category));
  }
  return categories;
}

function syncCustomCategoryField() {
  const custom = !$('expense-category-fields').hidden && $('expense-category').value === '';
  show('expense-custom-category-field',custom);
  $('expense-custom-category').required = custom;
}

function expenseTotals(records) {
  return records.reduce((result, expense) => ({
    total: result.total + expense.total_cents,
    paid: result.paid + expense.paid_cents
  }), {total:0, paid:0});
}

function expenseAmounts(total,paid) {
  const amounts = el('dl','expense-amounts');
  for (const [label,cents] of [['Total',total],['Pagado',paid],['Saldo',total-paid]]) {
    const entry = el('div');
    entry.append(el('dt','',label),el('dd','',mxn(cents)));
    amounts.append(entry);
  }
  return amounts;
}

function parseCents(value) {
  const [whole, decimal = ''] = value.trim().replace(',', '.').split('.');
  if (!/^\d+$/.test(whole) || !/^\d{0,2}$/.test(decimal) || (value.match(/[.,]/g)||[]).length > 1) return 0;
  const cents = Number(whole) * 100 + Number(decimal.padEnd(2, '0'));
  return Number.isSafeInteger(cents) && cents <= 1000000000 ? cents : 0;
}

async function loadExpenses() {
  const loadId = ++latestExpenseLoad;
  const session = state.session;
  txt('expenses-status', 'Cargando gastos…');
  try {
    const [data, catalog] = await Promise.all([
      api('/rest/v1/lia_expenses?select=id,title,total_cents,paid_cents,category,tag,lia_expense_payments(id,amount_cents,paid_on,method,note,created_at,tag)&order=created_at.asc,title.asc'),
      api('/rest/v1/lia_expense_tags?select=name&order=name.asc').catch(() => null)
    ]);
    if (loadId !== latestExpenseLoad || !state.session || !session) return;
    expenses = Array.isArray(data) ? data : [];
    if (Array.isArray(catalog)) expenseTagCatalog = catalog.map(({name}) => name);
    renderExpenses();
  } catch {
    if (loadId === latestExpenseLoad) txt('expenses-status', 'No se pudieron cargar los gastos. Pulsa Actualizar para reintentar.');
  }
}

function expenseTags() {
  const tags = expenses.flatMap(expense => [expense.tag, ...(expense.lia_expense_payments || []).map(payment => payment.tag)]);
  return [...new Set(tags.filter(Boolean))].sort(expenseCategoryCollator.compare);
}

function matchesExpenseStatus(expense, status) {
  const fullyPaid = expense.paid_cents === expense.total_cents;
  switch (status) {
    case 'paid': return fullyPaid;
    case 'pending': return !fullyPaid;
    case 'partial': return !fullyPaid && expense.paid_cents > 0;
    case 'unpaid': return !fullyPaid && expense.paid_cents === 0;
    default: return true;
  }
}

function renderExpenses() {
  const list = $('expense-list');
  const expanded = new Set([...list.querySelectorAll('.expense-history[open]')].map(node => node.dataset.expenseId));
  list.replaceChildren();
  const totals = expenseTotals(expenses);
  txt('expenses-total', mxn(totals.total));
  txt('expenses-paid', mxn(totals.paid));
  txt('expenses-balance', mxn(totals.total - totals.paid));
  const categories = knownExpenseCategories();
  const groups = new Map();
  for (const expense of expenses) {
    const key = categoryKey(expense.category);
    if (!groups.has(key)) groups.set(key,[]);
    groups.get(key).push(expense);
  }

  const keys = [...groups.keys()].sort((a,b) => {
    const unassigned = categoryKey(NO_EXPENSE_CATEGORY);
    if (a === unassigned) return 1;
    if (b === unassigned) return -1;
    return expenseCategoryCollator.compare(categories.get(a),categories.get(b));
  });
  const filter = $('expense-category-filter');
  const active = groups.has(filter.value) ? filter.value : '';
  filter.replaceChildren(new Option('Todas las categorías',''),...keys.map(key=>new Option(categories.get(key),key)));
  filter.value = active;
  const tagFilter = $('expense-tag-filter');
  const tags = expenseTags();
  const activeTag = tags.includes(tagFilter.value) ? tagFilter.value : '';
  tagFilter.replaceChildren(new Option('Todas las etiquetas',''), ...tags.map(tag => new Option(tag, tag)));
  tagFilter.value = activeTag;
  const status = $('expense-status-filter').value;
  const visible = (active ? groups.get(active) : expenses).filter(expense =>
    matchesExpenseStatus(expense, status) && (!activeTag || expense.tag === activeTag ||
      (expense.lia_expense_payments || []).some(payment => payment.tag === activeTag)));
  const visibleIds = new Set(visible.map(expense => expense.id));
  const unpaid = visible.filter(expense => expense.paid_cents < expense.total_cents).length;
  const emptyMessage = expenses.length ? 'No hay gastos que coincidan con los filtros.' : 'Aún no hay gastos registrados.';
  txt('expenses-status', visible.length ? visible.length + (visible.length === 1 ? ' gasto' : ' gastos') + ' · ' + unpaid + ' con saldo pendiente' : emptyMessage);
  for (const id of ['expand-expense-groups', 'collapse-expense-groups']) $(id).disabled = !visible.length;

  for (const key of keys) {
    const group = groups.get(key).filter(expense => visibleIds.has(expense.id));
    if (!group.length) continue;
    const groupTotals = expenseTotals(group);
    const block = el('details','expense-group');
    block.dataset.category = key;
    block.open = !collapsedExpenseCategories.has(key);
    block.addEventListener('toggle', () => {
      if (!block.isConnected) return;
      if (block.open) collapsedExpenseCategories.delete(key);
      else collapsedExpenseCategories.add(key);
    });
    const header = el('summary','expense-group-header');
    const labels = el('div');
    labels.append(el('h3','',categories.get(key)),el('span','',group.length+(group.length===1?' gasto':' gastos')));
    header.append(el('span','expense-group-chevron'), labels, expenseAmounts(groupTotals.total,groupTotals.paid));
    const cards = el('div','expense-group-cards');
    cards.append(...group.map(expense=>expenseCard(expense,expanded)));
    block.append(header,cards);
    list.append(block);
  }
}

function expenseCard(expense, expanded) {
  const balance = expense.total_cents - expense.paid_cents;
  const card = el('article','expense-card');
  const header = el('div','expense-card-heading');
  header.append(el('h4','',expense.title),el('span','status-badge '+(balance === 0 ? 'yes' : 'pending'),balance === 0 ? 'Pagado' : 'Pendiente'));
  const amounts = expenseAmounts(expense.total_cents,expense.paid_cents);
  const controls = el('div','button-row expense-actions');
  const add = makeButton('Agregar abono a '+expense.title,'Agregar abono',()=>openExpenseEditor('payment',expense));
  add.disabled = balance === 0;
  controls.append(add,makeButton('Editar gasto '+expense.title,'Editar gasto',()=>openExpenseEditor('edit',expense)),
    makeButton('Eliminar gasto '+expense.title,'Eliminar',()=>removeExpenseRecord(expense)));

  const history = el('details','expense-history');
  history.dataset.expenseId = expense.id;
  history.open = expanded.has(expense.id);
  const payments = [...(expense.lia_expense_payments||[])].sort((a,b)=>(b.paid_on||b.created_at).localeCompare(a.paid_on||a.created_at));
  history.append(el('summary','','Historial de pagos ('+payments.length+')'));
  if (!payments.length) history.append(el('p','','Todavía no se registran abonos.'));
  else {
    const rows=el('ul','expense-payments');
    for (const payment of payments) {
      const row=el('li');
      const values=el('div');
      values.append(el('strong','',mxn(payment.amount_cents)),
        el('span','',[payment.paid_on ? dateLabel(payment.paid_on) : 'Sin fecha',payment.method||'Método sin especificar',payment.note].filter(Boolean).join(' · ')));
      if (payment.tag) values.append(el('span','expense-tag',payment.tag));
      const actions = el('div','button-row expense-actions');
      actions.append(makeButton('Editar etiqueta del abono de '+mxn(payment.amount_cents),'Editar etiqueta',()=>openExpenseEditor('payment-tag',expense,payment)),
        makeButton('Eliminar abono de '+mxn(payment.amount_cents),'Eliminar abono',()=>removeExpenseRecord(expense,payment)));
      row.append(values,actions);
      rows.append(row);
    }
    history.append(rows);
  }
  card.append(header);
  if (expense.tag) card.append(el('span','expense-tag',expense.tag));
  card.append(amounts,controls,history);
  return card;
}

function openExpenseEditor(mode, expense=null, existingPayment=null) {
  $('expense-form').reset();
  const payment = mode === 'payment';
  const tagOnly = mode === 'payment-tag';
  const editingExpense = mode === 'edit';
  expenseEditor = { mode, expense, existingPayment };
  show('expense-amount-field',!tagOnly);
  $('expense-amount').disabled = tagOnly;
  const currentTag = existingPayment?.tag || (editingExpense ? expense.tag : '');
  const tags = [...new Set([...expenseTagPresets, ...expenseTagCatalog, ...expenseTags()])]
    .sort(expenseCategoryCollator.compare);
  const tagSelector = $('expense-tag');
  tagSelector.replaceChildren(new Option('Sin etiqueta', ''),
    ...tags.map(tag => new Option(tag, 'tag:' + tag)), new Option('＋ Crear nueva etiqueta…', 'new'));
  tagSelector.value = currentTag ? 'tag:' + currentTag : '';
  syncCustomTagField();
  show('expense-form-error',false);
  show('expense-payment-fields',payment);
  show('expense-name-field',!payment && !tagOnly);
  show('expense-category-fields',!payment && !tagOnly);
  const categories = knownExpenseCategories();
  const selector = $('expense-category');
  selector.replaceChildren(...[...categories.values()].map(label=>new Option(label,label)),new Option('＋ Nueva categoría…',''));
  selector.value = categories.get(categoryKey(expense?.category)) || NO_EXPENSE_CATEGORY;
  syncCustomCategoryField();
  show('expense-dialog-context',Boolean(expense));
  txt('expense-dialog-context',tagOnly ? expense.title+' · Abono de '+mxn(existingPayment.amount_cents) : expense ? expense.title+' · Saldo actual '+mxn(expense.total_cents-expense.paid_cents) : '');
  txt('expense-dialog-title',tagOnly?'Editar etiqueta del abono':payment?'Agregar abono':editingExpense?'Editar gasto':'Nuevo gasto');
  txt('expense-amount-label',payment?'Monto del abono (MXN)':'Importe total (MXN)');
  txt('save-expense',tagOnly?'Guardar etiqueta':payment?'Guardar abono':'Guardar gasto');
  $('expense-name').required = !payment && !tagOnly;
  $('expense-name').value = expense && !payment ? expense.title : '';
  $('expense-amount').value = expense && !payment ? (expense.total_cents / 100).toFixed(2) : '';
  $('expense-amount').max = payment ? ((expense.total_cents-expense.paid_cents)/100).toFixed(2) : '10000000';
  expenseDialog.showModal();
  $(tagOnly?'expense-tag':payment?'expense-amount':'expense-name').focus();
}

function syncCustomTagField() {
  const creating = $('expense-tag').value === 'new';
  show('expense-custom-tag-field', creating);
  $('expense-custom-tag').required = creating;
}

function expenseError(error) {
  return error?.code === '23514' ? 'El saldo cambió o el importe no es válido. Actualiza el listado y revisa los montos.' : error.message;
}

async function removeExpenseRecord(expense, payment=null) {
  if (savingExpense) return;
  const question = payment ? '¿Eliminar este abono y actualizar el saldo?' : '¿Eliminar «'+expense.title+'» y su historial de pagos?';
  if (!confirm(question)) return;
  savingExpense = true;
  try {
    const table = payment ? 'lia_expense_payments' : 'lia_expenses';
    const id = (payment || expense).id;
    await api('/rest/v1/'+table+'?id=eq.'+encodeURIComponent(id),{method:'DELETE'});
    await loadExpenses();
    notice(payment?'Abono eliminado.':'Gasto eliminado.');
  } catch (error) {
    notice(expenseError(error),true);
  } finally {
    savingExpense=false;
  }
}

$('new-expense').addEventListener('click',()=>openExpenseEditor('new'));
$('refresh-expenses').addEventListener('click',loadExpenses);
for (const id of ['expense-category-filter','expense-status-filter','expense-tag-filter']) $(id).addEventListener('change',renderExpenses);
for (const [id, open] of [['expand-expense-groups',true],['collapse-expense-groups',false]]) {
  $(id).addEventListener('click', () => {
    for (const group of $('expense-list').querySelectorAll('.expense-group')) group.open = open;
  });
}
$('expense-category').addEventListener('change',()=>{
  syncCustomCategoryField();
  if (!$('expense-custom-category-field').hidden) $('expense-custom-category').focus();
});
$('expense-tag').addEventListener('change', () => {
  syncCustomTagField();
  if (!$('expense-custom-tag-field').hidden) $('expense-custom-tag').focus();
});
for (const id of ['close-expense','cancel-expense']) $(id).addEventListener('click',()=>expenseDialog.close());
$('expense-form').addEventListener('submit',async event=>{
  event.preventDefault();
  if (!expenseEditor || savingExpense) return;
  const {mode,expense,existingPayment} = expenseEditor;
  const tagOnly = mode === 'payment-tag';
  const selectedTag = $('expense-tag').value;
  const creatingTag = selectedTag === 'new';
  const tag = (creatingTag ? $('expense-custom-tag').value.trim().replace(/\s+/g, ' ') : selectedTag.slice(4)) || null;
  const cents = parseCents($('expense-amount').value);
  const title = $('expense-name').value.trim();
  const payment = mode === 'payment';
  const formError = message => { txt('expense-form-error',message);show('expense-form-error',true); };
  if (creatingTag && !tag) return formError('Escribe el nombre de la nueva etiqueta.');
  if (!tagOnly && (!cents || (!payment && !title))) return formError('Completa el concepto y un importe válido.');
  const chosen = $('expense-category').value || $('expense-custom-category').value;
  if (!tagOnly && !payment && !chosen.trim()) return formError('Escribe un nombre para la nueva categoría.');
  const category = knownExpenseCategories().get(categoryKey(chosen)) || categoryLabel(chosen);
  if (payment && cents > expense.total_cents-expense.paid_cents) return formError('El abono no puede superar el saldo pendiente.');
  if (mode==='edit' && cents<expense.paid_cents) return formError('El total debe cubrir el importe ya pagado.');
  savingExpense=true;
  $('save-expense').disabled=true;
  show('expense-form-error',false);
  try {
    const table = payment || tagOnly ? 'lia_expense_payments' : 'lia_expenses';
    const recordId = tagOnly ? existingPayment.id : mode === 'edit' ? expense.id : null;
    const path = '/rest/v1/'+table+(recordId?'?id=eq.'+encodeURIComponent(recordId):'');
    const body = tagOnly ? {tag} : payment ? {expense_id:expense.id,amount_cents:cents,paid_on:$('expense-date').value||null,
      method:$('expense-method').value,note:$('expense-note').value.trim(),tag} : {title,total_cents:cents,category,tag};
    await api(path,{method:recordId?'PATCH':'POST',body});
    expenseDialog.close();
    await loadExpenses();
    notice(tagOnly?'Etiqueta guardada.':payment?'Abono guardado.':'Gasto guardado.');
  } catch (error) {
    formError(expenseError(error));
  } finally {
    savingExpense=false;
    $('save-expense').disabled=false;
  }
});

const groupDialog = $('guest-groups-dialog');
let guestListLoad = 0;

function groupLabel(id) {
  return state.groups.find(group => group.id === id)?.name || 'Sin grupo';
}

function resetGroupEditor(name = '') {
  $('guest-group-edit-id').value = '';
  $('guest-group-name').value = name;
  txt('save-guest-group','Crear grupo');
  show('cancel-group-edit',false);
}

function renderGroupControls() {
  const filter = $('guest-group-filter');
  const active = filter.value;
  filter.replaceChildren(new Option('Todos los grupos',''),new Option('Sin grupo','unassigned'),
    ...state.groups.map(group=>new Option(group.name,group.id)));
  filter.value = [...filter.options].some(option=>option.value===active) ? active : '';

  const destination = $('bulk-guest-group');
  const previous = destination.value;
  destination.replaceChildren(new Option('Grupo de destino',''),new Option('Sin grupo','unassigned'),
    ...state.groups.map(group=>new Option(group.name,group.id)));
  destination.value = [...destination.options].some(option=>option.value===previous) ? previous : '';

  const list = $('guest-groups-list');
  list.replaceChildren();
  if (!state.groups.length) list.append(el('p','gift-setting-note','Todavía no hay grupos.'));
  for (const group of state.groups) {
    const row = el('li','guest-group-row');
    const guests = state.guests.filter(guest=>guest.group_id===group.id);
    const label = el('div','guest-group-label');
    label.append(el('strong','',group.name),el('small','',guests.length + (guests.length===1?' invitación':' invitaciones')));
    const actions = el('div','row-actions');
    actions.append(makeButton('Renombrar grupo '+group.name,'Renombrar',()=>{
      $('guest-group-edit-id').value=group.id;
      $('guest-group-name').value=group.name;
      txt('save-guest-group','Guardar nombre');
      show('cancel-group-edit',true);
      $('guest-group-name').focus();
    }),makeButton('Eliminar grupo '+group.name,'Eliminar',()=>deleteGuestGroup(group)));
    row.append(label,actions);
    list.append(row);
  }
}

async function deleteGuestGroup(group) {
  if (state.busy || !confirm('¿Eliminar el grupo «'+group.name+'»? Sus invitaciones pasarán a Sin grupo.')) return;
  state.busy=true;
  try {
    await api('/rest/v1/lia_guest_groups?id=eq.'+encodeURIComponent(group.id),{method:'DELETE'});
    resetGroupEditor();
    await loadGuests();
    txt('guest-groups-status','Grupo eliminado.');
  } catch (error) {
    txt('guest-groups-status',error.message);
  } finally {
    state.busy=false;
  }
}

$('manage-guest-groups').addEventListener('click',()=>{
  resetGroupEditor();
  txt('guest-groups-status','');
  renderGroupControls();
  groupDialog.showModal();
  $('guest-group-name').focus();
});
$('close-guest-groups').addEventListener('click',()=>groupDialog.close());
$('cancel-group-edit').addEventListener('click',()=>{resetGroupEditor();$('guest-group-name').focus()});
$('guest-group-filter').addEventListener('change',renderFilteredGuests);
$('guest-groups-form').addEventListener('submit',async event=>{
  event.preventDefault();
  if(state.busy)return;
  const name=$('guest-group-name').value.trim().replace(/\s+/g,' ');
  if(!name){txt('guest-groups-status','Escribe un nombre para el grupo.');return}
  const id=$('guest-group-edit-id').value;
  state.busy=true;
  const save=$('save-guest-group');
  save.disabled=true;
  try {
    await api('/rest/v1/lia_guest_groups'+(id?'?id=eq.'+encodeURIComponent(id):''),{method:id?'PATCH':'POST',body:{name}});
    resetGroupEditor();
    await loadGuests();
    txt('guest-groups-status',id?'Nombre actualizado.':'Grupo creado.');
  } catch(error) {
    txt('guest-groups-status',error.code==='23505'?'Ya existe un grupo con ese nombre.':error.message);
  } finally {
    state.busy=false;
    save.disabled=false;
  }
});

const selectedGuests = new Set();
let visibleGuestIds = [];
let bulkGuestBusy = false;

function updateBulkGuestControls() {
 const count = selectedGuests.size;
 const all = $('guest-select-all');
 all.checked = visibleGuestIds.length > 0 && visibleGuestIds.length === count;
 all.indeterminate = count > 0 && !all.checked;
 all.disabled = !visibleGuestIds.length || bulkGuestBusy;
 for (const box of $('guest-rows').querySelectorAll('[data-select-guest]')) {
  box.checked = selectedGuests.has(box.value);
  box.disabled = bulkGuestBusy;
 }
 show('guest-bulk-actions',count > 0);
 txt('guest-selected-count',count + (count===1?' invitación seleccionada':' invitaciones seleccionadas'));
 $('move-selected-guests').disabled = !count || !$('bulk-guest-group').value || bulkGuestBusy;
 for (const id of ['bulk-guest-group','clear-selected-guests','delete-selected-guests']) $(id).disabled=bulkGuestBusy;
}

function guestSelectionCell(guest) {
 const cell = el('td','guest-selection-cell');
 const box = el('input');
 box.type = 'checkbox';
 box.value = guest.id;
 box.dataset.selectGuest = '';
 box.setAttribute('aria-label','Seleccionar '+guest.name);
 box.addEventListener('change',()=>{
  if (box.checked) selectedGuests.add(guest.id);
  else selectedGuests.delete(guest.id);
  updateBulkGuestControls();
 });
 cell.append(box);
 return cell;
}

function resetGuestSelection() {
 selectedGuests.clear();
 $('bulk-guest-group').value = '';
}

async function runGuestSelection(action) {
 if (state.busy || bulkGuestBusy || !selectedGuests.size) return;
 const ids = [...selectedGuests];
 const destination = $('bulk-guest-group').value;
 const deleting = action === 'delete';
 if (deleting && !confirm('¿Eliminar '+ids.length+' '+(ids.length===1?'invitación seleccionada':'invitaciones seleccionadas')+'? Sus enlaces dejarán de funcionar.')) return;
 if (!deleting && !destination) return;

 state.busy = bulkGuestBusy = true;
 updateBulkGuestControls();
 try {
  const count = await rpc(deleting?'lia_delete_guests':'lia_move_guests',
    deleting?{p_ids:ids}:{p_ids:ids,p_group_id:destination==='unassigned'?null:destination}, await accessToken());
  resetGuestSelection();
  try {
   await loadGuests();
  } catch {
   notice('El cambio se guardó. Pulsa Actualizar lista para ver el resultado.',true);
   return;
  }
  if (count===0) notice('La selección ya no estaba disponible.',true);
  else notice(count+(count===1?' invitación ':' invitaciones ')+(deleting?(count===1?'eliminada.':'eliminadas.'):(count===1?'movida.':'movidas.')));
 } catch (error) {
  notice(error.message,true);
 } finally {
  state.busy = bulkGuestBusy = false;
  updateBulkGuestControls();
 }
}
$('guest-select-all').addEventListener('change',event=>{
 selectedGuests.clear();
 if (event.target.checked) for (const id of visibleGuestIds) selectedGuests.add(id);
 updateBulkGuestControls();
});
$('bulk-guest-group').addEventListener('change',updateBulkGuestControls);
$('clear-selected-guests').addEventListener('click',()=>{resetGuestSelection();updateBulkGuestControls()});
$('move-selected-guests').addEventListener('click',()=>runGuestSelection('move'));
$('delete-selected-guests').addEventListener('click',()=>runGuestSelection('delete'));

const responseStates = ['yes','pending','no'];
const emptyResponseCounts = () => ({invitations:0,passes:0,attendees:0});
const emptyGuestStats = () => Object.fromEntries(responseStates.map(key=>[key,emptyResponseCounts()]));
const statNumber = new Intl.NumberFormat('es-MX');
const totalResponseCounts = stats => responseStates.reduce((total,key)=>({
 invitations:total.invitations+stats[key].invitations,
 passes:total.passes+stats[key].passes,
 attendees:total.attendees+stats[key].attendees
}),emptyResponseCounts());

function invitationStats(guests,groups) {
 const rows = new Map(groups.map(group=>[group.id,{name:group.name,stats:emptyGuestStats()}]));
 const unassigned = {name:'Sin grupo',stats:emptyGuestStats()};
 for (const guest of guests) {
  const row = rows.get(guest.group_id) || unassigned;
  const status = guest.status==='yes'||guest.status==='no' ? guest.status : 'pending';
  const bucket = row.stats[status];
  bucket.invitations++;
  bucket.passes+=Number(guest.passes)||0;
  if (status==='yes') bucket.attendees+=Number(guest.attendees)||0;
 }
 const grouped = [...rows.values()];
 if (!grouped.length || totalResponseCounts(unassigned.stats).invitations) grouped.push(unassigned);
 const combined = emptyGuestStats();
 for (const row of grouped) {
  for (const key of responseStates) {
   combined[key].invitations+=row.stats[key].invitations;
   combined[key].passes+=row.stats[key].passes;
   combined[key].attendees+=row.stats[key].attendees;
  }
 }
 return {grouped,combined};
}

function responseCell(label,counts,key) {
 const cell=el('td','guest-stat-cell guest-stat-'+key);
 cell.setAttribute('role','cell');
 const status=el('span','guest-stat-mobile-label',label);
 status.setAttribute('aria-hidden','true');
 cell.append(status,el('strong','',statNumber.format(counts.invitations)+(counts.invitations===1?' invitación':' invitaciones')),
  el('small','',statNumber.format(counts.passes)+(counts.passes===1?' pase asignado':' pases asignados')));
 if (key==='yes') cell.append(el('small','guest-stat-attendees',statNumber.format(counts.attendees)+(counts.attendees===1?' asistente confirmado':' asistentes confirmados')));
 return cell;
}

function guestStatsRow(name,stats) {
 const row=el('tr');
 row.setAttribute('role','row');
 const group=el('th','guest-stat-group',name);
 group.scope='row';
 group.setAttribute('role','rowheader');
 row.append(group,responseCell('Aceptadas',stats.yes,'yes'),responseCell('Pendientes',stats.pending,'pending'),
  responseCell('No asistirán',stats.no,'no'),responseCell('Total',totalResponseCounts(stats),'total'));
 return row;
}

function renderGuestStatistics(guests,groups) {
 const {grouped,combined}=invitationStats(guests,groups);
 const totals=totalResponseCounts(combined);
 txt('m-guests',statNumber.format(totals.invitations));
 txt('m-passes',statNumber.format(totals.passes)+' pases asignados');
 txt('m-attending',statNumber.format(combined.yes.attendees));
 txt('m-yes',statNumber.format(combined.yes.invitations)+' invitaciones · '+statNumber.format(combined.yes.passes)+' pases asignados');
 txt('m-pending',statNumber.format(combined.pending.invitations));
 txt('m-pending-passes',statNumber.format(combined.pending.passes)+' pases asignados');
 txt('m-no',statNumber.format(combined.no.invitations));
 txt('m-no-passes',statNumber.format(combined.no.passes)+' pases asignados');
 $('guest-stats-rows').replaceChildren(...grouped.map(row=>guestStatsRow(row.name,row.stats)));
 $('guest-stats-total').replaceChildren(guestStatsRow('Total global',combined));
}

start();
