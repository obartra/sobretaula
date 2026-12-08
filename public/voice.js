// Allocate audio only on an explicit live-session gesture. A socket is opened
// only after the recognizer has produced finalized translated text.
function spokenTranslations(language,host,credential,onError){
  const audio=new AudioContext(), queue=[];
  let socket=null, nextTime=0, pending='', speaker, timer, watchdog, closed=false;
  audio.resume().catch(()=>fail());
  function stop(){
    if(closed)return;
    closed=true;
    clearTimeout(timer);
    clearTimeout(watchdog);
    queue.length=0;
    socket?.close();
    audio.close().catch(()=>{});
  }
  function fail(code){
    if(closed)return;
    stop();
    onError(code);
  }
  function play(bytes){
    const raw=atob(bytes);
    if(!raw.length)return;
    const pcm=Uint8Array.from(raw,c=>c.charCodeAt(0));
    const data=new DataView(pcm.buffer);
    const buffer=audio.createBuffer(1,pcm.length/2,24000);
    const channel=buffer.getChannelData(0);
    for(let i=0;i<channel.length;i++)channel[i]=data.getInt16(i*2,true)/32768;
    const node=audio.createBufferSource();
    node.buffer=buffer;
    node.connect(audio.destination);
    nextTime=Math.max(nextTime,audio.currentTime+0.025);
    node.start(nextTime);
    nextTime+=buffer.duration;
  }
  function pump(){
    if(closed||socket||!queue.length)return;
    const text=queue.shift(),stream_id='translation';
    try{
      const ws=new WebSocket('wss://'+host+'/tts-websocket',['soniox-api-key',credential]);
      socket=ws;
      const arm=()=>{clearTimeout(watchdog);watchdog=setTimeout(()=>fail(),15000)};
      arm();
      ws.onopen=()=>{
        if(closed)return;
        ws.send(JSON.stringify({model:'tts-rt-v2',voice:'Adrian',language,audio_format:'pcm_s16le',sample_rate:24000,stream_id}));
        ws.send(JSON.stringify({text,text_end:true,stream_id}));
      };
      ws.onmessage=event=>{
        if(closed||socket!==ws)return;
        try{
          const m=JSON.parse(event.data);
          arm();
          if(m.error_code)return fail(m.error_code);
          if(m.audio)play(m.audio);
          if(m.terminated){
            clearTimeout(watchdog);
            socket=null;
            ws.close();
            pump();
          }
        }catch{fail()}
      };
      ws.onerror=()=>{if(socket===ws)fail()};
      ws.onclose=()=>{if(socket===ws)fail()};
    }catch{fail()}
  }
  function flush(){
    clearTimeout(timer);
    if(closed||!pending.trim())return;
    queue.push(pending.trim());
    pending='';
    pump();
  }
  function accept(t){
    if(closed||!t.is_final)return;
    if(t.text==='<end>'||t.text==='<fin>'){flush();return}
    if(t.translation_status!=='translation'||!t.text)return;
    if(speaker!==t.speaker)flush();
    speaker=t.speaker;
    pending+=t.text;
    clearTimeout(timer);
    if(/[.!?…][”’"]?\s*$/.test(pending)||pending.length>=240)flush();
    else timer=setTimeout(flush,650);
  }
  return {accept,stop};
}
