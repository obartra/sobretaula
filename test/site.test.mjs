import test from 'node:test';
import assert from 'node:assert/strict';
import {readFile,access} from 'node:fs/promises';
const asset=p=>readFile(new URL('../public/'+p,import.meta.url),'utf8');
test('PWA installs under a GitHub project path',async()=>{
 const manifest=JSON.parse(await asset('manifest.webmanifest'));
 const page=await asset('index.html');
 for(const path of [...manifest.icons.map(icon=>icon.src),...Array.from(page.matchAll(/(?:src|href)="([^"]+)"/g),m=>m[1])]){
   assert.ok(path.startsWith('./'),path);await access(new URL('../public/'+path,import.meta.url));
 }
 assert.equal(manifest.start_url,'./');assert.equal(manifest.scope,'./');
});
