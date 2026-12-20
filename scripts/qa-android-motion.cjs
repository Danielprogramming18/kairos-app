const assert = require('node:assert/strict');
const path = require('node:path');
const {pathToFileURL} = require('node:url');

// Exercise the actual offline IIFE from file:, with and without the native hint.
// This covers the packaged web code, not Android's Java host or its GPU driver.
module.exports = async function checkAndroidMotion(browser) {
  const {build} = await import('vite');
  await build({mode:'android',logLevel:'error'});
  const file=pathToFileURL(path.resolve('build/android/index.html')).href;
  const context=await browser.newContext({viewport:{width:360,height:720},offline:true});
  const page=await context.newPage();
  const errors=[],network=[];
  page.setDefaultTimeout(7500);
  page.on('pageerror',e=>errors.push(String(e)));
  page.on('request',req=>{if(/^https?:/.test(req.url()))network.push(req.url());});
  await page.addInitScript(()=>{
    Object.defineProperties(navigator,{hardwareConcurrency:{value:8},deviceMemory:{value:undefined}});
    localStorage.setItem('kairos_onboarding_seen_version','1');
  });
  const scene=page.locator('.valorost-scene');
  const media=page.locator('.vr-scene-motion');
  const visit=async (tier,expected)=>{
    await page.goto(file+(tier?'?motionTier='+tier:'')+'#/today');
    await scene.waitFor();
    assert.equal(await page.locator('.valorost-app').getAttribute('data-quality'),expected);
    if(expected==='still')assert.equal(await media.count(),0);
    else await page.locator('.vr-scene-motion[data-state=playing][data-quality='+expected+']').waitFor();
  };
  try {
    await visit('still','still');
    await visit('lite','lite');
    assert.ok(await media.evaluate(c=>c.width*c.height<=88000));
    await visit('full','full');
    await visit('','lite');
    await page.goto(file+'#/settings?section=appearance');
    const select=page.getByLabel('کیفیت انیمیشن‌ها',{exact:true});
    await select.selectOption('still');
    await page.reload();
    assert.equal(await select.inputValue(),'still');
    assert.equal(await media.count(),0);
    await select.selectOption('lite');
    await page.locator('.vr-scene-option:has([data-landscape=ocean])').click();
    await page.goto(file+'#/today');
    await page.waitForFunction(()=>document.querySelector('video.vr-scene-motion')?.videoWidth===448);
    await page.goto(file+'#/focus');
    await page.getByTestId('focus-timer-clock').waitFor();
    assert.equal(await media.count(),0);
    assert.deepEqual(network,[]);
    assert.deepEqual(errors,[]);
    console.log('PASS Android file bundle offline, all startup tiers, manual preference, compact surf and plain focus');
  } finally {await context.close();}
};
