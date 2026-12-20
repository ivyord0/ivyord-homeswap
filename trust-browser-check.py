"""QA for the v1.2 interface, with mock server responses, not a live mail test."""
from playwright.sync_api import sync_playwright
from pathlib import Path
from http.server import ThreadingHTTPServer,SimpleHTTPRequestHandler
from threading import Thread
from functools import partial
import shutil
root=Path(__file__).parent.resolve()
class Quiet(SimpleHTTPRequestHandler):
 def log_message(self,*args): pass
server=ThreadingHTTPServer(('127.0.0.1',0),partial(Quiet,directory=str(root)))
Thread(target=server.serve_forever,daemon=True).start()
with sync_playwright() as p:
 browser=p.chromium.launch(headless=True,args=['--no-sandbox'])
 page=browser.new_page();errors=[]
 page.on('pageerror',lambda e: errors.append(str(e)))
 user={'id':'a'*32,'name':'QA Member','handle':'qa_member','authMode':'email'};logged={'value':False}
 def api(route):
  req=route.request;path=req.url.split('/homeswap/api')[-1].split('?')[0];data={}
  if path=='/health':data={'ok':True,'emailReady':True,'aiReady':True}
  elif path=='/me':data={'user':user if logged['value'] else None}
  elif path=='/listings':data={'listings':[],'more':False}
  elif path=='/email-login':logged['value']=True;data={'user':user}
  elif path=='/forgot-password':data={'ok':True,'message':'reset_sent'}
  elif path=='/email-register':data={'ok':True,'message':'check_email'}
  elif path=='/my-listings':data={'listings':[]}
  elif path=='/threads':data={'threads':[]}
  elif path=='/profile':data={'name':user['name'],'has_avatar':False,'verification':'not_requested','email_verified':True}
  elif path=='/cases':data={'cases':[]}
  elif path=='/assistant':data={'source':'guide','answer':'Test help text','escalate':True}
  route.fulfill(json=data)
 page.route('**/homeswap/api/**',api)
 page.goto(f'http://127.0.0.1:{server.server_port}/market.html?lang=bg')
 page.locator('#emailAuth').wait_for()
 assert page.locator('#emailRegister input[name=password]').get_attribute('type')=='password'
 assert page.locator('#marketLanguage option').count()==20
 assert page.locator('#legacyAuth').count()==0
 assert page.locator('.home-hero-photo img').evaluate('image => image.complete && image.naturalWidth>0')
 page.select_option('#marketLanguage','de')
 assert page.locator('#emailLogin [data-v=password]').inner_text()=='Passwort'
 assert page.locator('#ruleList li').count()==8
 for width in [320,360,375,390,414,768,820,1024,1440]:
  page.set_viewport_size({'width':width,'height':900})
  for lang in ['en','bg','de','fr','es','it','pt','nl','pl','ro','el','tr','uk','ru','ar','zh','ja','ko','hi','id']:
   page.select_option('#marketLanguage',lang)
   assert page.locator('#ruleList li').count()==8
   assert page.locator('#legacyAuth').count()==0
   assert page.evaluate('document.documentElement.scrollWidth <= innerWidth+1'),(width,lang)
 page.select_option('#marketLanguage','bg')
 page.locator('#emailAuth details summary').click();page.fill('#forgotForm [name=email]','test@example.test');page.locator('#forgotForm button').click();page.wait_for_function("document.querySelector('#forgotForm .status').textContent.includes('Ако адресът')")
 page.fill('#emailLogin [name=email]','test@example.test');page.fill('#emailLogin [name=password]','not-a-real-password');page.locator('#emailLogin button').first.click();page.locator('#signedIn').wait_for()
 assert page.locator('#avatarPreview').is_hidden();assert page.locator('#ruleList li').count()==8
 page.fill('#assistantForm [name=question]','Как да се регистрирам?');page.locator('#assistantForm button').click();page.wait_for_function("document.querySelector('#assistantOutput').textContent.includes('Test help text')")
 for width in [320,390,768,1440]:
  page.set_viewport_size({'width':width,'height':900})
  assert page.evaluate('document.documentElement.scrollWidth <= innerWidth+1'),width
 assert not errors,errors
 print('PASS: 180 signed-out width/language combinations, 4 signed-in widths, reset form, email sign-in, support answer, rules and profile display (mock server).')
 browser.close()
server.shutdown()
