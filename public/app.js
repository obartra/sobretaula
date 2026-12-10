const $=id=>document.getElementById(id);
const languages={en:'English',es:'Spanish',ca:'Catalan',fr:'French',de:'German',it:'Italian',pt:'Portuguese',nl:'Dutch',ja:'Japanese',zh:'Chinese',ar:'Arabic'};
const colors=['#ceafff','#88e1c6','#ffcd91','#9cc8ff','#ffa6c1'];
const exampleRows=[
 {speaker:'1',original:'Qui vol una mica més de torró?',translation:'Who wants some more nougat?',start:0},
 {speaker:'2',original:'Jo sí, gràcies!',translation:'I do, thank you!',start:3400}
];
const sampleTranslations={
  fr:['Qui veut encore un peu de nougat ?','Moi, merci !','Et toi, Jabari ? Tu en veux ?','Passe-moi le plat, s’il te plaît.','Tiens.'],
  ca:['Qui vol una mica més de torró?','Jo sí, gràcies!','I tu, Jabari? En vols?','Passa’m el plat, si us plau.','Aquí el tens.'],
  es:['¿Quién quiere un poco más de turrón?','¡Yo sí, gracias!','¿Y tú, Jabari? ¿Quieres?','Pásame el plato, por favor.','Aquí lo tienes.']
};
function sampleRow(row,index){
  return {...row,translation:sampleTranslations[locale]?.[index]??row.translation};
}
function previewExample(){return exampleRows.map(sampleRow)}
const safe=s=>String(s??'').replace(/[&<>"']/g,c=>({'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;',"'":'&#39;'}[c]));
const shapes=['●','■','◆','▲','⬟'];
function line(r){
  const n=Number(r.speaker),known=Number.isInteger(n)&&n>0;
  const color=known?colors[(n-1)%colors.length]:'#bdbbc4';
  const tag=known?shapes[(n-1)%shapes.length]+'  '+tr('Speaker')+' '+n:'?  '+tr('Speaker unsure');
  return '<div class="turn" style="--c:'+color+'"><div class="who">'+tag+'</div><div class="original">'+safe(r.original)+'</div><div class="translated">'+safe(r.translation)+'</div></div>';
}
const size=$('textSize');
size.value=!friendMode&&['26','32','38','44'].includes(localStorage.getItem('captionSize'))?localStorage.getItem('captionSize'):'32';
function applySize(){document.documentElement.style.setProperty('--caption-size',size.value+'px');$('sizeSample').innerHTML=line(previewExample()[1])}
size.onchange=()=>{localStorage.setItem('captionSize',size.value);applySize()};applySize();
$('previewlines').innerHTML=previewExample().map(line).join('');
const familyPairs={'en-ca':'English ↔ Catalan','en-es':'English ↔ Spanish'};
function captionRequest(target){
  return {language_hints:['ca','es','en'],language_hints_strict:false,translation:{type:'one_way',target_language:target}};
}
for(const [value,name] of Object.entries(languageNames))$('target').add(new Option(name,value));
$('target').value=locale;
function wave(){const c=$('wave'),w=c.clientWidth,h=c.clientHeight;c.width=w*2;c.height=h*2;const p=c.getContext('2d');p.scale(2,2);const g=p.createLinearGradient(0,0,w,0);g.addColorStop(0,'#57447800');g.addColorStop(.35,'#a376cc');g.addColorStop(.7,'#a98dc7');g.addColorStop(1,'#79baa9');p.strokeStyle=g;p.lineWidth=.85;for(let j=0;j<34;j++){p.beginPath();for(let x=0;x<=w;x+=2){const t=x/w,y=h*.49+Math.sin(t*12+j*.075)*Math.sin(t*4.3+.3)*28+Math.cos(t*7-j*.1)*13+(j-17)*1.1;p.lineTo(x,y)}p.stroke()}}
new ResizeObserver(wave).observe($('wave'));
function modal(html){$('dialogbody').innerHTML=html;localize($('dialogbody'));$('dialog').showModal()}
$('close').onclick=()=>$('dialog').close();
let installPrompt;
const appDisplay=matchMedia('(display-mode: standalone), (display-mode: minimal-ui), (display-mode: window-controls-overlay)');
let installedThisVisit=false;
function updateInstallButton(){
  $('install').hidden=friendMode||installedThisVisit||appDisplay.matches||navigator.standalone===true;
}
updateInstallButton();
appDisplay.addEventListener('change',updateInstallButton);
window.addEventListener('appinstalled',()=>{
  installedThisVisit=true;
  installPrompt=null;
  updateInstallButton();
});
window.addEventListener('beforeinstallprompt',event=>{
  event.preventDefault();
  installPrompt=event;
});
$('install').onclick=async()=>{if(installPrompt){await installPrompt.prompt();installPrompt=null}else modal('<h2>Install Sobretaula</h2><p>On iPhone, open this page in Safari, tap Share, then Add to Home Screen. On Android, open the browser menu and choose Install app or Add to Home screen.</p>')};
const db=new Promise((resolve,reject)=>{const r=indexedDB.open(friendMode?'sobretaula.amic':'sobretaula',1);r.onupgradeneeded=()=>r.result.createObjectStore('sessions',{keyPath:'id'});r.onsuccess=()=>resolve(r.result);r.onerror=()=>reject(r.error)});
let active=null,mode='',key='',wake,objectUrl,sampleTimer,sampleGeneration=0;
function stage(kind){$('stage').dataset.view=kind;$('readyPanel').hidden=kind!=='ready';resetReading(kind);$('stageLabel').textContent=kind==='replay'?tr('Replay'):'';mode=kind;$('stage').hidden=false;$('pause').textContent=kind==='live'?tr('Ⅱ   Pause'):tr('← Back');$('captions').textContent=tr('Listening…');if(kind==='live')navigator.wakeLock?.request('screen').then(l=>{if(mode==='live')wake=l;else l.release()}).catch(()=>{})}
function leave(){$('audio').ontimeupdate=null;$('audio').onseeked=null;mode='';sampleGeneration++;clearTimeout(sampleTimer);window.speechSynthesis?.cancel();$('audio').pause();$('audio').removeAttribute('src');$('audio').load();$('audio').hidden=true;if(objectUrl)URL.revokeObjectURL(objectUrl);objectUrl=null;$('stage').hidden=true;wake?.release();wake=null}
function sample(){const example=previewExample();stage('sample');const generation=sampleGeneration;function show(i){if(i>=example.length||generation!==sampleGeneration)return;showReading(example.slice(0,i+1));let moved=false;function next(){if(moved||generation!==sampleGeneration)return;moved=true;clearTimeout(sampleTimer);show(i+1)}sampleTimer=setTimeout(next,4500);if(window.speechSynthesis){const u=new SpeechSynthesisUtterance(example[i].original);u.lang='ca-ES';u.onend=next;speechSynthesis.speak(u)}}show(0)}
$('expand').onclick=sample;
function replay(s){
  stage('replay');
  const audio=$('audio');
  audio.hidden=false;
  objectUrl=URL.createObjectURL(s.blob);
  audio.src=objectUrl;
  showReading(s.rows);
  let current=-1;
  function update(seeking=false){
    const time=audio.currentTime*1000;
    let low=0,high=s.rows.length;
    while(low<high){
      const mid=Math.floor((low+high)/2);
      if(s.rows[mid].start<=time)low=mid+1;else high=mid;
    }
    const index=low-1;
    if(index===current&&!seeking)return;
    const turns=$('captions').children;
    turns[current]?.removeAttribute('aria-current');
    current=index;
    turns[current]?.setAttribute('aria-current','true');
    if(seeking){follow=true;$('resumeFollow').hidden=true}
    if(follow)alignPlayback(turns[current]);
  }
  audio.ontimeupdate=()=>update();
  audio.onseeked=()=>update(true);
  update(true);
  audio.play().catch(()=>{});
}
function row(title,detail,click){const b=document.createElement('button');b.className='row';b.innerHTML='<span class="art">≋</span><span class="rowText">'+safe(title)+'<span class="detail">'+safe(detail)+'</span></span><span class="play">▶</span>';b.onclick=click;$('list').append(b)}
async function historyList(){let items=[];try{const base=await db;items=await new Promise((ok,no)=>{const r=base.transaction('sessions').objectStore('sessions').getAll();r.onsuccess=()=>ok(r.result);r.onerror=()=>no(r.error)})}catch{$('status').textContent=tr('Device history is unavailable.')}$('list').replaceChildren();for(const s of items.reverse())row(s.rows[0]?.translation?.trim()||s.rows[0]?.original?.trim()||tr('Conversation'),(s.practice?tr('Practice')+' · ':'')+(s.provider?s.provider+' · ':'')+new Date(s.id).toLocaleString(locale)+' · '+(familyPairs[s.target]||new Intl.DisplayNames([locale],{type:'language'}).of(s.target))+' · '+Math.ceil(s.duration/1000)+' sec',()=>replay(s));if(friendMode){if(!items.length)$('list').textContent=tr('Device history is unavailable.')===$('status').textContent?$('status').textContent:'Encara no hi ha converses.';return}row(tr('Christmas at the table'),tr('Sample conversation'),sample)}
historyList();
function consume(rows,t,split,preview=false){if(t.text==='<end>'||t.text==='<fin>'){split.value=true;return}if(!t.text)return;const sp=t.speaker||'?';let r=rows.at(-1);if(t.translation_status==='translation'){r=rows.findLast(x=>x.speaker===sp)||r;if(r){if(preview){const i=rows.lastIndexOf(r);r=rows[i]={...r}}r.translation+=t.text};return}if(!r||r.speaker!==sp||split.value||((t.start_ms??0)-r.start>8500&&/[.!?]\s*$/.test(r.original))){r={speaker:sp,original:'',translation:'',start:t.start_ms??0};rows.push(r)}else if(preview){r=rows[rows.length-1]={...r}}split.value=false;r.original+=t.text;}
async function save(s){if(!s.chunks.length)return;const blob=new Blob(s.chunks,{type:s.rec.mimeType});if(!blob.size)return;const data={id:s.id,target:s.target,rows:s.rows,blob,duration:s.duration,provider:s.provider||'Soniox',practice:!!s.practice};try{const base=await db;await new Promise((ok,no)=>{const tx=base.transaction('sessions','readwrite');tx.objectStore('sessions').put(data);tx.oncomplete=ok;tx.onabort=()=>no(tx.error)});await historyList()}catch{$('status').textContent=tr('Recording could not be saved to this device.');row(tr('Unsaved recording'),tr('Replay before leaving this page'),()=>replay(data))}}
function showSessionError(message){
  stage('error');
  $('stageLabel').textContent=tr('Live captions stopped');
  const alert=document.createElement('p');
  alert.setAttribute('role','alert');
  alert.textContent=message;
  $('captions').replaceChildren(alert);
  $('pause').textContent=tr('← Back');
  $('pause').focus();
  wake?.release();
  wake=null;
}
function finish(s,msg){if(s.stopping)return;s.stopping=true;s.voice?.stop();cancelAnimationFrame(s.frame);s.duration=Date.now()-s.id;if(msg)showSessionError(msg);else if(mode==='live')leave();$('status').textContent=msg||tr('Saving conversation…');if(s.rec?.state==='recording')s.rec.stop();else s.stopDone();s.stream?.getTracks().forEach(t=>t.stop());s.recordingDone.then(()=>{if(s.ws?.readyState===1){s.ws.send('');setTimeout(()=>s.ws.close(),4500)}else s.ws?.close()});Promise.all([s.recordingDone,s.socketDone]).then(async()=>{if(!msg||s.rows.length||s.accepted)await save(s);active=null;$('start').disabled=false;if(!msg&&$('status').textContent===tr('Saving conversation…'))$('status').textContent=tr('Conversation saved on this device.')})}
async function listen(){if(active)return;$('start').disabled=true;$('status').textContent=tr('Connecting microphone…');const s={rows:[],chunks:[],split:{value:false},target:$('target').value,id:Date.now()};active=s;s.recordingDone=new Promise(r=>s.stopDone=r);s.socketDone=new Promise(r=>s.socketClosed=r);s.understood=understoodLanguages();
const voiceError=code=>{
  s.voiceError=tr('Voice unavailable · captions continue')+(code?' ('+code+')':'');
  if(mode==='live')$('stageLabel').textContent=s.voiceError;
};
if($('voiceMode').value==='on'){
  try{s.voice=spokenTranslations(s.target,endpoints[region].replace('stt-rt','tts-rt'),key,voiceError)}
  catch{voiceError()}
}
try{if(!window.MediaRecorder||!navigator.mediaDevices)throw Error(tr('This browser does not support microphone recording.'));s.stream=await navigator.mediaDevices.getUserMedia({audio:true});if(s.stopping){s.stream.getTracks().forEach(t=>t.stop());return}s.rec=new MediaRecorder(s.stream);const ws=new WebSocket('wss://'+endpoints[region]+'/transcribe-websocket',['soniox-api-key',key]);s.ws=ws;const deadline=setTimeout(()=>finish(s,tr('Connection timed out. Check your connection and try again.')),15000);ws.onopen=()=>{clearTimeout(deadline);if(s.stopping)return;ws.send(JSON.stringify({model:'stt-rt-v6',audio_format:'auto',...captionRequest(s.target),enable_language_identification:true,enable_speaker_diarization:true,enable_endpoint_detection:true,endpoint_latency_adjustment_level:1}));s.rec.ondataavailable=e=>{if(e.data.size){s.chunks.push(e.data);if(ws.readyState===1)ws.send(e.data)}};s.rec.onstop=s.stopDone;s.rec.onerror=()=>finish(s,tr('Microphone recording was interrupted.'));s.id=Date.now();s.rec.start(100);stage('live');if(s.voiceError)$('stageLabel').textContent=s.voiceError;$('captions').textContent=tr('Waiting for Soniox to accept the audio…')};ws.onmessage=e=>{const m=JSON.parse(e.data);if(m.error_code){const code=Number(m.error_code);
const auth=code===401 || /incorrect api key|invalid api key/i.test(m.error_message||'');
const message=code===402?tr('Soniox 402 · Your Soniox organization has no available balance. Add funds in Soniox Console, then start listening again.'):auth?tr('Soniox rejected the key at {host}. Check that the key was issued in Soniox Console and the region matches its project.').replace('{host}',endpoints[region]):'Soniox '+code+' · '+(m.error_message||'Session rejected.');

if(auth)setVerified(false);
finish(s,message);
return}if(m.tokens?.length&&!s.accepted){s.accepted=true;setVerified(true)}const interim=[];for(const t of m.tokens||[]){if(t.translation_status==='translation' && s.understood.has(t.source_language))continue;if(t.is_final){consume(s.rows,t,s.split);if(!s.stopping)s.voice?.accept(t)}else interim.push(t)}if(mode==='live' && m.tokens){
  s.interim=interim;
  if(!s.frame)s.frame=requestAnimationFrame(()=>{
    s.frame=0;
    if(s.stopping||active!==s)return;
    if(!s.interim.length){showReading(s.rows);return}
    const preview=s.rows.slice(), split={value:s.split.value};
    for(const token of s.interim)consume(preview,token,split,true);
    showReading(preview);
  });
}if(m.finished)ws.close()};ws.onerror=()=>finish(s,tr('Caption service connection failed. Check your network and key.'));ws.onclose=()=>{clearTimeout(deadline);s.socketClosed();if(!s.stopping)finish(s,tr('Connection ended. Any recorded audio is saved below.'))};s.stream.getAudioTracks()[0].onended=()=>finish(s,tr('Microphone disconnected.'))}catch(e){s.socketClosed();finish(s,e.message)}}
$('pause').onclick=()=>mode==='ready'&&active?(active.socketClosed(),finish(active),leave()):mode==='live'?finish(active):leave();
$('start').onclick=()=>{if(key)return listen();modal('<h2>Connect live captions</h2><p>Audio streams to Soniox for transcription, speaker detection, and translation. Recordings are saved on this device.</p><form id="connect"><label for="key">Soniox API key</label><input id="key" type="password" required autocomplete="off" placeholder="Enter your key"><small>Your key stays in memory until you close or reload the app.</small><button class="primary">Connect and listen</button></form>');$('connect').onsubmit=e=>{e.preventDefault();key=$('key').value.trim();if(!key)return;$('key').value='';$('dialog').close();listen()}};
if('serviceWorker' in navigator){
  const workers=navigator.serviceWorker;
  let controlled=Boolean(workers.controller), pending=false, reloading=false;
  function refreshWhenIdle(){
    if(!pending || reloading || document.hidden || active || (mode && mode!=='ready'))return;
    if($('dialog').open || $('start').disabled)return;
    if(key && key!==localStorage.getItem(keySlot))return;
    reloading=true;
    location.reload();
  }
  workers.addEventListener('controllerchange',()=>{
    pending=controlled;
    controlled=true;
    refreshWhenIdle();
  });
  const registration=workers.register('./sw.js',{updateViaCache:'none'}).catch(()=>null);
  async function checkUpdate(){
    if(document.hidden)return;
    refreshWhenIdle();
    const reg=await registration;
    if(reg?.active)await reg.update().catch(()=>{});
  }
  document.addEventListener('visibilitychange',checkUpdate);
  window.addEventListener('pageshow',checkUpdate);
  window.addEventListener('online',checkUpdate);
  // Recheck after a session is saved, a replay closes, or settings are dismissed.
  const idleChanges=new MutationObserver(refreshWhenIdle);
  for(const [id,attribute] of [['start','disabled'],['stage','hidden'],['dialog','open']]){
    idleChanges.observe($(id),{attributes:true,attributeFilter:[attribute]});
  }
}
