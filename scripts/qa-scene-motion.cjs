const assert = require('node:assert/strict');

module.exports = async function checkSceneMotion(page, base) {
  const settings = base + '#/settings?section=appearance';
  const client = await page.context().newCDPSession(page);
  const motion = page.locator('.vr-scene-motion');
  const mode = page.getByLabel('حرکت منظره', {exact:true});
  const ready = surface => page.waitForFunction(surface=>{
    const canvas = document.querySelector('.vr-scene-motion');
    return canvas && canvas.dataset.surface === surface && canvas.dataset.state==='playing' && canvas.width>0;
  },surface,{timeout:6000});
  try {
    await page.setViewportSize({width:360,height:640});
    // A repeatable CPU stress test, not a substitute for physical Android/iOS profiling.
    await client.send('Emulation.setCPUThrottlingRate',{rate:4});
    for (const theme of ['light','dark']) {
      await page.goto(settings);
      await page.getByTestId('settings-theme-option-'+theme).click();
      for(const scene of ['forest','mountain','moon','ocean']){
        await page.goto(settings);
        await page.locator('.vr-scene-option:has([data-landscape='+scene+'])').click();
        await ready('preview');
        assert.equal(await motion.count(),1);
        await page.goto(base+'#/today');
        await ready('home');
        assert.equal(await motion.getAttribute('data-period'),theme==='dark'?'night':'day');
        assert.equal(await motion.evaluate(c=>c.parentElement.dataset.landscape),scene);
        const info=await motion.evaluate(async canvas=>{
          const before=canvas.toDataURL();
          const ctx=canvas.getContext('2d');
          const start=performance.now();
          let count=0;
          const clear=ctx.clearRect;
          ctx.clearRect=function(...args){count++;return clear.apply(this,args);};
          await new Promise(resolve=>setTimeout(resolve,1100));
          delete ctx.clearRect;
          const fps=Math.round(count*10000/(performance.now()-start))/10;
          const changed=canvas.toDataURL()!==before;
          return {fps,changed,pixels:canvas.width*canvas.height};
        });
        console.log('SCENE 4x',theme,scene,JSON.stringify(info));
        assert.ok(info.changed && info.pixels>0 && info.pixels<=320000);
        await page.goto(base+'#/focus');
        await ready('focus');
        assert.ok(await motion.evaluate(async c=>{
          const opacity=Number(getComputedStyle(c).opacity);
          const frame=c.toDataURL();
          await new Promise(resolve=>setTimeout(resolve,400));
          return c.width*c.height<=320000 && opacity>=.7 && opacity<1 && frame!==c.toDataURL();
        }));
      }
    }
    await client.send('Emulation.setCPUThrottlingRate',{rate:1});
    await page.goto(base+'#/today');
    await ready('home');
    const toggle=page.locator('.vr-theme-toggle');
    const flip=async period=>{
      assert.equal(await toggle.count(),1);
      await toggle.click();
      await page.waitForSelector('.vr-scene-motion[data-state=playing][data-period='+period+']');
      assert.equal(await page.evaluate(()=>document.documentElement.classList.contains('dark')),period==='night');
    };
    await flip('day');
    await page.goto(base+'#/focus');
    await ready('focus');
    const clock=page.getByTestId('focus-timer-clock');
    const before=await clock.innerText();
    await flip('night');
    assert.equal(await clock.innerText(),before);
    const play=page.getByTestId('focus-timer-play-pause');
    await play.click();
    await page.waitForFunction(before=>document.querySelector('[data-testid=focus-timer-clock]').textContent!==before,before);
    await flip('day');
    assert.match(await play.innerText(),/توقف موقت/);
    await play.click();
    assert.notEqual(await clock.innerText(),before);
    await flip('night');
    await page.goto(base+'#/today');
    await ready('home');
    await flip('day');
    await page.reload();
    await ready('home');
    assert.equal(await motion.getAttribute('data-period'),'day');
    await flip('night');
    await page.evaluate(()=>window.scrollTo(0,40));
    await page.waitForSelector('.vr-scene-motion[data-state=paused]',{timeout:2000});
    await ready('home');
    await page.emulateMedia({reducedMotion:'reduce'});
    await page.waitForFunction(()=>document.querySelector('.vr-scene-motion')?.width===0);
    await page.emulateMedia({reducedMotion:'no-preference'});
    await ready('home');
    await page.goto(settings);
    await mode.selectOption('still');
    await page.reload();
    await mode.waitFor();
    assert.equal(await mode.inputValue(),'still');
    await page.goto(base+'#/today');
    await page.locator('.valorost-scene').waitFor();
    assert.equal(await motion.count(),0);
    await page.goto(settings);
    await mode.selectOption('dynamic');
    await page.goto(base+'#/today');
    await ready('home');
    await page.goto(settings);
    await page.getByRole('button',{name:'پیش‌فرض',exact:true}).click();
    assert.equal(await mode.inputValue(),'auto');
    console.log('PASS scene motion, settings, scrolling, focus and reduced motion');
  } finally {
    await client.send('Emulation.setCPUThrottlingRate',{rate:1});
    await client.detach();
    await page.setViewportSize({width:390,height:844});
  }
};
