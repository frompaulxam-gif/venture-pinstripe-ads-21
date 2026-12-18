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
async function readAll(){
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
if($('#out')){
 const stamp=r=>new Date(r.ts).toLocaleString('en-GB');
 const table=(a,b)=>'<table><thead><tr>'+a.map(h=>'<th>'+esc(h)+'</th>').join('')+'</tr></thead><tbody>'+b+'</tbody></table>';
 async function show(){
  try{
   const {music,first}=await readAll();
   const newest=music.slice(-1);
   let pending=false;
   try{pending=!!JSON.parse(localStorage.getItem(key)||'null')?.dirty?.length}catch{}
   const hint=pending?'<p>Showing the last confirmed answer. A draft is still on this device. <a class="back" href="index.html'+suffix+'">Review draft</a></p>':'';
   $('#out').innerHTML=hint+'<h2>New soundtrack</h2>'+(newest.length?table(['Saved','Vote','Notes'],newest.map(x=>'<tr><td>'+esc(stamp(x))+'</td><td>'+esc(words[effective(x)])+'</td><td class="note">'+esc(x.note)+'</td></tr>').join('')):'<p>No soundtrack feedback yet.</p>')+
    first.slice().reverse().map(r=>'<section class="person"><h2>First review</h2><p>'+esc(r.name)+' · '+esc(stamp(r))+'</p>'+table(['Edit','Vote','Notes'],ids.map((id,i)=>'<tr><td>'+esc(labels[i])+'</td><td>'+esc(words[r.clicked?.[id]||r.answers[i]])+'</td><td class="note">'+esc(r.notes[id])+'</td></tr>').join(''))+'<p class="note">'+esc(r.overall)+'</p></section>').join('');
  }catch(e){$('#out').textContent='Could not load answers. Refresh to retry.'}
 }
 $('#refresh').onclick=show;show();window.addEventListener("pageshow",e=>{if(e.persisted)show()});return
}
const player=$('#listen video'),past=$('#past'),buttons=$$('.switch button'),status=$('#message'),note=$('#feedback');
let selection=0;
player.controls=false;
$('#coverMix').onclick=()=>choose(selection);
player.addEventListener('play',()=>{player.controls=true;$('#coverMix').hidden=true});
player.addEventListener('ended',()=>{player.controls=false;$('#coverMix').hidden=false});
function choose(i){
 const time=player.ended||player.currentTime>=player.duration-.12?0:player.currentTime;
 if(selection!==i){
  selection=i;player.pause();player.src=buttons[i].dataset.take;player.currentTime=time;
  buttons.forEach((b,j)=>b.setAttribute('aria-pressed',String(j===i)))
  player.setAttribute('aria-label',i?'A with original soundtrack':'A with new soundtrack')
 }else if(player.ended){player.currentTime=0}
 player.muted=false;
 player.play().catch(e=>{if(e.name!=='AbortError')status.textContent='Tap the video to play.'});
}
buttons.forEach((b,i)=>b.onclick=()=>{choose(i);if(i!==state.take)edit('take',i)});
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
 $$('.vote [data-val]').forEach(b=>b.setAttribute('aria-pressed',String(b.dataset.val===effective(state))));
 if(!interacted&&state.take!==selection&&player.paused){
  selection=state.take;player.src=buttons[selection].dataset.take;
  buttons.forEach((b,j)=>b.setAttribute('aria-pressed',String(j===selection)));
  player.setAttribute('aria-label',selection?'A with original soundtrack':'A with new soundtrack')
 }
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
 persist();render();$('#fallback').hidden=true;
 if(!conflict){pending();schedule(field==='note'?520:100)}
}
buttons.forEach(b=>b.addEventListener('click',()=>{interacted=true},true));
$('#coverMix').addEventListener('click',()=>{interacted=true},true);
$$('.vote button[data-val]').forEach(b=>b.onclick=()=>edit('vote',state.vote===b.dataset.val?'-':b.dataset.val));
note.oninput=()=>edit('note',note.value);
note.onblur=()=>{if(state.dirty.length)schedule()};
$('#copy').onclick=async()=>{
 const v='Review 21 · A · New music · '+words[effective(state)]+' '+state.note;
 try{await navigator.clipboard.writeText(v);$('#copy').textContent='Copied';setTimeout(()=>$('#copy').textContent='Copy answers',1600)}
 catch{$('#fallback').hidden=false;$('#fallback').value=v;$('#fallback').select()}
};
function clash(remote){
 conflict=remote;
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
 if(!current.rev&&!current.take&&!state.seq)return say('ready','Answers save automatically.');
 if(!current.rev)return say('saved','Listening choice saved online.');
 const flag=effective(state)==='F'&&state.note.trim()?' · Note flags this edit':'';
 say('saved','Saved online'+flag)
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
 const row={id:item,vote:out.vote,note:out.note,rev:seq,ts:new Date().toISOString(),auto:1};
 if(!online){
  if(answer)localStorage.setItem(db,JSON.stringify([...before.music.filter(v=>!v.auto),row]));
  if(listen)localStorage.setItem(key+':take',String(out.take));
  adopt((await readAll()).current);return
 }
 const body={...before.raw};
 if(answer){
  const old=(body.music21||[]).filter((_,i)=>!before.music[i].auto);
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
render();if(state.dirty.length)pending();sync();
})();
