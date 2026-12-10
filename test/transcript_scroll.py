from playwright.sync_api import sync_playwright
import os
with sync_playwright() as pw:
 b=pw.chromium.launch(executable_path=os.getenv('CHROME_BIN') or __import__('shutil').which('google-chrome'),args=['--no-sandbox'])
 for w,h in [(390,844),(844,390)]:
  p=b.new_page(viewport=dict(width=w,height=h));p.goto(os.getenv('SOB_URL','http://localhost:8745'));p.evaluate("""window.rows=Array.from({length:60},(_,i)=>({speaker:String(i%2+1),start:i*150,original:'Original '+i,translation:'Translated '+i}));stage('live');showReading(rows.slice(0,1))""")
  assert p.evaluate("Math.abs($('past').getBoundingClientRect().bottom-$('captions').lastElementChild.getBoundingClientRect().bottom)<3")
  p.evaluate("showReading(rows)");assert p.evaluate("$('past').scrollTop>0 && $('past').clientHeight>innerHeight*.70")
  p.evaluate("$('past').scrollTop=150");p.wait_for_function('!follow')
  p.evaluate("rows.at(-1).original+=' more words'.repeat(90);showReading(rows)")
  assert abs(p.evaluate("$('past').scrollTop")-150)<2
  p.click('#resumeFollow');assert p.evaluate("Math.abs($('past').scrollHeight-$('past').clientHeight-$('past').scrollTop)<2")
  p.evaluate("""async()=>{const blob=await(await fetch('./practice.mp3')).blob();replay({blob,rows});$('audio').pause()}""")
  assert p.locator('#captions .turn').count()==60
  p.evaluate("$('audio').currentTime=4.5");p.wait_for_function("document.querySelector('[aria-current=true] .original')?.textContent==='Original 30'")
  p.evaluate("$('past').scrollTop=100");p.wait_for_function('!follow')
  p.evaluate("$('audio').ontimeupdate()");assert abs(p.evaluate("$('past').scrollTop")-100)<2
  p.click('#resumeFollow');assert p.evaluate('follow');p.close();print(w,h,'passed')
