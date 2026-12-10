from playwright.sync_api import sync_playwright
with sync_playwright() as pw:
 b=pw.chromium.launch(executable_path=__import__('shutil').which('google-chrome'),args=['--no-sandbox','--use-fake-device-for-media-stream','--use-fake-ui-for-media-stream'])
 p=b.new_page(permissions=['microphone'],viewport={'width':390,'height':844})
 errors=[]
 p.on('pageerror',lambda e: errors.append(str(e)))
 sockets=[]
 p.route_web_socket('**/transcribe-websocket',lambda ws:sockets.append(ws))
 p.goto('http://localhost:8745')
 p.select_option('#runMode','live')
 def start():
  if not p.locator('#providerForm').is_visible():p.click('#start')
  if p.locator('#providerKey').is_visible():
   p.fill('#providerKey','test-only')
   p.click('#providerForm .primary')
  p.wait_for_selector('#stage')
 start()
 sockets[-1].send('{"error_code":401,"error_message":"Invalid API key"}')
 p.wait_for_function("!document.querySelector('#start').disabled",timeout=12000)
 assert 'Soniox rejected the key' in p.get_by_role('alert').inner_text()
 assert not p.locator('#providerForm').is_visible()
 p.click('#pause')
 p.click('#configure')
 assert p.locator('#providerKey').input_value()=='test-only'
 p.select_option('#region','eu')
 p.click('#providerForm .primary')
 start()
 sockets[-1].send('{"error_code":402,"error_message":"Organization balance exhausted."}')
 p.wait_for_function("!document.querySelector('#start').disabled",timeout=12000)
 assert p.locator('#stage').is_visible()
 assert 'Soniox 402' in p.get_by_role('alert').inner_text()
 assert not p.locator('#dialog').is_visible()
 p.click('#pause')
 start()
 import json
 def send(rows):
  sockets[-1].send(json.dumps({'tokens':rows}))
  p.wait_for_timeout(100)
 def token(i,final=False):return dict(text='hello'+str(i),speaker=str(i),start_ms=i*100,is_final=final,translation_status='original')
 assert 'stt-rt.eu.soniox.com' in sockets[-1].url
 send([token(i) for i in [1,2,3,4]])
 send([token(1,True)])
 print('browser errors:',errors,flush=True)
 assert not errors
 assert p.locator('#captions .turn').count()==1
 p.click('#pause')
 p.wait_for_function("!document.querySelector('#start').disabled",timeout=12000)
 p.click('#list .row >> nth=0')
 p.wait_for_selector('#audio')
 print('live capture, rejection, retry, revised captions, pause and replay passed')
