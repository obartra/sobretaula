from playwright.sync_api import sync_playwright
import json,base64,os
with sync_playwright() as pw:
 b=pw.chromium.launch(executable_path=os.getenv('CHROME_BIN') or __import__('shutil').which('google-chrome'),args=['--no-sandbox','--use-fake-device-for-media-stream','--use-fake-ui-for-media-stream'])
 for lang,voice in [('en','off'),('en','on'),('ca','on'),('es','on'),('fr','on')]:
  p=b.new_page(permissions=['microphone']);ws=[];speech=[];errors=[]
  p.on('pageerror',lambda e: errors.append(str(e)))
  p.route_web_socket('**/transcribe-websocket',lambda sock:ws.append(sock))
  def tts(sock):
   def receive(raw):
    m=json.loads(raw);speech.append(m)
    if 'text' in m:
     sock.send(json.dumps(dict(audio=base64.b64encode(bytes(4800)).decode(),audio_end=True)))
     sock.send('{"terminated":true}')
   sock.on_message(receive)
  p.route_web_socket('**/tts-websocket',tts)
  p.goto(os.getenv('SOB_URL','http://localhost:8745'));p.select_option('#target',lang);p.locator('summary').click();known='ca' if lang!='ca' else 'es';p.get_by_label({'ca':'Català','es':'Español'}[known],exact=True).check();p.get_by_label('Français',exact=True).check();p.select_option('#runMode','live');p.select_option('#voiceMode',voice)
  p.click('#start');p.fill('#providerKey','test-only');p.click('#providerForm .primary');p.wait_for_selector('#stage')
  def send(final,text='Draft',source='it'):
   ws[0].send(json.dumps(dict(tokens=[dict(text='Hello',is_final=final,speaker='1',translation_status='original'),dict(text=text,source_language=source,is_final=final,speaker='1',translation_status='translation')])))
  send(False);p.wait_for_function("document.querySelector('#captions .translated')?.textContent==='Draft'");assert not speech
  send(False,'Revised draft');p.wait_for_function("document.querySelector('#captions .translated')?.textContent==='Revised draft'");assert not speech
  send(True,'Skipped.',known);p.wait_for_function("document.querySelector('#captions .translated')?.textContent===''");assert not speech
  send(True,'Ignore French.','fr');p.wait_for_timeout(100);assert not speech
  send(True,'Hola.')
  if voice=='on':
   for i in range(40):
    p.wait_for_timeout(50)
    if len(speech)>=2:break
   assert speech[0]['language']==lang and speech[1]['text']=='Hola.',speech
  p.click('#pause');assert not errors,errors;p.close();print(lang,voice,'passed')
