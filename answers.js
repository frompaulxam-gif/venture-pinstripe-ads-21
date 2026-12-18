(()=>{
'use strict';
const $=s=>document.querySelector(s), $$=s=>[...document.querySelectorAll(s)],ids=['A','B','C','D'],labels=['Open or buttoned?','White thread','The sitting','Slide 4'],words={K:'Keep',F:'Flag',X:'Kill','-':'—'};
const params=new URLSearchParams(location.hash.slice(1)),token=params.get('k')||'',online=/^[\w-]{43}$/.test(token);
const key='paulqc:venture-21:'+ (online?token.slice(0,12):'local'),db=key+':submissions';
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
async function load(){
 if(!online)return JSON.parse(localStorage.getItem(db)||'[]');
 for(let i=0;i<3;i++){
  try{
   const res=await fetch((await c).path+'?t='+Date.now(),{cache:'no-store',signal:AbortSignal.timeout(12000)});
   if(!res.ok)throw Error();
   const data=await res.json();
   if(!Array.isArray(data.submissions))throw Error();
   const rows=await Promise.all(data.submissions.map(unwrap));
   if(!rows.every(r=>Array.isArray(r.ids)&&r.ids.join('')==='ABCD'&&typeof r.name==='string'))throw Error();
   return rows
  }catch(e){if(i===2)throw e;await sleep(1100+i*1000)}
 }
}
async function saveRow(row){
 const rows=(await load()).filter(r=>r.name.trim().toLowerCase()!==row.name.toLowerCase());rows.push(row);
 if(!online){localStorage.setItem(db,JSON.stringify(rows));return}
 const body=JSON.stringify({submissions:await Promise.all(rows.map(wrap))});
 const res=await fetch((await c).path,{method:'POST',headers:{'Content-Type':'application/json'},body,signal:AbortSignal.timeout(16000)});
 if(!res.ok)throw Error();
 const check=await load();
 if(!rows.every(x=>check.some(t=>t.ts===x.ts&&t.name===x.name&&t.answers===x.answers)))throw Error()
}
const suffix=online?'#k='+token:'';
$$('a.results').forEach(a=>a.href='results.html'+suffix);
$$('a.back,.results-page .brand').forEach(a=>a.href='index.html'+suffix);
const esc=s=>String(s??'').replace(/[&<>"']/g,c=>({'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;',"'":'&#39;'}[c]));
if($('#out')){
 async function results(){
  $('#out').textContent='Loading answers…';
  try{
   const rows=(await load()).sort((a,b)=>new Date(b.ts)-new Date(a.ts));
   const tbl=(head,body)=>'<table><thead><tr>'+head.map(h=>'<th>'+h+'</th>').join('')+'</tr></thead><tbody>'+body+'</tbody></table>';
   const list=rows.map(r=>'<section class="person"><h2>'+esc(r.name)+'</h2><p>'+esc(new Date(r.ts).toLocaleString('en-GB'))+'</p>'+tbl(['Edit','Vote','Notes'],ids.map((id,i)=>'<tr><td>'+esc(labels[i])+'</td><td>'+esc(words[r.answers[i]])+'</td><td class="note">'+esc(r.notes[id])+'</td></tr>').join(''))+'<p class="note">'+esc(r.overall)+'</p></section>');
   $('#out').innerHTML='<h2>'+ (rows.length?'Saved answers · '+rows.length:'No answers sent yet')+'</h2>'+tbl(['Edit','Keep','Flag','Kill'],ids.map((id,i)=>'<tr><td>'+(i===3?'Slide 4':id)+'</td>'+['K','F','X'].map(v=>'<td>'+rows.filter(r=>r.answers[i]===v).length+'</td>').join('')+'</tr>').join(''))+list.join('');
  }catch(e){$('#out').textContent='Could not load answers. Refresh to retry.'}
 }
 $('#refresh').onclick=results;results();return
}
let state=empty(),stored=false;
try{const raw=localStorage.getItem(key);if(raw){state=JSON.parse(raw);stored=true}}catch{}
const seed=params.get('r');
if(!stored&&/^[KFX-]{4}$/.test(seed||''))ids.forEach((id,i)=>state.answers[id]=seed[i]);
const verdict=id=>(state.notes[id]||'').trim()&&state.answers[id]!=='X'?'F':state.answers[id]||'-';
const letters=()=>ids.map(verdict).join('');
const msg=$('#message'),send=$('#send'),copy=$('#copy'),fallback=$('#fallback');
let changes=0,target=params.get('s')||'';
function draw(){
 $$('.vote').forEach(el=>el.querySelectorAll('button').forEach(b=>b.setAttribute('aria-pressed',String(b.dataset.val===verdict(el.dataset.id)))));
 $('#count').textContent=letters().replaceAll('-','').length+' of 4 reviewed';
}
function fill(){
 $('#name').value=state.name;$('#overall').value=state.overall;
 $$('.vote').forEach(el=>el.querySelector('textarea').value=state.notes[el.dataset.id]||'');
 draw()
}
function url(){
 const p=new URLSearchParams();if(online)p.set('k',token);p.set('r',letters());if(target)p.set('s',target);
 const hash='#'+p.toString();if(location.hash!==hash)history.replaceState(null,'',hash)
}
function persist(){
 try{localStorage.setItem(key,JSON.stringify(state));url()}catch(e){msg.textContent='Saving on this device is unavailable. Copy your answers.'}
}
function change(){
 changes++;delete state.sent;fallback.hidden=true;msg.textContent=online?'Draft saved here. Send to sync.':'Draft saved here.';draw();persist()
}
$$('a[href^="#"]').forEach(a=>a.addEventListener('click',e=>{
 const q=a.getAttribute('href').slice(1),dest=document.getElementById(q);if(!dest)return;
 e.preventDefault();target=q;url();dest.scrollIntoView()
}));
$$('.vote').forEach(el=>{
 const id=el.dataset.id;el.querySelector('textarea').oninput=e=>{state.notes[id]=e.target.value;change()};
 el.querySelectorAll('button').forEach(b=>b.onclick=()=>{
  state.answers[id]=state.answers[id]===b.dataset.val?'-':b.dataset.val;change();
  if(verdict(id)==='F'&&(state.notes[id]||'').trim()&&b.dataset.val==='K')msg.textContent='Clear the note to keep this edit.'
 })
});
for(const id of ['name','overall'])$('#'+id).oninput=e=>{state[id]=e.target.value;change()};
function plain(){return ['Navy Pinstripe · Review 21',state.name,...ids.map((id,i)=>labels[i]+' — '+words[verdict(id)]+(state.notes[id]?' · '+state.notes[id]:'')),state.overall].filter(Boolean).join('\n')}
copy.onclick=async()=>{const v=plain();try{await navigator.clipboard.writeText(v);msg.textContent='Answers copied.'}catch{fallback.hidden=false;fallback.value=v;fallback.focus();fallback.select();msg.textContent='Select and copy the answers below.'}};
send.textContent=online?'Send answers':'Save answers';
send.onclick=async()=>{
 const original=changes;
 send.disabled=true;msg.textContent=online?'Sending…':'Saving…';
 try{
 const row={ids,name:state.name.trim()||'Anonymous',ts:new Date().toISOString(),answers:letters(),clicked:{...state.answers},notes:{...state.notes},overall:state.overall};
 await saveRow(row);
 msg.textContent=original!==changes?'You made more changes. Send again.':online?'Answers sent and verified.':'Answers saved on this device.';
 if(original===changes){state.sent=row.ts;persist()}
 }catch(e){msg.textContent='Could not verify your answers. Check Results, retry or copy them.'}finally{send.disabled=false}
};
fill();
if(!target&&location.hash==='#carousel')target='carousel';
if(['carousel','answers','A','B','C','top'].includes(target)){
 const jump=()=>document.getElementById(target)?.scrollIntoView();
 jump();
 window.addEventListener('load',()=>{if(!scrollY&&!changes)jump()},{once:true});
}
if(!online)msg.textContent='Local review. Use your link from Notes to sync answers.';
if(online&&!seed){
 load().then(rows=>{
  if(changes)return;
  const name=state.name.trim()||'Anonymous';
  const r=rows.find(t=>t.name.toLowerCase()===name.toLowerCase());
  if(!r||stored&&(!state.sent||r.ts<=state.sent))return;
  state={answers:r.clicked||Object.fromEntries(r.ids.map((k,i)=>[k,r.answers[i]])),name:r.name==='Anonymous'?'':r.name,notes:r.notes,overall:r.overall,sent:r.ts};
  fill();persist();msg.textContent='Loaded your last answers.'
 }).catch(()=>{if(!changes)msg.textContent='Could not check previous answers. Your draft stays here.'})
}
})();
