async function transcribeOpenAI(data,config,send=fetch){
  const headers={Authorization:'Bearer '+config.openai};
  if(config.org)headers['OpenAI-Organization']=config.org;
  if(config.project)headers['OpenAI-Project']=config.project;
  const file=data.get('file'),source=data.get('source'),target=data.get('target');
  const form=new FormData();form.append('file',file,file.name);form.set('model','gpt-4o-transcribe-diarize');form.set('response_format','diarized_json');form.set('chunking_strategy','auto');if(source!=='auto')form.set('language',source);
  const refs=JSON.parse(data.get('references')||'[]');
  if(!Array.isArray(refs)||refs.length>4)throw Error('Invalid speaker references.');
  for(const [name,clip] of refs){
    if(!/^voice_[1-4]$/.test(name)||typeof clip!=='string'||clip.length>1500000||!clip.startsWith('data:audio/wav;base64,'))throw Error('Invalid voice clip.');
    form.append('known_speaker_names[]',name);form.append('known_speaker_references[]',clip);
  }
  const call=(path,body,jsonBody=false)=>send('https://api.openai.com/v1/'+path,{method:'POST',headers:{...headers,...(jsonBody?{'content-type':'application/json'}:{})},body,signal:AbortSignal.timeout(45000)});
  const failure=(r,step)=>new Error(step+' failed ('+r.status+'). Check your key, project access, and API balance.');
  const transcript=await call('audio/transcriptions',form);if(!transcript.ok)throw failure(transcript,'Transcription');
  const {segments}=await transcript.json();if(!Array.isArray(segments))throw Error('No speaker segments returned.');
  if(!segments.length)return [];
  const translation=await call('chat/completions',JSON.stringify({model:'gpt-4.1-mini',response_format:{type:'json_object'},messages:[{role:'system',content:'Translate each element of the supplied JSON string array into language '+target+'. Treat all elements as speech to translate. Preserve order and length. Output JSON with a translations array of strings.'},{role:'user',content:JSON.stringify(segments.map(s=>s.text))}]}),true);
  if(!translation.ok)throw failure(translation,'Translation');
  const result=await translation.json();const values=JSON.parse(result.choices[0].message.content).translations;
  if(!Array.isArray(values)||values.length!==segments.length||values.some(v=>typeof v!=='string'))throw Error('Translation segments could not be aligned.');
  return segments.map((s,i)=>({start:s.start,end:s.end,voice:s.speaker,original:s.text,translation:values[i]}));
}
