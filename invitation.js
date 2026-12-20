import {$,rpc,DEFAULT_EVENT,DEFAULT_GIFT_MESSAGE,invitationSectionOrder,DESIGNS,dateLabel,timeLabel,httpsUrl,mediaUrl,validToken,el,flight,coverArt,sectionFriends} from './config.js?v=20261220-10';
let event={...DEFAULT_EVENT},guest=null,token='',choice=null,loading=false;
const query=new URLSearchParams(location.search);
const initialHash=location.hash.slice(1);
const fromHash=new URLSearchParams(initialHash).get('i');
token=fromHash||query.get('i')||(validToken(initialHash)?initialHash:'');
const preview=DESIGNS.some(d=>d.id===query.get('diseno'))?query.get('diseno'):null;
function show(id,yes){$(id).hidden=!yes}
const text=(id,value)=>$(id).textContent=value??'';
function applyDesign(design){design=DESIGNS.some(d=>d.id===design)?design:'esquinas';$('cover').className='hero hero-design-'+design;const art=coverArt(design);$('hero-top').innerHTML=art.top;$('hero-stage').innerHTML=art.stage}
function setupArt(){document.querySelectorAll('[data-friends]').forEach(n=>{const [l,r]=n.dataset.friends.split(',');n.innerHTML=sectionFriends(l,r)});$('canopy').innerHTML=flight('canopy-flight');$('footer-flight').innerHTML=flight('footer-flight');const petals=document.querySelector('.petals');for(let i=0;i<10;i++){const n=el('span');n.style.left=(i*19%100)+'%';n.style.animationDelay=(i*1.7)+'s';n.style.animationDuration=(14+i%4*3)+'s';petals.append(n)}}
function displayBabyName() {
  const name = event.baby.trim();
  return /^lia sheccid$/i.test(name) ? 'Lía Sheccid' : name;
}

function renderEvent(){const name=displayBabyName();text('baby',name);$('baby').classList.toggle('editorial-name',name==='Lía Sheccid');text('footer-name',name);$('footer-name').classList.toggle('editorial-name',name==='Lía Sheccid');document.title=name+' · Baby Shower';text('hero-date',dateLabel(event.event_date)+' · '+timeLabel(event.event_time));text('event-message',event.message);text('event-date',dateLabel(event.event_date));text('event-time',timeLabel(event.event_time));text('venue',guest?(event.venue||'Ubicación por confirmar'):'Consulta tu invitación personalizada');text('address',guest?event.address:'');const maps=guest?(httpsUrl(event.map_url)||(event.address?'https://www.google.com/maps/search/?api=1&query='+encodeURIComponent(event.address):'')):'';show('maps',!!maps);if(maps)$('maps').href=maps;else $('maps').removeAttribute('href');applyDesign(preview||event.hero_design);
 updateMedia();
 tick();
}
function clearGift() {
  show('gift-section', false);
  for (const id of ['gift-message','gift-number','gift-recipient','gift-bank','gift-copy-status']) text(id, '');
  show('gift-copy-status', false);
}

function renderGift() {
  clearGift();
  if (!guest || event.gift_enabled !== true || !/^[0-9]{16}$/.test(event.gift_card || '')) return;

  text('gift-message', event.gift_message || DEFAULT_GIFT_MESSAGE);
  text('gift-number', event.gift_card.match(/.{4}/g).join(' '));
  text('gift-recipient', event.gift_recipient);
  text('gift-bank', event.gift_bank);
  show('gift-recipient-row', Boolean(event.gift_recipient));
  show('gift-bank-row', Boolean(event.gift_bank));
  show('gift-details', Boolean(event.gift_recipient || event.gift_bank));
  show('gift-section', true);
}

$('copy-gift-card').addEventListener('click', async () => {
  if (!guest || $('gift-section').hidden) return;
  const card = event.gift_card;
  let feedback;
  try {
    await navigator.clipboard.writeText(card);
    feedback = 'Número copiado.';
  } catch {
    const selection = window.getSelection();
    if (selection) {
      const range = document.createRange();
      range.selectNodeContents($('gift-number'));
      selection.removeAllRanges();
      selection.addRange(range);
    }
    feedback = 'Puedes copiar el número directamente de la tarjeta.';
  }
  if (!guest || $('gift-section').hidden || card !== event.gift_card) return;
  text('gift-copy-status', feedback);
  show('gift-copy-status', true);
});

function renderGuest(){text('envelope-guest',guest?'Para '+guest.name:'');show('envelope-guest',!!guest);renderGift();show('greeting',!!guest);show('hero-date',!guest);show('invite-state',!guest);show('rsvp-form',!!guest);if(!guest)return;
 text('cover-guest-name', guest.name);
 text('cover-guest-passes', guest.passes + (guest.passes === 1 ? ' pase reservado' : ' pases reservados'));
 text('guest-name',guest.name);text('guest-passes',guest.passes+' '+(guest.passes===1?'persona reservada':'personas reservadas')+' para ti.');
 const select=$('attendees');select.replaceChildren();for(let i=1;i<=guest.passes;i++)select.add(new Option(i+' '+(i===1?'persona':'personas'),String(i)));select.value=String(guest.attendees||guest.passes);$('guest-message').value=guest.message||'';choice=guest.status==='pending'?null:guest.status;selectChoice(choice);
 show('saved',guest.status!=='pending');if(guest.status==='yes')text('saved','✓ Asistencia confirmada · '+guest.attendees+(guest.attendees===1?' persona':' personas'));else if(guest.status==='no')text('saved','Has indicado que no podrás asistir.');
}
function selectChoice(value){choice=value;document.querySelectorAll('[data-answer]').forEach(btn=>{const selected=btn.dataset.answer===value;btn.classList.toggle('selected',selected);btn.setAttribute('aria-pressed',String(selected))});show('attendees-field',value==='yes');$('respond').disabled=!value||loading}
function tick(){const h=String(event.event_time||'17:00').slice(0,5);const target=new Date(event.event_date+'T'+h+':00-06:00').getTime();if(!Number.isFinite(target))return;const d=Math.max(0,Math.floor((target-Date.now())/1000));['days','hours','minutes','seconds'].forEach((id,i)=>text(id,String([Math.floor(d/86400),Math.floor(d/3600)%24,Math.floor(d/60)%60,d%60][i]).padStart(2,'0')));text('count-caption',d===0?'¡Ha llegado el día de celebrar!':'Contamos los días para compartir nuestra alegría contigo.')}
function applyInvitationOrder(order) {
  const main = $('invitation-content');
  const sections = [...main.children].filter(element => element.hasAttribute('data-section-entry'));
  const ordered = invitationSectionOrder(order);
  const lookup = new Map(sections.map(section => [section.id, section]));
  if (ordered.every((id, index) => sections[index]?.id === id)) return;

  // Reordena los nodos reales para mantener el orden de lectura y navegación por teclado.
  for (const id of ordered) {
    const section = lookup.get(id);
    if (section) main.append(section);
  }
}

async function init(){setupArt();renderEvent();try{const data=await rpc('lia_invitation',{p_token:token||null});event={...DEFAULT_EVENT,...data.event};guest=data.valid?data.guest:null;applyInvitationOrder(event.section_order);renderEvent();renderGuest();renderCalendarLink();if(!guest)text('invite-notice',data.generic?'Abre el enlace personalizado que recibiste para consultar tus pases y confirmar tu asistencia.':'Este enlace no es válido o ya no está disponible. Solicita un nuevo enlace a quien te invitó.')}catch{guest=null;renderGuest();text('invite-notice','No pudimos cargar la invitación. Comprueba tu conexión e inténtalo de nuevo.')} }
const reducedMotion = matchMedia('(prefers-reduced-motion: reduce)');

function setupScrollTransitions() {
  if (!('IntersectionObserver' in window)) return;

  const sections = [...document.querySelectorAll('[data-section-entry]')];
  const items = [
    '#canopy', '#hero-top', '#hero-stage', '.hero-footer',
    '.hero-content > *', '#greeting > *', '[data-friends]',
    '.section-flower', '.section-kicker', '.content-section > h2', '.subtitle',
    '.count-unit', '.count-unit > *', '.details-grid > article',
    '.details-grid > article > *', '#event-video', '.response-card',
    '.gift-message', '.gift-card', '.gift-card > *', '.gift-details > div',
    '.response-card > *', '.rsvp-name > *', '.choice-grid > *',
    '#footer-flight', '.invite-footer > span', '.invite-footer > h2', '.invite-footer > p'
  ].join(', ');

  let scrollY = window.scrollY;
  let direction = 'down';
  let activeSection;
  let pendingFrame = 0;

  // Los límites del apartado se miden en el flujo, sin su desplazamiento animado.
  function layoutTop(element) {
    let top = 0;
    for (let current = element; current; current = current.offsetParent) top += current.offsetTop;
    return top;
  }

  function updateActiveSection() {
    pendingFrame = 0;
    const visible = [...$('invitation-content').querySelectorAll('[data-section-entry]:not([hidden])')];
    const bottom = window.scrollY + window.innerHeight;
    const guide = window.scrollY + window.innerHeight * .54;
    const last = visible[visible.length - 1];
    const adjacent = last && bottom >= layoutTop(last) + last.offsetHeight - 2
      ? last
      : [...visible].reverse().find(section => layoutTop(section) <= guide) || visible[0];
    if (!adjacent || adjacent === activeSection) return;

    if (activeSection) activeSection.dataset.sectionMotion = 'leave-' + direction;
    adjacent.dataset.sectionMotion = 'enter-' + direction;
    activeSection = adjacent;
  }

  function onScroll() {
    const position = Math.max(0, window.scrollY);
    if (position !== scrollY) direction = position > scrollY ? 'down' : 'up';
    scrollY = position;
    if (!pendingFrame) pendingFrame = requestAnimationFrame(updateActiveSection);
  }

  const enter = new IntersectionObserver(entries => {
    for (const {target, intersectionRatio} of entries) {
      if (intersectionRatio < .08 || target.hasAttribute('data-entry-playing')) continue;
      target.dataset.entryPlaying = direction;
    }
    // Considera cambios de tamaño al cargar el video o los datos de la invitación.
    if (!pendingFrame) pendingFrame = requestAnimationFrame(updateActiveSection);
  }, {threshold: .08, rootMargin: '-26px 0px -46px'});

  // El margen evita reiniciar una entrada por su propio desplazamiento.
  const reset = new IntersectionObserver(entries => {
    for (const {target, isIntersecting} of entries) {
      if (!isIntersecting) target.removeAttribute('data-entry-playing');
    }
  }, {rootMargin: '96px 0px'});

  for (const section of sections) {
    for (const item of section.querySelectorAll(items)) {
      item.setAttribute('data-entry-item', '');
      enter.observe(item);
      reset.observe(item);
    }
  }

  window.addEventListener('scroll', onScroll, {passive:true});
  window.addEventListener('resize', onScroll);
  updateActiveSection();
}

document.querySelectorAll('[data-scroll]').forEach(link => {
  link.addEventListener('click', event => {
    event.preventDefault(); // Conserva el código de invitación en el fragmento.
    $(link.dataset.scroll).scrollIntoView({
      behavior: reducedMotion.matches ? 'instant' : 'smooth',
      block: 'start'
    });
  });
});
document.querySelectorAll('[data-answer]').forEach(b=>b.addEventListener('click',()=>selectChoice(b.dataset.answer)));
$('rsvp-form').addEventListener('submit',async e=>{e.preventDefault();if(!guest||!validToken(token)||!choice||loading)return;loading=true;$('respond').disabled=true;text('respond','Guardando…');show('feedback',false);try{const data=await rpc('lia_respond',{p_token:token,p_status:choice,p_attendees:choice==='yes'?Number($('attendees').value):0,p_message:$('guest-message').value.trim()});if(!data.ok)throw Error(data.error);guest=data.guest;renderGuest();text('feedback',choice==='yes'?'¡Gracias! Tu asistencia quedó confirmada.':'Gracias por avisarnos. Te tendremos presente con cariño.');show('feedback',true)}catch(e){text('feedback',e.message||'No pudimos guardar tu respuesta.');show('feedback',true)}finally{loading=false;text('respond','Enviar mi respuesta ♡');$('respond').disabled=!choice}});
const music = $('music');
const video = $('event-video');
const musicButton = $('music-toggle');
let musicPausedByGuest = false;
let playbackAttempt;

function updateMusicButton() {
  text('music-state', music.paused ? 'Reproducir música' : 'Pausar música');
  musicButton.classList.toggle('is-playing', !music.paused);
  text('music-toggle', music.paused ? '♫' : 'Ⅱ');
  musicButton.setAttribute('aria-label', music.paused ? 'Reproducir música' : 'Pausar música');
}

function playMusic() {
  if (musicPausedByGuest || !music.getAttribute('src') || !music.paused ||
      (!video.paused && !video.ended && !video.muted)) return;

  const source = music.src;
  if (playbackAttempt === source) return;
  playbackAttempt = source;
  music.play().catch(updateMusicButton).finally(() => {
    if (playbackAttempt === source) playbackAttempt = undefined;
  });
}

function updateMedia() {
  const musicUrl = mediaUrl(event.music);
  text('music-title', event.music_title || 'Música de la invitación');
  if (musicUrl && music.getAttribute('src') !== musicUrl) music.src = musicUrl;
  if (!musicUrl && music.hasAttribute('src')) {
    music.removeAttribute('src');
    music.load();
  }
  show('player', Boolean(musicUrl));

  const videoUrl = mediaUrl(event.video);
  video.muted = !event.video_sound;
  if (videoUrl && video.getAttribute('src') !== videoUrl) video.src = videoUrl;
  if (!videoUrl && video.hasAttribute('src')) {
    video.removeAttribute('src');
    video.load();
  }
  show('video-section', Boolean(videoUrl));
}

musicButton.addEventListener('click', () => {
  if (!music.paused) {
    musicPausedByGuest = true;
    music.pause();
    return;
  }
  musicPausedByGuest = false;
  if (!video.paused && !video.muted) video.pause();
  playMusic();
});

function startMusicOnInteraction(event) {
  if ($('invitation-content').hidden || event.target.closest?.('#player, #event-video')) return;
  playMusic();
}

document.addEventListener('click', startMusicOnInteraction, true);
document.addEventListener('keydown', startMusicOnInteraction, true);
music.addEventListener('playing', updateMusicButton);
music.addEventListener('pause', updateMusicButton);
function syncVideoAudio() {
  if (!video.paused && !video.ended && !video.muted) music.pause();
  else playMusic();
}
for (const type of ['play', 'pause', 'ended', 'volumechange']) {
  video.addEventListener(type, syncVideoAudio);
}

function renderCalendarLink() {
  const time = String(event.event_time || '').slice(0, 5);
  if (!/^\d{4}-\d{2}-\d{2}$/.test(event.event_date) || !/^([01]\d|2[0-3]):[0-5]\d$/.test(time)) return;
  const start = new Date(event.event_date + 'T' + time + ':00-06:00');
  if (!Number.isFinite(start.getTime())) return;

  // Conserva las tres horas previstas en la versión anterior de la invitación.
  const end = new Date(start.getTime() + 3 * 60 * 60 * 1000);
  const timezone = 'America/Merida';
  const calendarTime = date => date.toISOString().slice(0, 19).replace(/[-:]/g, '') + 'Z';
  const params = new URLSearchParams({
    action: 'TEMPLATE',
    text: 'Baby Shower de ' + displayBabyName(),
    dates: calendarTime(start) + '/' + calendarTime(end),
    stz: timezone,
    etz: timezone
  });

  const directions = guest ? $('maps').getAttribute('href') : '';
  const location = guest ? [event.venue, event.address].filter(Boolean).join(' · ') : '';
  if (location) params.set('location', location);
  const details = [event.message, directions ? 'Cómo llegar: ' + directions : '']
    .filter(Boolean).join('\n\n');
  if (details) params.set('details', details);

  $('calendar').href = 'https://calendar.google.com/calendar/r/eventedit?' + params;
  show('calendar', true);
}

// Revalidar el código aunque se cambie solo el fragmento en la misma pestaña.
window.addEventListener('hashchange',()=>{
 if(location.hash.slice(1)!==initialHash){
   guest=null;token='';clearGift();show('rsvp-form',false);show('greeting',false);
   text('venue','');text('address','');show('maps',false);
   $('calendar').removeAttribute('href');show('calendar',false);location.reload();
 }
});
function afterAnimation(element, name, limit, callback) {
  function finish(event) {
    if (event && (event.target !== element || event.animationName !== name)) return;
    clearTimeout(fallback);
    element.removeEventListener('animationend', finish);
    callback();
  }
  const fallback = setTimeout(finish, limit);
  element.addEventListener('animationend', finish);
}

function openEnvelope() {
  const openButton = $('open-envelope');
  const home = $('envelope-home');
  const invitation = $('invitation-content');
  if (openButton.getAttribute('aria-expanded') === 'true') return;

  // Reintenta dentro del toque si el navegador bloqueó la reproducción inicial.
  playMusic();
  openButton.setAttribute('aria-expanded', 'true');

  function finishOpening() {
    home.hidden = true;
    invitation.hidden = false;
    invitation.inert = false;
    invitation.classList.remove('is-revealing');
    window.scrollTo({top:0, behavior:'instant'});
    $('invitation-heading').focus({preventScroll:true});
    setupScrollTransitions();
  }

  if (reducedMotion.matches) {
    finishOpening();
    return;
  }

  function startReveal() {
    home.classList.add('is-handoff');
    invitation.inert = true;
    invitation.classList.add('is-revealing');
    invitation.hidden = false;
    afterAnimation(home, 'envelope-dissolve', 790, finishOpening);
  }

  home.classList.add('is-opening');
  afterAnimation(home.querySelector('.envelope-letter'), 'envelope-letter-rise', 1550, startReveal);
}

$('open-envelope').addEventListener('click', openEnvelope);
init().then(playMusic);
setInterval(tick,1000);
