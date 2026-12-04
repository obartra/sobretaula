let archived=0,follow=true;
function resetReading(kind){
  archived=0;follow=true;
  const past=document.getElementById('past');past.replaceChildren();past.hidden=kind!=='live';
  document.getElementById('stage').classList.toggle('reading',kind==='live');
}
function showReading(rows){
  const past=document.getElementById('past'),current=document.getElementById('captions');
  while(archived>Math.max(0,rows.length-1)){
    past.lastElementChild.remove();
    archived--;
  }
  if(!rows.length){
    current.textContent='Listening…';
    delete current.dataset.turn;
    return;
  }
  while(archived<rows.length-1){past.insertAdjacentHTML('beforeend',line(rows[archived++]));if(follow)past.scrollTop=past.scrollHeight}
  // A translation may finish after the next speaker starts.
  for(let i=Math.max(0,archived-3);i<archived;i++){
    const el=past.children[i],row=rows[i];
    if(el.dataset.speaker!==String(row.speaker)){
      el.outerHTML=line(row);
      past.children[i].dataset.speaker=String(row.speaker);
    }else patchTurn(el,row);
  }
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
