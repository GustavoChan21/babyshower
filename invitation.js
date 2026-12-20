import {$,rpc,DEFAULT_EVENT,DESIGNS,dateLabel,timeLabel,httpsUrl,mediaUrl,validToken,el,flight,coverArt,sectionFriends} from './config.js';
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
 const src=mediaUrl(event.music);text('music-title',event.music_title||'Toca para escuchar');if(src&&$('music').getAttribute('src')!==src){$('music').src=src;text('music-title',event.music_title||'Toca para escuchar')}else if(!src){$('music').pause();$('music').removeAttribute('src')}show('player',!!src);
 const video=mediaUrl(event.video);if(video){$('event-video').src=video;$('event-video').muted=!event.video_sound}else $('event-video').removeAttribute('src');show('video-section',!!video);tick();
}
function renderGuest(){show('greeting',!!guest);show('hero-date',!guest);show('invite-state',!guest);show('rsvp-form',!!guest);if(!guest)return;
 const g=$('greeting');g.replaceChildren(document.createTextNode('♡ Para '),el('strong','',guest.name),el('span','guest-passes',guest.passes+' '+(guest.passes===1?'pase reservado':'pases reservados')));
 text('guest-name',guest.name);text('guest-passes',guest.passes+' '+(guest.passes===1?'persona reservada':'personas reservadas')+' para ti.');
 const select=$('attendees');select.replaceChildren();for(let i=1;i<=guest.passes;i++)select.add(new Option(i+' '+(i===1?'persona':'personas'),String(i)));select.value=String(guest.attendees||guest.passes);$('guest-message').value=guest.message||'';choice=guest.status==='pending'?null:guest.status;selectChoice(choice);
 show('saved',guest.status!=='pending');if(guest.status==='yes')text('saved','✓ Asistencia confirmada · '+guest.attendees+(guest.attendees===1?' persona':' personas'));else if(guest.status==='no')text('saved','Has indicado que no podrás asistir.');
}
function selectChoice(value){choice=value;document.querySelectorAll('[data-answer]').forEach(btn=>{const selected=btn.dataset.answer===value;btn.classList.toggle('selected',selected);btn.setAttribute('aria-pressed',String(selected))});show('attendees-field',value==='yes');$('respond').disabled=!value||loading}
function tick(){const h=String(event.event_time||'17:00').slice(0,5);const target=new Date(event.event_date+'T'+h+':00-06:00').getTime();if(!Number.isFinite(target))return;const d=Math.max(0,Math.floor((target-Date.now())/1000));['days','hours','minutes','seconds'].forEach((id,i)=>text(id,String([Math.floor(d/86400),Math.floor(d/3600)%24,Math.floor(d/60)%60,d%60][i]).padStart(2,'0')));text('count-caption',d===0?'¡Ha llegado el día de celebrar!':'Contamos los días para compartir nuestra alegría contigo.')}
async function init(){setupArt();renderEvent();try{const data=await rpc('lia_invitation',{p_token:token||null});event={...DEFAULT_EVENT,...data.event};guest=data.valid?data.guest:null;renderEvent();renderGuest();if(!guest)text('invite-notice',data.generic?'Abre el enlace personalizado que recibiste para consultar tus pases y confirmar tu asistencia.':'Este enlace no es válido o ya no está disponible. Solicita un nuevo enlace a quien te invitó.')}catch{guest=null;renderGuest();text('invite-notice','No pudimos cargar la invitación. Comprueba tu conexión e inténtalo de nuevo.')} }
const reducedMotion = matchMedia('(prefers-reduced-motion: reduce)');

function observeSectionEntrances() {
  if (!('IntersectionObserver' in window) || !Element.prototype.animate) return;

  const observer = new IntersectionObserver(entries => {
    for (const {target, isIntersecting, intersectionRatio} of entries) {
      if (!isIntersecting || intersectionRatio < 0.01) continue;
      observer.unobserve(target);
      if (reducedMotion.matches || target.contains(document.activeElement)) continue;

      const offset = target.dataset.sectionEntry === 'down' ? -18 : 24;
      target.animate(
        [{opacity: 0, transform: 'translateY(' + offset + 'px)'},
         {opacity: 1, transform: 'translateY(0)'}],
        {duration: 620, easing: 'cubic-bezier(0.22, 1, 0.36, 1)'}
      );
    }
  }, {threshold: 0.01});

  document.querySelectorAll('[data-section-entry]').forEach(section => observer.observe(section));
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
$('music-toggle').addEventListener('click',async()=>{const a=$('music');try{if(a.paused){$('event-video').pause();await a.play()}else a.pause()}catch{text('music-state','No se pudo reproducir. Toca de nuevo.')}});
$('music').addEventListener('play',()=>{text('music-state','Música sonando');text('music-toggle','Ⅱ');$('music-toggle').setAttribute('aria-label','Pausar música')});
$('music').addEventListener('pause',()=>{text('music-state','Música de la invitación');text('music-toggle','♫');$('music-toggle').setAttribute('aria-label','Reproducir música')});
$('event-video').addEventListener('play',()=>$('music').pause());
$('calendar').addEventListener('click',()=>{const t=event.event_time.slice(0,5);const start=new Date(event.event_date+'T'+t+':00-06:00');if(!Number.isFinite(start.getTime()))return;const fmt=d=>d.toISOString().replace(/[-:]/g,'').replace(/\.\d{3}Z/,'Z');const esc=s=>String(s||'').replaceAll('\\','\\\\').replace(/\r?\n/g,'\\n').replace(/,/g,'\\,').replace(/;/g,'\\;');const lines=['BEGIN:VCALENDAR','VERSION:2.0','PRODID:-//Lia//Baby Shower//ES','BEGIN:VEVENT','UID:lia-baby-shower@invitation','DTSTAMP:'+fmt(new Date()),'DTSTART:'+fmt(start),'DTEND:'+fmt(new Date(start.getTime()+10800000)),'SUMMARY:Baby Shower de '+esc(event.baby),'LOCATION:'+esc(guest?(event.address||event.venue):''),'END:VEVENT','END:VCALENDAR'];const a=el('a');const url=URL.createObjectURL(new Blob([lines.join('\r\n')],{type:'text/calendar'}));a.href=url;a.download='baby-shower-lia.ics';a.click();setTimeout(()=>URL.revokeObjectURL(url),1000)});
// Revalidar el código aunque se cambie solo el fragmento en la misma pestaña.
window.addEventListener('hashchange',()=>{
 if(location.hash.slice(1)!==initialHash){
   guest=null;token='';show('rsvp-form',false);show('greeting',false);
   text('venue','');text('address','');show('maps',false);location.reload();
 }
});
init();
observeSectionEntrances();
setInterval(tick,1000);
