"""Exercise the installed Catalan preset with a fake microphone and Soniox sockets."""
import json
import os
from shutil import which
from playwright.sync_api import sync_playwright

url = os.getenv('SOB_URL', 'http://localhost:8745').rstrip('/')
with sync_playwright() as pw:
    browser = pw.chromium.launch(executable_path=os.getenv('CHROME_BIN') or which('google-chrome'),
        args=['--no-sandbox', '--use-fake-device-for-media-stream', '--use-fake-ui-for-media-stream'])
    page = browser.new_page(permissions=['microphone'], viewport={'width': 390, 'height': 844})
    streams, speech, errors = [], [], []
    page.on('pageerror', lambda error: errors.append(str(error)))
    page.route_web_socket('**/transcribe-websocket', lambda socket: streams.append(socket))
    page.route_web_socket('**/tts-websocket', lambda socket: socket.on_message(lambda raw: speech.append(json.loads(raw))))
    page.goto(url + '/transcripcio/')
    page.wait_for_selector('#readyStart')
    assert page.url == url + '/transcripcio/'
    assert page.locator('html').get_attribute('lang') == 'ca'
    assert page.evaluate("document.querySelector('[rel=manifest]').href.endsWith('/transcripcio/manifest.webmanifest')")
    page.evaluate("localStorage.setItem('sobretaula.amic.region','eu')")
    page.reload()
    page.click('#readyStart')
    page.wait_for_selector('[role=alert]')
    page.click('#pause')
    assert page.locator("#install").is_hidden()
    assert not page.locator('#configure').is_visible()
    for _ in range(5):
        page.locator('.brand img').click()
    assert not page.locator('#dialog').inner_text().strip()
    page.fill('#newKey', 'too short')
    assert page.locator('#dialog').is_visible()
    page.fill('#newKey', 'fixture-credential-123456')
    page.wait_for_selector('#dialog', state='hidden')
    assert page.evaluate("localStorage.getItem('sobretaula.amic.credential')") == 'fixture-credential-123456'
    page.reload()
    page.click('#pause')
    for _ in range(5):
        page.locator('.brand img').click()
    assert page.input_value('#newKey') == ''
    page.keyboard.press('Escape')
    page.click('#friendListen')
    assert not streams and not speech
    page.click('#readyStart')
    page.wait_for_selector('#stage[data-view=live]')
    assert streams[0].url.startswith('wss://stt-rt.soniox.com/')
    for code, original in [('ca', 'Bon dia.'), ('es', 'Buenos días.'), ('en', 'Good morning.')]:
        streams[0].send(json.dumps({'tokens': [
            dict(text=original, speaker='1', translation_status='original', is_final=True),
            dict(text='Traducció.', speaker='1', translation_status='translation', source_language=code, is_final=True)]}))
        page.wait_for_function("word => document.querySelector('#captions').textContent.includes(word)", arg=original)
        if code != 'en':
            assert not page.locator('#captions .translated').inner_text() and not speech
    page.wait_for_timeout(200)
    assert speech[0]['language'] == 'ca' and speech[1]['text'] == 'Traducció.'
    page.click('#pause')
    streams[0].close()
    page.locator('#list .row').first.click()
    page.wait_for_selector('#stage[data-view=replay]')
    assert 'Good morning.' in page.locator('#captions').inner_text()
    page.goto(url)
    assert page.locator('#configure').is_visible()
    assert page.evaluate("localStorage.getItem('sobretaula.credential.soniox')") is None
    assert not errors, errors
