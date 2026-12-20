import {$,rpc,DEFAULT_EVENT,DESIGNS,dateLabel,timeLabel,httpsUrl,mediaUrl,validToken,el,flight,coverArt,sectionFriends} from './config.js?v=20261220-2';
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
function renderEvent(){text('baby',event.baby);text('footer-name',event.baby);document.title=event.baby+' · Baby Shower';text('hero-date',dateLabel(event.event_date)+' · '+timeLabel(event.event_time));text('event-message',event.message);text('event-date',dateLabel(event.event_date));text('event-time',timeLabel(event.event_time));text('venue',guest?(event.venue||'Ubicación por confirmar'):'Consulta tu invitación personalizada');text('address',guest?event.address:'');const maps=guest?(httpsUrl(event.map_url)||(event.address?'https://www.google.com/maps/search/?api=1&query='+encodeURIComponent(event.address):'')):'';show('maps',!!maps);if(maps)$('maps').href=maps;else $('maps').removeAttribute('href');applyDesign(preview||event.hero_design);
 updateMedia();
 tick();
}
function renderGuest(){show('greeting',!!guest);show('hero-date',!guest);show('invite-state',!guest);show('rsvp-form',!!guest);if(!guest)return;
 text('cover-guest-name', guest.name);
 text('cover-guest-passes', guest.passes + (guest.passes === 1 ? ' pase reservado' : ' pases reservados'));
 text('guest-name',guest.name);text('guest-passes',guest.passes+' '+(guest.passes===1?'persona reservada':'personas reservadas')+' para ti.');
 const select=$('attendees');select.replaceChildren();for(let i=1;i<=guest.passes;i++)select.add(new Option(i+' '+(i===1?'persona':'personas'),String(i)));select.value=String(guest.attendees||guest.passes);$('guest-message').value=guest.message||'';choice=guest.status==='pending'?null:guest.status;selectChoice(choice);
 show('saved',guest.status!=='pending');if(guest.status==='yes')text('saved','✓ Asistencia confirmada · '+guest.attendees+(guest.attendees===1?' persona':' personas'));else if(guest.status==='no')text('saved','Has indicado que no podrás asistir.');
}
function selectChoice(value){choice=value;document.querySelectorAll('[data-answer]').forEach(btn=>{const selected=btn.dataset.answer===value;btn.classList.toggle('selected',selected);btn.setAttribute('aria-pressed',String(selected))});show('attendees-field',value==='yes');$('respond').disabled=!value||loading}
function tick(){const h=String(event.event_time||'17:00').slice(0,5);const target=new Date(event.event_date+'T'+h+':00-06:00').getTime();if(!Number.isFinite(target))return;const d=Math.max(0,Math.floor((target-Date.now())/1000));['days','hours','minutes','seconds'].forEach((id,i)=>text(id,String([Math.floor(d/86400),Math.floor(d/3600)%24,Math.floor(d/60)%60,d%60][i]).padStart(2,'0')));text('count-caption',d===0?'¡Ha llegado el día de celebrar!':'Contamos los días para compartir nuestra alegría contigo.')}
async function init(){setupArt();renderEvent();try{const data=await rpc('lia_invitation',{p_token:token||null});event={...DEFAULT_EVENT,...data.event};guest=data.valid?data.guest:null;renderEvent();renderGuest();renderCalendarLink();if(!guest)text('invite-notice',data.generic?'Abre el enlace personalizado que recibiste para consultar tus pases y confirmar tu asistencia.':'Este enlace no es válido o ya no está disponible. Solicita un nuevo enlace a quien te invitó.')}catch{guest=null;renderGuest();text('invite-notice','No pudimos cargar la invitación. Comprueba tu conexión e inténtalo de nuevo.')} }
const reducedMotion = matchMedia('(prefers-reduced-motion: reduce)');

function observeSectionEntrances() {
  if (!('IntersectionObserver' in window)) return;

  const observer = new IntersectionObserver(entries => {
    for (const entry of entries) {
      if (entry.intersectionRatio >= 0.01) {
        entry.target.setAttribute('data-entry-playing', '');
      }
    }
  }, {threshold: 0.01, rootMargin: '-28px 0px -56px'});
  // El margen evita reiniciar una entrada por su propio desplazamiento.
  const reset = new IntersectionObserver(entries => {
    for (const entry of entries) {
      if (!entry.isIntersecting) entry.target.removeAttribute('data-entry-playing');
    }
  }, {rootMargin: '88px 0px'});
  const watch = element => {
    observer.observe(element);
    reset.observe(element);
  };

  const items = [
    '.hero-content > *', '#hero-top', '#hero-stage', '.hero-footer',
    '[data-friends]', '.section-flower', '.section-kicker',
    '.content-section > h2', '.count-unit', '.subtitle',
    '.details-grid > article', '#event-video', '.response-card',
    '.invite-footer > span', '.invite-footer > h2', '.invite-footer > p'
  ].join(', ');

  for (const section of document.querySelectorAll('[data-section-entry]')) {
    watch(section);
    for (const item of section.querySelectorAll(items)) {
      item.setAttribute('data-entry-item', '');
      watch(item);
    }
  }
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
  text('music-state', music.paused ? 'Toca para escuchar' : 'Música sonando');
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
  if (event.target.closest?.('#player, #event-video')) return;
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
    text: 'Baby Shower de ' + event.baby,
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
   guest=null;token='';show('rsvp-form',false);show('greeting',false);
   text('venue','');text('address','');show('maps',false);
   $('calendar').removeAttribute('href');show('calendar',false);location.reload();
 }
});
init().then(playMusic);
observeSectionEntrances();
setInterval(tick,1000);
