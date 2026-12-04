// Take short mono WAV references from isolated, finalized turns. These live only in session memory.
function voiceClip(buffer,start,end){
  const rate=buffer.sampleRate,pcm=buffer.getChannelData(0);
  const a=Math.max(0,Math.ceil(start*rate)),b=Math.min(pcm.length,Math.floor(end*rate),a+rate*4);
  if(b-a<rate*2)return null;
  const bytes=new Uint8Array(44+(b-a)*2),view=new DataView(bytes.buffer);
  const tag=(i,s)=>{for(const c of s)bytes[i++]=c.charCodeAt(0)};
  tag(0,'RIFF');view.setUint32(4,bytes.length-8,true);tag(8,'WAVEfmt ');
  view.setUint32(16,16,true);view.setUint16(20,1,true);view.setUint16(22,1,true);
  view.setUint32(24,rate,true);view.setUint32(28,rate*2,true);view.setUint16(32,2,true);view.setUint16(34,16,true);
  tag(36,'data');view.setUint32(40,bytes.length-44,true);
  for(let i=a;i<b;i++)view.setInt16(44+2*(i-a),Math.round(Math.max(-1,Math.min(1,pcm[i]))*32767),true);
  let raw='';for(let i=0;i<bytes.length;i+=16000)raw+=String.fromCharCode(...bytes.subarray(i,i+16000));
  return 'data:audio/wav;base64,'+btoa(raw);
}
function assignVoices(refs,rows,audio){
  const batch=new Map(),existing=new Set(refs.keys());
  for(const r of rows){
    if(existing.has(r.voice)||batch.has(r.voice)||!r.voice||!audio||refs.size>=4)continue;
    if(rows.some(other=>other!==r&&other.voice!==r.voice&&other.start<r.end&&other.end>r.start))continue;
    const clip=voiceClip(audio,r.start+.08,r.end-.08);
    if(clip){const id='voice_'+(refs.size+1);refs.set(id,clip);batch.set(r.voice,id)}
  }
  return rows.map(r=>{
    const id=existing.has(r.voice)?r.voice:batch.get(r.voice);
    return {...r,speaker:id?id.slice(6):'?'};
  });
}
let archived=0,follow=true;
function resetReading(kind){
  archived=0;follow=true;
  const past=document.getElementById('past');past.replaceChildren();past.hidden=kind!=='live';
  document.getElementById('stage').classList.toggle('reading',kind==='live');
}
function showReading(rows){
  if(!rows.length)return;
  const past=document.getElementById('past'),current=document.getElementById('captions');
  while(archived<rows.length-1){past.insertAdjacentHTML('beforeend',line(rows[archived++]));if(follow)past.scrollTop=past.scrollHeight}
  // A translation may finish after the next speaker starts.
  for(let i=Math.max(0,archived-3);i<archived;i++)patchTurn(past.children[i],rows[i]);
  const r=rows.at(-1),id=r.start+'-'+r.speaker;
  if(current.dataset.turn!==id||!current.querySelector('.turn')){
    current.innerHTML=line(r);current.dataset.turn=id;current.scrollTop=0;
  }else patchTurn(current.firstElementChild,r);
}
function patchTurn(el,r){
  for(const key of ['original','translation']){
    const node=el.querySelector(key==='original'?'.original':'.translated'),before=node.textContent,after=r[key]||'';
    if(after===before)continue;
    if(after.startsWith(before))node.append(document.createTextNode(after.slice(before.length)));else node.textContent=after;
  }
}
