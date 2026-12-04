const engine=$('engine'), runMode=$('runMode');
const config={openai:'',soniox:'',org:'',project:''};
engine.value=localStorage.getItem('captionProvider')==='soniox'?'soniox':'openai';
const keySlot=p=>'sobretaula.credential.'+p;
for(const p of ['openai','soniox'])config[p]=localStorage.getItem(keySlot(p))||'';
const names={openai:'OpenAI',soniox:'Soniox'};
let practiceSession=null,openSession=null;
function setupInfo(){
  const practice=runMode.value==='practice';
  $('start').textContent=practice?'▶   Start practice':'▶   Start listening';
  $('status').textContent=practice?'Scripted Catalan / English sample with English replay audio.':engine.value==='openai'?'Captions arrive in short batches. Short voice references help match returning speakers.':'Live transcription, speaker labels, and translation.';
  $('source').disabled=practice;$('target').disabled=practice;
}
engine.onchange=()=>{localStorage.setItem('captionProvider',engine.value);setupInfo()};
runMode.onchange=setupInfo;
function settings(startAfter=false){
  const provider=engine.value,openai=provider==='openai';
  modal('<h2>'+names[provider]+' settings</h2><p>Optional during practice. Live sessions use this provider’s metered API.</p><form id="providerForm"><label for="providerKey">API key</label><input id="providerKey" type="password" autocomplete="off">'+(openai?'<label for="org">Organization ID (optional)</label><input id="org"><label for="project">Project ID (optional)</label><input id="project">':'')+'<label><input id="remember" type="checkbox" style="width:auto"> Remember key on this device</label><small>Saved keys can be read by scripts on this origin.</small><button type="button" id="forget">Forget key</button><button class="primary">'+(startAfter?'Start metered session':'Save settings')+'</button></form>');
  $('remember').checked=!!localStorage.getItem(keySlot(provider));$('forget').onclick=()=>{localStorage.removeItem(keySlot(provider));config[provider]='';if(!openai)key='';$('providerKey').value='';$('remember').checked=false};$('providerKey').value=config[provider];$('providerKey').required=startAfter;
  if(openai){$('org').value=config.org;$('project').value=config.project}
  $('providerForm').onsubmit=e=>{e.preventDefault();config[provider]=$('providerKey').value.trim();if($('remember').checked)localStorage.setItem(keySlot(provider),config[provider]);else localStorage.removeItem(keySlot(provider));if(openai){config.org=$('org').value.trim();config.project=$('project').value.trim()}$('dialog').close();$('dialogbody').replaceChildren();if(startAfter)beginLive()};
}
$('configure').onclick=()=>settings();
function beginLive(){
  if(!config[engine.value])return settings(true);
  if(engine.value==='soniox'){key=config.soniox;return listen()}
  return listenOpenAI();
}
const rehearsal=[...example,
  {speaker:'1',original:'I tu, Jabari? En vols?',translation:'And you, Jabari? Would you like some?',start:7000},
  {speaker:'?',original:'Pásame el plato, por favor.',translation:'Pass me the plate, please.',start:10800},
  {speaker:'2',original:'Aquí el tens.',translation:'Here you go.',start:14500}
];
async function practice(){
  const provider=engine.value;
  $('start').disabled=true;
  try{
    const response=await fetch('./practice.mp3');if(!response.ok)throw Error('Sample audio is unavailable.');
    const blob=await response.blob();
    const s={id:Date.now(),target:'en',provider:names[provider],practice:true,rows:[],chunks:[blob],rec:{mimeType:'audio/mpeg'},split:{value:false}};
    practiceSession=s;stage('live');$('stageLabel').textContent='Practice · no API usage';
    function emit(i){
      const r=rehearsal[i];
      if(provider==='soniox'){
        consume(s.rows,{speaker:r.speaker,text:r.original,start_ms:r.start,translation_status:'original'},s.split);
        consume(s.rows,{speaker:r.speaker,text:r.translation,translation_status:'translation'},s.split);
      }else appendOpenRows(s,[{...r,start:r.start/1000}],0);
      showReading(s.rows);
    }
    emit(0);s.timers=rehearsal.slice(1).map((r,i)=>setTimeout(()=>emit(i+1),r.start));
  }catch(e){$('start').disabled=false;$('status').textContent=e.message}
}
function appendOpenRows(s,segments,offset){for(const r of segments)s.rows.push({speaker:String(r.speaker),original:r.original,translation:r.translation,start:offset+Math.round(r.start*1000)})}
async function stopPractice(){
  const s=practiceSession;practiceSession=null;s.timers.forEach(clearTimeout);s.duration=17500;
  // Save the complete fixed sample so seeking always matches the bundled audio.
  s.rows=rehearsal.map(r=>({...r}));leave();await save(s);$('start').disabled=false;$('status').textContent='Practice paused. Replay the sample from history.';
}
async function listenOpenAI(){
  if(openSession)return;
  const s={id:Date.now(),target:$('target').value,provider:'OpenAI',rows:[],chunks:[],queue:Promise.resolve(),pending:0,closing:false,refs:new Map()};
  openSession=s;$('start').disabled=true;$('status').textContent='Connecting microphone…';
  try{
    s.stream=await navigator.mediaDevices.getUserMedia({audio:true});
    s.rec=new MediaRecorder(s.stream);s.id=Date.now();
    s.rec.ondataavailable=e=>{if(e.data.size)s.chunks.push(e.data)};
    s.recorded=new Promise(resolve=>s.rec.onstop=resolve);s.rec.start(500);
    stage('live');$('stageLabel').textContent='OpenAI · Live';
    function batch(){
      const offset=Date.now()-s.id,r=new MediaRecorder(s.stream),parts=[];
      s.batch=r;r.ondataavailable=e=>{if(e.data.size)parts.push(e.data)};
      r.onstop=()=>{
        s.batch=null;
        if(parts.length && !s.error){
          s.pending++;
          s.queue=s.queue.then(async()=>{
            if(s.error)return;
            const clip=new Blob(parts,{type:r.mimeType});const form=new FormData();form.append('references',JSON.stringify([...s.refs]));form.append('file',clip,r.mimeType.includes('mp4')?'speech.mp4':'speech.webm');
            form.append('target',s.target);form.append('source',s.source);
            const rows=await transcribeOpenAI(form,config);let decoded=null;
            if(rows.length&&s.refs.size<4){try{s.decoder??=new AudioContext({sampleRate:16000});decoded=await s.decoder.decodeAudioData(await clip.arrayBuffer())}catch{}}
            appendOpenRows(s,assignVoices(s.refs,rows,decoded),offset);
            if(!s.closing)showReading(s.rows);
          }).catch(e=>{s.error=e.message;if(!s.closing)stopOpenAI()}).finally(()=>s.pending--);
        }
        if(s.closing)s.batchStopped?.();else if(s.pending>=4){s.error='Connection fell behind. Your recording is saved.';stopOpenAI()}else batch();
      };
      r.start();s.timer=setTimeout(()=>{if(r.state==='recording')r.stop()},6200);
    }
    s.source=$('source').value;batch();s.stream.getTracks()[0].onended=()=>stopOpenAI();
  }catch(e){s.error=e.message;await stopOpenAI()}
}
async function stopOpenAI(){
  const s=openSession;if(!s||s.closing)return;s.closing=true;clearTimeout(s.timer);s.duration=Date.now()-s.id;
  if(mode==='live')leave();$('status').textContent='Finishing captions and saving audio…';
  const stopped=s.batch?new Promise(resolve=>{s.batchStopped=resolve;if(s.batch.state==='recording')s.batch.stop()}):Promise.resolve();
  if(s.rec?.state==='recording')s.rec.stop();s.stream?.getTracks().forEach(t=>t.stop());
  await stopped;await s.queue;await s.decoder?.close().catch(()=>{});s.refs.clear();await s.recorded;if(s.chunks.length)await save(s);
  openSession=null;$('start').disabled=false;$('status').textContent=s.error||'Conversation saved on this device.';
}
const previousPause=$('pause').onclick;
$('pause').onclick=()=>practiceSession?stopPractice():openSession?stopOpenAI():previousPause();
$('start').onclick=()=>runMode.value==='practice'?practice():beginLive();
setupInfo();
