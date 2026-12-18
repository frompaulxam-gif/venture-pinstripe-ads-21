(()=>{
'use strict';
const $=s=>document.querySelector(s), $$=s=>[...document.querySelectorAll(s)],ids=['A','B','C','D'],labels=['Open or buttoned?','White thread','The sitting','Slide 4'],words={K:'Keep',F:'Flag',X:'Kill','-':'—'};
const params=new URLSearchParams(location.hash.slice(1)),token=params.get('k')||'',online=/^[\w-]{43}$/.test(token);
const key='paulqc:venture-21:music-v2:'+ (online?token.slice(0,12):'local'),db=key+':submissions';
const empty=()=>({answers:{},notes:{},overall:'',name:''});
const encode64=b=>btoa(Array.from(new Uint8Array(b),n=>String.fromCharCode(n)).join('')),decode64=s=>Uint8Array.from(atob(s),c=>c.charCodeAt(0));
const utf=v=>new TextEncoder().encode(v);
const sleep=n=>new Promise(r=>setTimeout(r,n));
async function connection(){
 const hash=new Uint8Array(await crypto.subtle.digest('SHA-256',utf('venture-21:'+token)));
 const path='https://textdb.dev/api/data/qc-'+Array.from(hash.slice(0,16),n=>n.toString(16).padStart(2,'0')).join('');
 const secret=await crypto.subtle.importKey('raw',await crypto.subtle.digest('SHA-256',utf('answer:'+token)),'AES-GCM',false,['encrypt','decrypt']);
 return {path,secret}
}
let c=online?connection():null;
async function wrap(v){
 const iv=crypto.getRandomValues(new Uint8Array(12));
 const bytes=await crypto.subtle.encrypt({name:'AES-GCM',iv},(await c).secret,utf(JSON.stringify(v)));
 return {iv:encode64(iv),data:encode64(bytes)}
}
async function unwrap(obj){
 const plain=await crypto.subtle.decrypt({name:'AES-GCM',iv:decode64(obj.iv)},(await c).secret,decode64(obj.data));
 return JSON.parse(new TextDecoder().decode(plain))
}
const esc=s=>String(s??'').replace(/[&<>"']/g,c=>({'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;',"'":'&#39;'}[c]));
const suffix=online?'#k='+token:'';
$$('a.results').forEach(a=>a.href='results.html'+suffix);
$$('a.back,.results-page .brand').forEach(a=>a.href='index.html'+suffix);
const item='A-music-2', blank={vote:'-',note:'',take:0,rev:''};
const effective=row=>row.note?.trim()&&row.vote!=='X'?'F':row.vote||'-';
const revision=row=>row?.rev||row?.ts||'';
const cleanVote=row=>row && Object.hasOwn(words,row.vote)&&typeof row.note==='string';
async function fetchAll(){
 if(!online){
  const music=JSON.parse(localStorage.getItem(db)||'[]');
  return {first:[],music,raw:{},current:{...blank,...music.at(-1),take:Number(localStorage.getItem(key+':take')||0)}}
 }
 const res=await fetch((await c).path+'?t='+crypto.randomUUID(),{cache:'no-store',signal:AbortSignal.timeout(12000)});
 if(!res.ok)throw Error('read');
 const raw=await res.json();
 if(!Array.isArray(raw.submissions)||!raw.submissions.length||!Array.isArray(raw.music21||[]))throw Error('format');
 const first=await Promise.all(raw.submissions.map(unwrap));
 if(!first.every(v=>v.ids.join('')==='ABCD'))throw Error('first');
 const music=await Promise.all((raw.music21||[]).map(unwrap));
 if(!music.every(x=>x.id===item&&cleanVote(x)))throw Error('music');
 const take=raw.listen21?(await unwrap(raw.listen21)).take:0;
 if(![0,1].includes(take))throw Error('take');
 const last=music.at(-1);
 return {raw,first,music,current:{vote:last?.vote||'-',note:last?.note||'',rev:revision(last),take}}
}

async function readAll(){
 const data=await fetchAll();remember(data,true);return data
}
// Both views use the same, explicitly formatted rounds. No page URL or raw payload is exported.
const output=$('#out'), feedback=$('#feedback'), copyBtn=$('#copy'), box=$('#fallback'), notice=$('#copied');
let knownFirst=[],knownRound=null,knownTake,readDone=false,onlineSnapshot=false;
let currentDraft=()=>{try{return JSON.parse(localStorage.getItem(key)||'null')}catch{return null}};
function safeText(s){
 let v=String(s??'');
 if(online)v=v.split(token).join('[private]').split(token.slice(0,12)).join('[private]');
 return v.replace(/(?:https?:\/\/|applenotes:|www\.)[^\s<]+/gi,'[link removed]')
 .replace(/(?:[?#&]|\b)(?:k|key|access_token|token|password|secret|signature|auth|api[_-]?key)\s*[=:]\s*[^\s&]+/gi,'[private]')
 .replace(/(?:bearer\s+)?[\w-]{30,}(?:\.[\w-]+)*/gi,'[private]');
}
function remember(data,fresh){
 knownFirst=data.first;knownRound=data.music.at(-1)||null;
 knownTake=data.raw.listen21?data.current.take:undefined;
 readDone=true;onlineSnapshot=fresh;
 if(online&&fresh)try{localStorage.setItem(key+':encrypted-history',JSON.stringify(data.raw))}catch{}
 enableCopy()
}
async function offlineRead(){
 if(!online)return;
 try{
  const raw=JSON.parse(localStorage.getItem(key+':encrypted-history')||'null');
  if(!raw)return;
  const first=await Promise.all(raw.submissions.map(unwrap));
  const music=await Promise.all((raw.music21||[]).map(unwrap));
  const take=raw.listen21?(await unwrap(raw.listen21)).take:0;
  if(!onlineSnapshot)remember({raw,first,music,current:{take}},false)
 }catch{}
}
function enableCopy(){copyBtn.disabled=!(readDone||currentDraft()?.dirty?.length)}
function draft(){
 const x=currentDraft();
 if(!cleanVote(x))return null;
 const changed=x.v===3?x.dirty?.length:!x.ts;
 return changed?x:null
}
function verdict(v){
 const f=effective(v),clicked=v.vote;
 return (f==='-'?'No selection':words[f])+(clicked&&clicked!=='-'&&f!==clicked?' ('+words[clicked]+' selected)':f==='F'&&clicked==='-'?' (note only)':'');
}
function details(x,id){
 const s=id?(x.scores?.[id]??x.ratings?.[id]):(x.score??x.rating);
 return typeof s==='number'||typeof s==='string'?' · Score '+s:''
}
function describe(x,title){
 const note=x.note?.trim()||'';
 const rows=[title,'A-music-2 · Open or buttoned? · Garage soundtrack — '+verdict(x)+details(x)+(note?' · '+note:'')];
 if(x.overall?.trim())rows.push('Overall — '+x.overall.trim());
 return rows
}
function rounds(){
 const result=[],x=draft();
 if(x)result.push(describe(x,'Round 2 · Unsynced draft'));
 if(knownRound)result.push(describe(knownRound,'Round 2 · '+(online?(onlineSnapshot?'Saved feedback':'Last synced feedback'):'Device feedback')));
 const take=x?.dirty?.includes('take')?x.take:knownTake;
 if(take===0||take===1){
  if(!result.length)result.push(['Round 2']);
  result[0].push('Last played · '+(take?'Original':'Garage'))
 }
 for(const r of [...knownFirst].reverse()){
  const rows=['Round 1 · First review'];
  for(const [i,id] of ids.entries()){
   const comment=r.notes?.[id]?.trim()||'';
   const picked=r.clicked?.[id]||r.answers[i]||'-';
   rows.push(id+' · '+labels[i]+' — '+verdict({vote:picked,note:comment})+details(r,id)+(comment?' · '+comment:''))
  }
  if(r.overall?.trim())rows.push('Overall — '+r.overall.trim());
  result.push(rows)
 }
 return result
}
function answerText(){
 const lines=rounds();
 if(!lines.length)return '';
 return safeText(['Navy Pinstripe · Review 21',...lines.map(rows=>rows.join('\n')),...(!readDone?['Saved answers unavailable on this device.']:[])].join('\n\n'))
}
function selectText(){
 box.focus();box.select();box.setSelectionRange(0,box.value.length);
}
$('#selectAll').onclick=selectText;
function resetCopy(){
 notice.textContent='';$('#manual').hidden=true;box.value='';enableCopy()
}
copyBtn.onclick=async()=>{
 const content=answerText();
 if(!content){notice.textContent='No answers to copy yet.';return}
 try{
  await navigator.clipboard.writeText(content);
  $('#manual').hidden=true;notice.textContent=draft()?'Copied with your unsynced draft.':'Answers copied.'
 }catch{
  $('#manual').hidden=false;box.value=content;
  notice.textContent='Select the text, then tap Copy.';selectText()
 }
};
if(output){
 function draw(){
  const groups=rounds();
  output.innerHTML=groups.length?groups.map(([title,...lines])=>'<section class="person"><h2>'+esc(title)+'</h2>'+lines.map(v=>'<p class="response">'+esc(safeText(v))+'</p>').join('')+'</section>').join(''):'<p>No saved answers yet.</p>';
  if(!onlineSnapshot&&online)output.insertAdjacentHTML('afterbegin','<p>Online answers unavailable. Showing this device.</p>');
  enableCopy()
 }
 async function show(){
  try{await readAll();draw()}
  catch{onlineSnapshot=false;await offlineRead();draw()}
 }
 $('#refresh').onclick=()=>{resetCopy();show()};
 window.addEventListener('storage',e=>{if(e.key===key){resetCopy();draw()}});
 window.addEventListener('pageshow',e=>{if(e.persisted)show()});
 window.addEventListener('online',show);show();return
}

const player=$('#listen video'),past=$('#past'),status=$('#message'),note=$('#feedback');
// This cut can be played or downloaded only with the existing Notes link.
const cover=$('#coverMix'),masterLinks=$$('[data-master]'),file=$('.file');
let opening=false;
async function openFilm(){
 if(opening||player.src)return;
 opening=true;cover.disabled=true;file.textContent='Loading A…';
 try{
  if(!online||encode64(await crypto.subtle.digest('SHA-256',utf('review21:access:'+token)))!=='FuGAxN0L4+YrCrQfjzFc/5e3O2JytB16PEhqmr/yKSc='){
   file.textContent='Open A from the link in Notes';return
  }
  const k=await crypto.subtle.importKey('raw',await crypto.subtle.digest('SHA-256',utf('review21:film:'+token)),'AES-GCM',false,['decrypt']);
  const r=await fetch('A-Duffel-Story.bin',{signal:AbortSignal.timeout(65000)});
  if(!r.ok)throw Error();
  const data=new Uint8Array(await r.arrayBuffer());
  const bytes=await crypto.subtle.decrypt({name:'AES-GCM',iv:data.slice(0,12)},k,data.slice(12));
  const download=URL.createObjectURL(new Blob([bytes],{type:'video/mp4'}));
  player.src=download;
  masterLinks.forEach(a=>{a.href=download;a.removeAttribute('aria-disabled')});
  file.textContent='Download A · 1440 × 2560';
  cover.disabled=false;cover.setAttribute('aria-label','Play A with sound')
 }catch{
  file.textContent='Retry loading A';cover.disabled=false;cover.setAttribute('aria-label','Retry loading A')
 }finally{opening=false}
}
masterLinks.forEach(a=>a.addEventListener('click',e=>{if(!a.hasAttribute('href')){e.preventDefault();openFilm()}}));
window.addEventListener('online',openFilm);
openFilm();

player.controls=false;
$('#coverMix').onclick=()=>{
 if(!player.src){openFilm();return}player.muted=false;
 if(player.ended)player.currentTime=0;
 player.play().catch(()=>{player.controls=true;$('#coverMix').hidden=true})
};
player.addEventListener('play',()=>{player.controls=true;$('#coverMix').hidden=true});
player.addEventListener('ended',()=>{player.controls=false;$('#coverMix').hidden=false});
player.addEventListener('play',()=>{$$('video').forEach(v=>{if(v!==player)v.pause()});if(typeof stop==='function')stop()});
$$('video').forEach(v=>{if(v!==player)v.addEventListener('play',()=>player.pause())});
past.addEventListener('toggle',()=>{if(!past.open)$$('.grid video').forEach(v=>v.pause())});
function jump(dest){
 if(['past','A','B','C'].includes(dest))past.open=true;
 if(dest==='answers')dest='mix';
 document.getElementById(dest)?.scrollIntoView()
}
$$('a[href^="#"]').forEach(a=>a.addEventListener('click',e=>{
 e.preventDefault();const section=a.getAttribute('href').slice(1);
 const p=new URLSearchParams(params);p.set('s',section);history.replaceState(null,'','#'+p.toString());jump(section)
}));
const target=params.get('s')||location.hash.slice(1);
if(['A','B','C','carousel','mix','past','answers'].includes(target))jump(target);
// Keep the previous draft key. Only the single current music decision is counted.
const initial=()=>({...blank,v:3,dirty:[],base:{...blank},seq:'',parents:[]});
const sid=()=>crypto.randomUUID();
let durable=true,problem=false,timer=0,busy=false,again=false,failures=0,conflict=null,interacted=false;
function load(){
 try{
  const raw=localStorage.getItem(key);
  if(!raw)return initial();
  const r=JSON.parse(raw);
  if(!cleanVote(r))throw Error();
  if(r.v===3)return r;
  // Legacy drafts with no timestamp were never submitted. Their base is unknown.
  const s={...initial(),vote:r.vote,note:r.note};
  if(r.ts)s.base={...blank,vote:r.vote,note:r.note,rev:revision(r)};
  else {s.legacy=true;s.dirty=['vote','note'];s.seq=sid()}
  return s
 }catch(e){durable=false;problem=true;return initial()}
}
let state=load();
if(state.legacy)persist();
function persist(){
 try{
  if(problem)throw Error();
  localStorage.setItem(key,JSON.stringify(state));durable=true
 }catch{durable=false}
}
function say(kind,txt){
 status.dataset.state=kind;
 status.textContent=txt;
}
function pending(){
 if(!durable)return say('failed','Device storage unavailable. Keep this page open.');
 if(!online)return say('local','Saved on this device only.');
 say('pending',navigator.onLine?'Saved here · Syncing…':'Saved here · Offline')
}
function render(){
 if(note.value!==state.note)note.value=state.note;
 $('#pastVote').textContent=verdict(state);
 if(state.dirty.length||conflict)$('#history').open=true;
 enableCopy()
}
function schedule(ms=0){
 clearTimeout(timer);timer=setTimeout(sync,ms)
}
function edit(field,value){
 const latest=durable?load():null;
 if(latest&&latest.seq!==state.seq&&latest.dirty.length)state=latest;
 if(state.seq&&state.dirty.length)state.parents=[...state.parents.slice(-63),state.seq];
 state.seq=sid();state[field]=value;
 if(!state.dirty.includes(field))state.dirty.push(field);
 persist();render();resetCopy();
 if(!conflict){pending();schedule(field==='note'?520:100)}
}
note.oninput=()=>edit('note',note.value);
note.onblur=()=>{if(state.dirty.length)schedule()};
function clash(remote){
 conflict=remote;$('#history').open=true;
 $('#difference').textContent='Online · '+words[remote.vote]+(remote.note?' — '+remote.note:'')+'\nYour draft is still in the fields above.';
 $('#resolve').hidden=false;
 say('conflict','Different edits. Choose which to keep.')
}
function resolve(keepDraft){
 if(!conflict)return;
 const mine=state;
 state={...initial(),...conflict,base:conflict,seq:sid()};
 if(keepDraft)for(const k of mine.dirty){state[k]=mine[k];state.dirty.push(k)}
 conflict=null;$('#resolve').hidden=true;
 persist();render();pending();schedule()
}
$('#useRemote').onclick=()=>resolve(false);
$('#useDraft').onclick=()=>resolve(true);

function adopt(current){
 const latest=durable?load():null;
 if(latest&&latest.seq!==state.seq&&latest.dirty.length){state=latest;again=true;render();return}
 state={...initial(),...current,base:current,seq:state.seq};
 persist();render();failures=0;conflict=null;$('#resolve').hidden=true;
 if(!online)return say(durable?'local':'failed',durable?'Saved on this device only.':'Device storage unavailable.');
 if(!current.rev&&!current.take&&!state.seq)return say('ready','Notes save automatically.');
 if(!current.rev)return say('saved','Listening choice saved online.');
 const flag='';
 say('saved','Previous feedback saved online.')
}
function changes(remote){
 if(state.base.rev&&!remote.rev&&online)throw Error('missing history');
 const out={...remote};
 const changed=state.dirty.filter(f=>state[f]!==remote[f]);
 const related=state.parents.includes(remote.rev);
 if(!related&&changed.some(f=>f!=='take'&&
   ((state.legacy&&remote.rev)||(state.base[f]!==remote[f]&&state.base.rev!==remote.rev)))){clash(remote);return}
 for(const f of changed)out[f]=state[f];
 return {out,answer:changed.some(f=>f!=='take'),listen:changed.includes('take')}
}
async function reconcile(){
 if(durable){const latest=load();if(latest.dirty.length&&latest.seq!==state.seq){state=latest;render()}}
 const before=await readAll(),remote=before.current;
 const plan=changes(remote);
 if(!plan)return;
 const {out,answer,listen}=plan;
 if(!answer&&!listen){adopt(remote);return}
 const seq=state.seq;
 const row={...before.music.at(-1),editor21:1,id:item,vote:out.vote,note:out.note,rev:seq,ts:new Date().toISOString(),auto:1};
 if(!online){
  if(answer)localStorage.setItem(db,JSON.stringify([...before.music.filter(v=>!v.auto),row]));
  if(listen)localStorage.setItem(key+':take',String(out.take));
  adopt((await readAll()).current);return
 }
 const body={...before.raw};
 if(answer){
  const old=(body.music21||[]).filter((_,i)=>!before.music[i].editor21);
  body.music21=[...old,await wrap(row)]
 }
 if(listen)body.listen21=await wrap({take:out.take});
 // The existing store replaces its document. Check for intervening changes before writing.
 const fresh=await readAll();
 if(seq!==state.seq||JSON.stringify(fresh.raw)!==JSON.stringify(before.raw)){again=true;return}
 const response=await fetch((await c).path,{method:'POST',headers:{'Content-Type':'application/json'},body:JSON.stringify(body),signal:AbortSignal.timeout(14000),keepalive:utf(JSON.stringify(body)).length<60000});
 if(!response.ok)throw Error('write');
 const check=await readAll();
 if(!before.raw.submissions.every(r=>check.raw.submissions.some(t=>t.iv===r.iv&&t.data===r.data)))throw Error('history');
 if((answer&&(check.current.rev!==seq||check.current.vote!==out.vote||check.current.note!==out.note))||
   (listen&&check.current.take!==out.take))throw Error('changed');
 if(seq!==state.seq){again=true;return}
 adopt(check.current)
}
async function sync(){
 if(busy){again=true;return}
 busy=true;again=false;
 try{
  if(online&&!navigator.onLine)throw Error('offline');
  if(navigator.locks)await navigator.locks.request(key+':writer',reconcile);else await reconcile();
 }catch{
  const text=!durable?'Keep this page open. Device storage unavailable.':
   !online?'Could not access device storage.':
   state.dirty.length?'Saved here · '+(navigator.onLine?'Sync failed. Retrying…':'Offline. Will retry.'):'Cannot check online. Retrying…';
  if(!conflict)say('failed',text);
  if(online)schedule(Math.min(30000,1500*2**Math.min(failures++,5)))
 }finally{
  busy=false;if(again)schedule(100)
 }
}
window.addEventListener('storage',e=>{
 if(e.key!==key||!e.newValue)return;
 const latest=load();
 if(latest.seq!==state.seq||latest.base.rev!==state.base.rev||latest.dirty.length!==state.dirty.length){
  state=latest;render();if(state.dirty.length)pending();schedule(180)
 }
});
window.addEventListener('online',()=>schedule());
window.addEventListener('offline',()=>{if(state.dirty.length)pending()});
window.addEventListener('pageshow',e=>{if(e.persisted)schedule()});
window.addEventListener('pagehide',()=>{if(state.dirty.length&&!busy)sync()});
document.addEventListener('visibilitychange',()=>{if(!document.hidden||state.dirty.length)schedule()});
// Give a pending edit time to reach Results if that link is tapped straight after typing.
$$('a.results').forEach(a=>a.addEventListener('click',async e=>{
 if(!state.dirty.length||e.metaKey||e.ctrlKey||e.shiftKey||e.altKey||e.button>0)return;
 e.preventDefault();schedule();
 for(let i=0;i<55&&state.dirty.length&&!conflict&&navigator.onLine;i++)await sleep(100);
 if(!conflict)location.assign(a.href)
}));
currentDraft=()=>state;offlineRead();render();if(state.dirty.length)pending();sync();
})();
