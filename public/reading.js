let follow=true, expectedScroll=0, rendered=[];
function resetReading(kind){
  follow=true;
  expectedScroll=0;
  rendered=[];
  const pane=document.getElementById('past');
  document.getElementById('captions').replaceChildren();
  pane.scrollTop=0;
  const resume=document.getElementById('resumeFollow');
  resume.hidden=true;
  const replay=kind==='replay';
  resume.textContent=tr(replay?'Follow playback':'Latest');
  resume.onclick=()=>{
    follow=true;
    resume.hidden=true;
    if(replay)alignPlayback(pane.querySelector('[aria-current=true]'));
    else pane.scrollTop=pane.scrollHeight;
    expectedScroll=pane.scrollTop;
  };
  pane.onscroll=()=>{
    if(Math.abs(pane.scrollTop-expectedScroll)<1)return;
    follow=!replay && pane.scrollHeight-pane.scrollTop-pane.clientHeight<=12;
    resume.hidden=follow;
    expectedScroll=pane.scrollTop;
  };
  document.getElementById('stage').classList.toggle('reading',['live','sample','replay'].includes(kind));
}
function alignPlayback(turn){
  const pane=document.getElementById('past');
  if(!turn)pane.scrollTop=0;
  else{
    const viewport=pane.getBoundingClientRect(),box=turn.getBoundingClientRect();
    if(box.bottom>viewport.bottom)pane.scrollTop+=box.bottom-viewport.bottom;
    else if(box.top<viewport.top)pane.scrollTop+=box.top-viewport.top;
  }
  expectedScroll=pane.scrollTop;
}
function showReading(rows){
  const pane=document.getElementById('past'),content=document.getElementById('captions');
  if(!rendered.length)content.replaceChildren();
  const box=pane.getBoundingClientRect();
  const anchor=follow?null:document.elementFromPoint(box.left+4,box.top+2)?.closest('.turn');
  const anchorTop=anchor?.getBoundingClientRect().top;
  while(rendered.length>rows.length){rendered.pop();content.lastElementChild.remove()}
  for(let i=0;i<rows.length;i++){
    const row=rows[i],old=rendered[i];
    if(old && old.speaker===row.speaker && old.original===row.original && old.translation===row.translation)continue;
    if(!old)content.insertAdjacentHTML('beforeend',line(row));
    else if(old.speaker!==row.speaker)content.children[i].outerHTML=line(row);
    else patchTurn(content.children[i],row);
    rendered[i]={speaker:row.speaker,original:row.original,translation:row.translation};
  }
  if(!rows.length)content.textContent=tr('Listening…');
  if(follow && mode!=='replay')pane.scrollTop=pane.scrollHeight;
  else if(anchor?.isConnected)pane.scrollTop+=anchor.getBoundingClientRect().top-anchorTop;
  expectedScroll=pane.scrollTop;
}
function patchTurn(el,r){
  for(const key of ['original','translation']){
    const node=el.querySelector(key==='original'?'.original':'.translated'),before=node.textContent,after=r[key]||'';
    if(after===before)continue;
    if(after.startsWith(before))node.append(document.createTextNode(after.slice(before.length)));else node.textContent=after;
  }
}
new ResizeObserver(()=>{
  if(!follow)return;
  const pane=document.getElementById('past');
  if(!pane.clientHeight)return;
  const view=document.getElementById('stage').dataset.view;
  if(view==='live'||view==='sample'){
    pane.scrollTop=pane.scrollHeight;
    expectedScroll=pane.scrollTop;
  }else if(view==='replay')alignPlayback(pane.querySelector('[aria-current=true]'));
}).observe(document.getElementById('past'));
