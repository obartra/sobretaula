function understoodLanguages(){
  return new Set([locale,...(localStorage.getItem('sobretaula.understood')||'').split(',').filter(Boolean)]);
}
function renderUnderstood(){
  const group=$('understood');
  group.replaceChildren();
  const understood=understoodLanguages();
  const names=new Intl.DisplayNames([locale],{type:'language'});
  const extra='af ar az be bg bn bs cs cy da de el et eu fa fi ga gl gu he hi hr hu hy id is it ja ka kk kn ko lt lv mk ml mn mr ms mt nl no pa pl pt ro ru sk sl sq sr sv sw ta te th tr uk ur uz vi zh'.split(' ');
  const options=[...Object.entries(languageNames),...extra.map(code=>[code,names.of(code)]).sort((a,b)=>a[1].localeCompare(b[1],locale))];
  for(const [code,name] of options){
    const label=document.createElement('label'),input=document.createElement('input');
    input.type='checkbox';
    input.style.width='auto';
    input.checked=understood.has(code);
    input.disabled=code===locale;
    input.onchange=()=>{
      const saved=new Set((localStorage.getItem('sobretaula.understood')||'').split(',').filter(Boolean));
      if(input.checked)saved.add(code);else saved.delete(code);
      localStorage.setItem('sobretaula.understood',[...saved].join(','));
    };
    label.append(input,' '+name);
    group.append(label);
  }
}
renderUnderstood();
$('voiceMode').value=localStorage.getItem('sobretaula.voice')==='on'?'on':'off';
$('voiceMode').onchange=()=>localStorage.setItem('sobretaula.voice',$('voiceMode').value);
const runMode=$('runMode');
const keySlot='sobretaula.credential.soniox';
localStorage.removeItem('sobretaula.credential.openai');
localStorage.removeItem('captionProvider');
key=localStorage.getItem(keySlot)||'';
const verifiedSlot='sobretaula.soniox.verified';
let verified=Boolean(key)&&localStorage.getItem(verifiedSlot)==='yes';
if(key)runMode.value='live';
function updateConnectionLabel(){
  $('configure').textContent=verified?tr('Connected to Soniox · Settings'):key?tr('Soniox key configured · Settings'):tr('Connect Soniox');
}
function setVerified(value){
  verified=value;
  if(value && localStorage.getItem(keySlot)===key)localStorage.setItem(verifiedSlot,'yes');
  else localStorage.removeItem(verifiedSlot);
  updateConnectionLabel();
}
updateConnectionLabel();
let practiceSession=null;
function setupInfo(){
  const practice=runMode.value==='practice';
  $('voiceMode').disabled=practice;
  $('start').textContent=practice?tr('▶   Start practice'):tr('▶   Start listening');
  $('status').textContent=practice?tr('Recorded sample with English replay audio.'):tr('Speech is detected automatically.');

}
runMode.onchange=setupInfo;
$('target').onchange=()=>{
  localStorage.setItem('target',$('target').value);
  // Preserve a session-only credential in this page while re-rendering labels.
  changeInterfaceLanguage($('target').value);
};
const endpoints={us:'stt-rt.soniox.com',eu:'stt-rt.eu.soniox.com',jp:'stt-rt.jp.soniox.com',in:'stt-rt.in.soniox.com'};
let region=localStorage.getItem('soniox.projectRegion')||'us';
if(!Object.hasOwn(endpoints,region))region='us';
function settings(startAfter=false,problem=''){
  modal('<h2>Soniox settings</h2><p id="connectionProblem" role="alert"></p><form id="providerForm"><label for="providerKey">Soniox project API key</label><input id="providerKey" type="password" autocomplete="off"><small>Get your key from the <a href="https://console.soniox.com" target="_blank" rel="noopener">Soniox Console</a>. TranscribeNext integration keys belong to a separate service.</small><label for="region">Soniox project region</label><select id="region"><option value="us">United States (default)</option><option value="eu">European Union</option><option value="jp">Japan</option><option value="in">India</option></select><label><input id="remember" type="checkbox" style="width:auto"> Remember key on this device</label><small>Saved keys can be read by scripts on this origin.</small><button type="button" id="forget">Forget key</button><button class="primary">'+(startAfter?tr('Start metered session'):tr('Save settings'))+'</button></form>');
  const input=$('providerKey'), remember=$('remember');
  $('connectionProblem').textContent=problem;
  $('connectionProblem').hidden=!problem;
  $('region').value=region;
  input.value=key;
  input.required=startAfter;
  remember.checked=!!localStorage.getItem(keySlot);
  $('forget').onclick=()=>{
    localStorage.removeItem(keySlot);
    key=input.value='';
    setVerified(false);
    remember.checked=false;
  };
  $('providerForm').onsubmit=event=>{
    event.preventDefault();
    if(key!==input.value.trim()||region!==$('region').value)setVerified(false);
    region=$('region').value;
    localStorage.setItem('soniox.projectRegion',region);
    key=input.value.trim();
    if(remember.checked && key)localStorage.setItem(keySlot,key);
    else localStorage.removeItem(keySlot);
    setVerified(verified && Boolean(key));
    if(key){runMode.value='live';setupInfo()}
    $('dialog').close();
    $('dialogbody').replaceChildren();
    if(startAfter)beginLive();
  };
}
$('configure').onclick=()=>settings();
function beginLive(){return key?listen():settings(true)}
const rehearsal=[...exampleRows,
  {speaker:'1',original:'I tu, Jabari? En vols?',translation:'And you, Jabari? Would you like some?',start:7000},
  {speaker:'?',original:'Pásame el plato, por favor.',translation:'Pass me the plate, please.',start:10800},
  {speaker:'2',original:'Aquí el tens.',translation:'Here you go.',start:14500}
];
async function practice(){
  $('start').disabled=true;
  try{
    const response=await fetch('./practice.mp3');if(!response.ok)throw Error(tr('Sample audio is unavailable.'));
    const blob=await response.blob();
    const s={id:Date.now(),target:locale,provider:'Soniox',practice:true,rows:[],chunks:[blob],rec:{mimeType:'audio/mpeg'},split:{value:false}};
    practiceSession=s;stage('live');$('stageLabel').textContent=tr('Practice · no API usage');
    function emit(i){
      const r=sampleRow(rehearsal[i],i);
        consume(s.rows,{speaker:r.speaker,text:r.original,start_ms:r.start,translation_status:'original'},s.split);
        consume(s.rows,{speaker:r.speaker,text:r.translation,translation_status:'translation'},s.split);
      showReading(s.rows);
    }
    emit(0);s.timers=rehearsal.slice(1).map((r,i)=>setTimeout(()=>emit(i+1),r.start));
  }catch(e){$('start').disabled=false;$('status').textContent=e.message}
}
async function stopPractice(){
  const s=practiceSession;practiceSession=null;s.timers.forEach(clearTimeout);s.duration=17500;
  // Save the complete fixed sample so seeking always matches the bundled audio.
  s.rows=rehearsal.map(sampleRow);leave();await save(s);$('start').disabled=false;$('status').textContent=tr('Practice paused. Replay the sample from history.');
}
const previousPause=$('pause').onclick;
$('pause').onclick=()=>practiceSession?stopPractice():previousPause();
$('start').onclick=()=>runMode.value==='practice'?practice():beginLive();
setupInfo();

function openReadyView(){
  stage('ready');
  $('stageLabel').textContent=verified?tr('Connected to Soniox'):tr('Soniox key configured');
  $('captions').textContent='';
}
$('readyStart').onclick=async()=>{
  if(active)return;
  $('readyStart').disabled=true;
  $('readyStart').textContent=tr('Connecting…');
  try{await beginLive()}finally{$('readyStart').disabled=false;$('readyStart').textContent=tr('Start listening')}
};
if(key)openReadyView();
