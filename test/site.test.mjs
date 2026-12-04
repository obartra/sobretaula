import test from 'node:test';
import assert from 'node:assert/strict';
import {readFile,access} from 'node:fs/promises';
import vm from 'node:vm';
const asset=p=>readFile(new URL('../public/'+p,import.meta.url),'utf8');
test('PWA installs under a GitHub project path',async()=>{
 const manifest=JSON.parse(await asset('manifest.webmanifest'));
 const page=await asset('index.html');
 for(const path of [...manifest.icons.map(icon=>icon.src),...Array.from(page.matchAll(/(?:src|href)="([^"]+)"/g),m=>m[1])]){
   assert.ok(path.startsWith('./'),path);await access(new URL('../public/'+path,import.meta.url));
 }
 assert.equal(manifest.start_url,'./');assert.equal(manifest.scope,'./');
});
test('direct transcription and translation preserve voice and timing',async()=>{
 const ctx={FormData,AbortSignal,fetch(){throw Error('Unexpected network request')}};
 vm.runInNewContext(await asset('openai.js'),ctx);
 const data=new FormData();data.append('file',new Blob(['sample']),'speech.webm');data.set('source','auto');data.set('target','en');
 const urls=[];const rows=await ctx.transcribeOpenAI(data,{openai:'simulated'},async(url,request)=>{
   urls.push(url);assert.equal(request.headers.Authorization,'Bearer simulated');
   return Response.json(url.endsWith('transcriptions')?{segments:[{speaker:'A',start:0,end:2,text:'Bon Nadal'}]}:{choices:[{message:{content:'{"translations":["Merry Christmas"]}'}}]});
 });
 assert.deepEqual(urls,['https://api.openai.com/v1/audio/transcriptions','https://api.openai.com/v1/chat/completions']);
 assert.equal(rows[0].translation,'Merry Christmas');assert.equal(rows[0].voice,'A');assert.equal(rows[0].end,2);
});
