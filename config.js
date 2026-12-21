// Sólo configuración pública. No poner service_role ni contraseñas aquí.
export const SUPABASE_URL='https://nidwabohuzimqggskkjz.supabase.co';
export const SUPABASE_KEY='sb_publishable_Fgy8Ud1eHUjGue3ib9WJwQ_K01443g2';
export const MEDIA_BUCKET='lia-media';
export const DESIGNS=[
 {id:'esquinas',title:'En las cuatro esquinas',description:'Cada personaje flota con su globo rosa.'},
 {id:'sentados',title:'Todos sentaditos',description:'Los cuatro amigos juntos, con un suave balanceo.'},
 {id:'abrazo',title:'Un gran abrazo',description:'Todos abrazados, rodeados de globos rosas.'},
 {id:'globos',title:'Desfile de globos',description:'Los cuatro flotan juntos sobre el jardín.'}
];
export const DEFAULT_EVENT={id:1,baby:'Lia Sheccid',event_date:'2027-01-04',event_time:'17:00',venue:'',address:'',map_url:'',music:'music:1',music_title:'Melodía del bosque',video:'',video_sound:false,message:'Una dulce aventura está por comenzar. Acompáñanos a celebrar la llegada de nuestra pequeña, entre flores, miel y mucho amor.',hero_design:'esquinas'};
export const $=(id)=>document.getElementById(id);
export async function request(path,{method='GET',body,token,raw=false,headers:extra={}}={}){
 const headers={apikey:SUPABASE_KEY,...(token?{Authorization:'Bearer '+token}:{}),...extra};
 if(body!==undefined&&!raw){headers['Content-Type']='application/json';body=JSON.stringify(body)}
 const response=await fetch(SUPABASE_URL+path,{method,headers,body,cache:'no-store',referrerPolicy:'no-referrer'});
 const text=await response.text();let data=null;try{data=text?JSON.parse(text):null}catch{data=null}
 if(!response.ok){const error=new Error(data?.message||data?.msg||data?.error_description||data?.error||'No se pudo completar la solicitud.');error.status=response.status;error.code=data?.code;throw error}
 return data;
}
export const rpc=(name,body,token)=>request('/rest/v1/rpc/'+name,{method:'POST',body,token});
export function dateLabel(value){const day=new Date(value+'T12:00:00Z');return Number.isNaN(day.getTime())?'Fecha por confirmar':new Intl.DateTimeFormat('es-MX',{weekday:'long',day:'numeric',month:'long',year:'numeric',timeZone:'UTC'}).format(day)}
export function timeLabel(value){const [h,m]=String(value||'17:00').split(':').map(Number);return (h%12||12)+':'+String(m).padStart(2,'0')+(h>=12?' p. m.':' a. m.')}
export function httpsUrl(value){try{const url=new URL(value);return url.protocol==='https:'&&!url.username&&!url.password?url.href:''}catch{return ''}}
export const MUSIC_TRACKS = Object.freeze({
  'music:1': { file: './musica-1.mp3?v=20261220-2', title: 'Melodía del bosque' },
  'music:2': { file: './musica-2.mp3?v=20261220-2', title: 'Dulce bienvenida' },
  'music:3': { file: './musica-3.m4a', title: "I'm sorry mom" }
});
export function isMusicTrack(value) {
  return Object.prototype.hasOwnProperty.call(MUSIC_TRACKS, value);
}
export function mediaUrl(value) {
  let key = value;
  const legacy = /^(?:\/media\/)?musica-([12])\.mp3$/.exec(value);
  if (legacy) key = 'music:' + legacy[1];
  if (isMusicTrack(key)) return new URL(MUSIC_TRACKS[key].file, import.meta.url).href;
  return httpsUrl(value);
}
export function randomToken(){return [...crypto.getRandomValues(new Uint8Array(24))].map(n=>n.toString(16).padStart(2,'0')).join('')}
export const validToken=value=>typeof value==='string'&&/^[a-f0-9]{48}$/.test(value);
export function inviteURL(token,base){if(!validToken(token))throw Error('Código no válido.');const url=new URL(base);url.search='';url.hash='i='+token;return url.href}
export function el(tag,cls,text){const node=document.createElement(tag);if(cls)node.className=cls;if(text!==undefined)node.textContent=text;return node}
export function sprite(creature){return '<span class="garden-sprite sprite-'+creature+'" aria-hidden="true"></span>'}
export function flight(cls=''){return '<div class="garden-flight '+cls+'" aria-hidden="true">'+[['orbit-bee','bee'],['orbit-butterfly','butterfly'],['orbit-little-bee','bee'],['orbit-little-butterfly','butterfly']].map(([o,c])=>'<span class="insect-orbit '+o+'"><span class="garden-sprite sprite-'+c+' insect-body"></span></span>').join('')+'</div>'}
const creatures=['bear','tiger','piglet','donkey'];
export function coverArt(design){
 const ground='<div class="meadow-ground"></div>';
 const corner=(where,c)=>'<div class="corner-friend '+where+'">'+sprite(c)+'</div>';
 const top=design==='esquinas'?'<div class="corner-top" aria-hidden="true">'+corner('top-left','bear')+corner('top-right','piglet')+'</div>':'';
 let stage;
 if(design==='esquinas')stage='<div class="corner-meadow" aria-hidden="true">'+ground+corner('bottom-left','tiger')+corner('bottom-right','donkey')+flight('meadow-flight')+'</div>';
 else if(design==='sentados')stage='<div class="group-meadow seated-meadow" aria-hidden="true">'+ground+'<div class="seated-parade">'+creatures.map((c,i)=>'<div class="seated-friend seat-'+i+'"><span class="sitting-sprite sitting-'+c+'"></span></div>').join('')+'</div>'+flight('meadow-flight')+'</div>';
 else if(design==='abrazo')stage='<div class="group-meadow hug-meadow" aria-hidden="true">'+ground+'<div class="hug-friends"></div>'+flight('meadow-flight')+'</div>';
 else stage='<div class="balloon-meadow" aria-hidden="true">'+ground+'<div class="balloon-parade">'+creatures.map((c,i)=>'<div class="balloon-friend friend-'+i+'">'+sprite(c)+'</div>').join('')+'</div>'+flight('meadow-flight')+'</div>';
 return {top,stage};
}
export function sectionFriends(left,right){return '<div class="section-friends" aria-hidden="true"><div class="section-friend section-friend-left">'+sprite(left)+'</div>'+flight()+'<div class="section-friend section-friend-right">'+sprite(right)+'</div></div>'}

export const DEFAULT_GIFT_MESSAGE = 'Si por motivos personales no puedes acompañarnos y deseas tener un detalle con Lía, te compartimos los datos para una transferencia. Es completamente opcional. Te agradecemos muchísimo cualquier aporte. Nos ayudará mucho a preparar lo que nuestra bebé necesita para su llegada.';


export const INVITATION_SECTIONS = Object.freeze({
  cover: 'Portada',
  countdown: 'Cuenta regresiva',
  detalles: 'Detalles y ubicación',
  'video-section': 'Video',
  'gift-section': 'Un detalle para Lía',
  rsvp: 'Confirmación de asistencia',
  closing: 'Cierre'
});

export function invitationSectionOrder(value) {
  const defaults = Object.keys(INVITATION_SECTIONS);
  if (!Array.isArray(value)) return defaults;
  const known = value.filter(id => typeof id === 'string' && defaults.includes(id));
  return [...new Set([...known, ...defaults])];
}
