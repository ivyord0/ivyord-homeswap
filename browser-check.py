"""Run locally with python3 -m pip install playwright; playwright install chromium."""
from playwright.sync_api import sync_playwright
import subprocess, time, json
from pathlib import Path
from http.server import ThreadingHTTPServer,SimpleHTTPRequestHandler
from threading import Thread
from functools import partial
root=Path(__file__).resolve().parent
server=ThreadingHTTPServer(('127.0.0.1',0),partial(SimpleHTTPRequestHandler,directory=str(root)))
Thread(target=server.serve_forever,daemon=True).start()
url=f'http://127.0.0.1:{server.server_port}/'
with sync_playwright() as p:
    browser=p.chromium.launch(headless=True)
    ctx=browser.new_context()
    page=ctx.new_page()
    errors=[]
    page.on('pageerror',lambda e:errors.append(str(e)))
    page.goto(url); page.locator('#cards article').first.wait_for()
    assert page.locator('#language option').count()==20
    for width in [320,360,375,390,414,768,820,1024,1440]:
        page.set_viewport_size({'width':width,'height':900})
        for lang in ['en','bg','de','fr','es','it','pt','nl','pl','ro','el','tr','uk','ru','ar','zh','ja','ko','hi','id']:
            page.select_option('#language',lang)
            assert page.evaluate('document.documentElement.scrollWidth <= innerWidth+1'),(width,lang,page.evaluate('Array.from(document.querySelectorAll("body *")).filter(e=>e.getBoundingClientRect().right>innerWidth+1&&getComputedStyle(e).position!=="absolute").map(e=>[e.tagName,e.id,e.className,e.getBoundingClientRect().right]).slice(0,20)'))
    for lang in ['en','bg','de','fr','es','it','pt','nl','pl','ro','el','tr','uk','ru','ar','zh','ja','ko','hi','id']:
        page.select_option('#language',lang)
        assert page.locator('h1').inner_text().strip()
        assert page.evaluate('document.documentElement.lang')==lang
    page.select_option('#language','bg');page.select_option('#country','BG')
    assert page.locator('#results').inner_text().startswith('29')
    page.select_option('#kind','region');assert page.locator('#results').inner_text().startswith('28')
    page.locator('#cards .star').first.click();page.check('#saved-only');assert page.locator('#cards article').count()==1
    page.click('#reset');page.click('#map-view');assert page.locator('#world').is_visible()
    page.select_option('#homeCountry','BG');page.select_option('#homeRegion','BG-03');page.select_option('#wanted','DE')
    page.fill('[name=alias]','Demo Pilot');page.fill('#homeForm [name=from]','2027-01-02');page.fill('#homeForm [name=to]','2027-01-06');page.check('[name=consent]')
    page.click('#homeForm button[type=submit]');assert 'Demo Pilot' in page.locator('#myDraft').inner_text()
    assert 'Берлин' in page.locator('#match').inner_text()
    page.locator('#match button').click();page.fill('#requestForm [name=message]','Demo test message');page.click('#requestForm button:first-of-type')
    assert 'Demo test message' in page.locator('#messages').inner_text()
    page.locator('#ratingForm button').click();assert '5/5' in page.locator('#ratingStatus').inner_text()
    page.wait_for_function('navigator.serviceWorker.controller !== null')
    ctx.set_offline(True);page.reload();page.locator('#cards article').first.wait_for()
    assert 'Demo Pilot' in page.locator('#myDraft').inner_text();assert 'Demo test message' in page.locator('#messages').inner_text()
    ctx.set_offline(False)
    page.select_option('#language','en');page.set_viewport_size({'width':1440,'height':900})
    page.screenshot(path='/tmp/homeswap-desktop.png',full_page=False)
    page.set_viewport_size({'width':390,'height':844});page.screenshot(path='/tmp/homeswap-mobile.png',full_page=False)
    assert not errors,errors
    print('PASS: 180 width/language checks; 20 languages; filter, favorites, map, reciprocal match, messages, rating, offline reload and local persistence.')
    browser.close()
server.shutdown()
