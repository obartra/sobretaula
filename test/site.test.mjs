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
test('live translation switches direction for both family pairs and preserves one-way mode',async()=>{
 const source=await asset('app.js');
 const config=Function(source.slice(source.indexOf('const familyPairs='),source.indexOf('for(const [value,name]'))+'return captionRequest')();
 for(const lang of ['ca','es']){
   const request=config('es','en-'+lang);
   assert.deepEqual(request.translation,{type:'two_way',language_a:'en',language_b:lang});
   assert.deepEqual(request.language_hints,['en',lang]);
   assert.equal(request.language_hints_strict,false);
 }
 assert.deepEqual(config('auto','ca'),{language_hints:['ca','es','en'],language_hints_strict:false,translation:{type:'one_way',target_language:'ca'}});
 assert.deepEqual(config('en','es').language_hints,['en']);
});
