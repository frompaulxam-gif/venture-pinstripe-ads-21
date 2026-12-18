(()=>{
'use strict';
const $=s=>document.querySelector(s), $$=s=>[...document.querySelectorAll(s)],ids=['A','B','C','D'],labels=['Open or buttoned?','White thread','The sitting','Slide 4'],words={K:'Keep',F:'Flag',X:'Kill','-':'—'};
const params=new URLSearchParams(location.hash.slice(1)),token=params.get('k')||'',online=/^[\w-]{43}$/.test(token);
const key='paulqc:venture-21:music-v2:'+ (online?token.slice(0,12):'local'),db=key+':submissions';
const empty=()=>({answers:{},notes:{},overall:'',name:''});
const encode64=b=>btoa(String.fromCharCode(...new Uint8Array(b))),decode64=s=>Uint8Array.from(atob(s),c=>c.charCodeAt(0));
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
async function readAll(){
 if(!online)return {raw:{submissions:[]},first:[],music:JSON.parse(localStorage.getItem(db)||'[]')};
 for(let i=0;i<3;i++){
  try{
   const res=await fetch((await c).path+'?t='+Date.now(),{cache:'no-store',signal:AbortSignal.timeout(14000)});
   if(!res.ok)throw Error();
   const raw=await res.json();
   if(!Array.isArray(raw.submissions)||!raw.submissions.length||!Array.isArray(raw.music21||[]))throw Error();
   const first=await Promise.all(raw.submissions.map(unwrap));
   if(!first.every(v=>v.ids.join('')==='ABCD'))throw Error();
   const music=await Promise.all((raw.music21||[]).map(unwrap));
   return {raw,music,first}
  }catch(e){if(i===2)throw e;await sleep(700+i*1000)}
 }
}
function effective(row){return row.note?.trim()&&row.vote!=='X'?'F':row.vote||'-'}
async function save(row){
 const current=await readAll();
 if(!online){localStorage.setItem(db,JSON.stringify([...current.music,row]));return}
 const raw=current.raw;
 const record=await wrap(row);
 const body={...raw,music21:[...(raw.music21||[]),record]};
 const res=await fetch((await c).path,{method:'POST',headers:{'Content-Type':'application/json'},body:JSON.stringify(body),signal:AbortSignal.timeout(16000)});
 if(!res.ok)throw Error();
 const check=await readAll();
 if(!check.music.some(x=>x.ts===row.ts&&x.vote===row.vote&&x.note===row.note)||!current.first.every(r=>check.first.some(t=>r.ts===t.ts&&r.answers===t.answers)))throw Error();
}
if($('#out')){
 const stamp=r=>new Date(r.ts).toLocaleString('en-GB');
 const table=(a,b)=>'<table><thead><tr>'+a.map(h=>'<th>'+esc(h)+'</th>').join('')+'</tr></thead><tbody>'+b+'</tbody></table>';
 async function show(){
  try{
   const {music,first}=await readAll();
   const newest=music.slice().reverse();
   $('#out').innerHTML='<h2>New soundtrack</h2>'+(newest.length?table(['Sent','Vote','Notes'],newest.map(x=>'<tr><td>'+esc(stamp(x))+'</td><td>'+esc(words[effective(x)])+'</td><td class="note">'+esc(x.note)+'</td></tr>').join('')):'<p>No music feedback sent yet.</p>')+
    first.slice().reverse().map(r=>'<section class="person"><h2>First review</h2><p>'+esc(r.name)+' · '+esc(stamp(r))+'</p>'+table(['Edit','Vote','Notes'],ids.map((id,i)=>'<tr><td>'+esc(labels[i])+'</td><td>'+esc(words[r.clicked?.[id]||r.answers[i]])+'</td><td class="note">'+esc(r.notes[id])+'</td></tr>').join(''))+'<p class="note">'+esc(r.overall)+'</p></section>').join('');
  }catch(e){$('#out').textContent='Could not load answers. Refresh to retry.'}
 }
 $('#refresh').onclick=show;show();return
}
const player=$('#listen video'),past=$('#past'),buttons=$$('.switch button'),status=$('#message'),send=$('#send'),note=$('#feedback');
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
buttons.forEach((b,i)=>b.onclick=()=>choose(i));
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
let state={vote:'-',note:''},changed=false;
try{state=JSON.parse(localStorage.getItem(key)||'null')||state}catch{}
function render(){
 note.value=state.note;$$('.vote button[data-val]').forEach(b=>b.setAttribute('aria-pressed',String(b.dataset.val===effective(state))));
 send.disabled=false
}
function edit(){
 state.note=note.value;changed=true;delete state.ts;
 try{localStorage.setItem(key,JSON.stringify(state))}catch{}
 $('#fallback').hidden=true;
 status.textContent=state.note.trim()&&state.vote!=='X'?'A note flags the music for changes.':'';
 $$('.vote [data-val]').forEach(b=>b.setAttribute('aria-pressed',String(b.dataset.val===effective(state))))
}
$$('.vote [data-val]').forEach(b=>b.onclick=()=>{state.vote=state.vote===b.dataset.val?'-':b.dataset.val;edit()});
note.oninput=edit;
$('#copy').onclick=async()=>{const v='Review 21 · A · New music · '+words[effective(state)]+' '+state.note;try{await navigator.clipboard.writeText(v);status.textContent='Copied.'}catch{$('#fallback').hidden=false;$('#fallback').value=v;$('#fallback').select()}};
if(!online){send.textContent='Save answers';status.textContent='On this device only. Open the link in Notes to sync.'}
send.onclick=async()=>{
 if(send.disabled)return;
 const row={...state,id:'A-music-2',ts:new Date().toISOString()};
 send.disabled=true;status.textContent=online?'Sending…':'Saving…';
 try{
  await save(row);
  if(state.vote===row.vote&&state.note===row.note){state.ts=row.ts;try{localStorage.setItem(key,JSON.stringify(state))}catch{}status.textContent=online?'Music feedback sent.':'Saved here.'}else status.textContent='New changes are still in draft.'
 }catch{status.textContent='Could not verify. Check Results or copy your feedback.'}finally{send.disabled=false}
};
render();
if(online)readAll().then(({music})=>{const last=music.at(-1);if(last&&!changed&&(!localStorage.getItem(key)||(state.ts&&state.ts<last.ts))){state=last;render()}}).catch(()=>{if(!changed)status.textContent='Could not check previous feedback. Your draft stays here.'})
})();
