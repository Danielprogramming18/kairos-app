const assert = require('node:assert/strict');
const { chromium } = require('playwright');

const url = process.env.KAIROS_QA_URL || 'http://127.0.0.1:4185/kairos-app/';
const executablePath = process.env.KAIROS_CHROME_PATH || 'C:/Program Files/Google/Chrome/Application/chrome.exe';
const seen = 'kairos_onboarding_seen_version';
const slides = ['welcome', 'planning', 'focus', 'habits', 'offline'];

const chat='https://www.goftino.com/c/Tb6bAt';
async function finishIntro(page, action='skip') {
  const iframe = page.frameLocator('iframe[title="معرفی والو روست"]');
  const next = iframe.locator('#kairos-intro-next');
  for (const id of slides) {
    await iframe.locator('#kairos-intro-status').waitFor();
    const frame = page.frames().find(frame => frame.url().includes('/kairos-intro/kairos-intro.html'));
    assert.equal(await frame.evaluate(() => window.KairosIntro.getState().slideId), id);
    if (id === 'welcome') {
      await frame.waitForFunction(() => document.querySelector('.kairos-intro-logo')?.naturalWidth > 0);
    }
    if (id === 'planning') {
      await frame.waitForFunction(() => document.querySelector('.kairos-intro-task-title')?.textContent.length > 0);
    }
    await next.click();
  }
  await page.locator('iframe[title="معرفی والو روست"]').waitFor({state:'detached'});
  const welcome=page.locator('.vr-welcome');
  await welcome.waitFor();
  const field=welcome.locator('textarea');
  const link=welcome.locator('.vr-welcome-open');
  const skip=welcome.locator('.vr-welcome-skip');
  assert.equal(await welcome.evaluate(el=>el.scrollWidth<=el.clientWidth),true);
  if(action==='offline'){
    assert.ok(await link.isDisabled());
    assert.match(await welcome.getByRole('status').innerText(),/آفلاین/);
  } else if(action==='skip'){
    await field.fill('متن خصوصی برای آزمایش رد کردن');
    assert.equal(await skip.innerText(),'رد شدن بدون پیام');
  } else {
    await welcome.locator('.vr-welcome-preset').click();
    assert.equal(await field.inputValue(),'بعداً');
    if(action==='custom')await field.fill('سلام به تیم والوروست');
    const text=await field.inputValue();
    assert.ok(await link.isEnabled());
    await page.evaluate(()=>{
      document.execCommand=cmd=>{
        if(cmd!=='copy')return false;
        const el=document.activeElement;
        window.copiedText=el.value.slice(el.selectionStart,el.selectionEnd);
        return true;
      };
    });
    const original=page.url();
    await link.click();
    const panel=page.getByRole('dialog',{name:'پشتیبانی والوروست'});
    await panel.frameLocator('iframe').getByText('Simulated chat').waitFor();
    assert.equal(page.url(),original);
    assert.equal(page.context().pages().length,1);
    await panel.getByRole('button',{name:'بستن گفتگو'}).click();
    await panel.waitFor({state:'detached'});
    assert.equal(await field.inputValue(),text);
    assert.equal(await page.evaluate(()=>window.copiedText),text);
    assert.equal(await skip.innerText(),'ورود به والوروست');
  }
  await skip.click();
  await page.locator('main').waitFor();
  assert.equal(await page.evaluate(key => localStorage.getItem(key), seen), '1');
}

(async () => {
  const browser = await chromium.launch({executablePath, headless:true});
  try {
    const context = await browser.newContext({locale:'fa-IR', reducedMotion:'no-preference'});
    let visits=0;
    await context.route('https://www.goftino.com/**',route=>{
      assert.equal(route.request().url(),chat);
      assert.equal(route.request().method(),'GET');
      visits++;
      return route.fulfill({contentType:'text/html',body:'<p>Simulated chat</p>'});
    });
    const page = await context.newPage();
    await page.setViewportSize({width:360,height:720});
    page.setDefaultTimeout(6000);
    await page.goto(url);
    if (process.env.KAIROS_EXPECTED_BUILD) {
      assert.equal(await page.locator('meta[name=kairos-build]').getAttribute('content'), process.env.KAIROS_EXPECTED_BUILD);
    }
    await finishIntro(page);
    assert.equal(visits,0);
    await page.reload();
    await page.locator('main').waitFor();
    assert.equal(await page.locator('.vr-welcome,iframe').count(),0);
    console.log('PASS first visit: all five slides, logo, animation and entry');
    await page.waitForFunction(() => !!navigator.serviceWorker.controller);

    // Simulate a first launch in a browser where the worker already controls the app.
    await page.evaluate(key => localStorage.removeItem(key), seen);
    await page.reload();
    await finishIntro(page,'later');
    assert.equal(visits,1);
    console.log('PASS all slides with an active service worker');

    await page.goto(new URL('?intro=1', url).href);
    await finishIntro(page,'custom');
    assert.equal(visits,2);
    console.log('PASS explicit replay with the seen flag already stored');

    await page.evaluate(key => localStorage.removeItem(key), seen);
    await context.setOffline(true);
    await page.goto(url);
    await finishIntro(page,'offline');
    assert.equal(visits,2);
    console.log('PASS cached introduction and entry with the network off');
  } finally {
    await browser.close();
  }
})().catch(error => { console.error(error); process.exitCode=1; });
