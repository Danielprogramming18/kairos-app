const assert = require('node:assert/strict');

module.exports = async function checkSceneMotion(page, base) {
  const settings = base + '#/settings?section=appearance';
  const client = await page.context().newCDPSession(page);
  const motion = page.locator('.vr-scene-motion');
  const mode = page.getByLabel('کیفیت انیمیشن‌ها', {exact:true});
  const ready = surface => page.waitForFunction(surface=>{
    const canvas = document.querySelector('.vr-scene-motion');
    return canvas && canvas.dataset.surface === surface && canvas.dataset.state==='playing' &&
      (canvas instanceof HTMLVideoElement ? canvas.videoWidth>0 && !canvas.paused : canvas.width>0);
  },surface,{timeout:6000});
  const plainFocus=async ()=>{
    await page.getByTestId('focus-timer-clock').waitFor();
    assert.equal(await page.locator('.valorost-scene,.vr-scene-motion,.valorost-landscape').count(),0);
    for(const selector of ['.valorost-app','.vr-focus-clean','.vr-tick-timer']){
      assert.equal(await page.locator(selector).evaluate(el=>getComputedStyle(el).backgroundImage),'none');
    }
  };
  const surfPlaying=async ()=>{
    const info=await motion.evaluate(async v=>{
      if(!(v instanceof HTMLVideoElement))return null;
      const frame=document.createElement('canvas');
      frame.width=180;
      frame.height=60;
      const c=frame.getContext('2d',{willReadFrequently:true});
      const sample=()=>{
        // Sample only the foreground surf, away from the sky and sun.
        c.drawImage(v,v.videoWidth*.18,v.videoHeight*.54,v.videoWidth*.45,v.videoHeight*.32,0,0,180,60);
        return c.getImageData(0,0,180,60).data;
      };
      const before=sample(),start=v.currentTime;
      await new Promise(resolve=>setTimeout(resolve,750));
      const after=sample();
      let delta=0;
      for(let i=0;i<before.length;i++)delta+=Math.abs(before[i]-after[i]);
      return {delta:delta/before.length,playing:v.currentTime!==start && !v.paused,
        inline:v.muted && v.loop && v.playsInline,opaque:getComputedStyle(v).opacity==='1'};
    });
    console.log('SURF 4x',JSON.stringify(info));
    assert.ok(info && info.playing && info.inline && info.opaque && info.delta>2);
  };
  try {
    await page.setViewportSize({width:360,height:640});
    // A repeatable CPU stress test, not a substitute for physical Android/iOS profiling.
    await client.send('Emulation.setCPUThrottlingRate',{rate:4});
    for (const theme of ['light','dark']) {
      await page.goto(settings);
      await page.getByTestId('settings-theme-option-'+theme).click();
      for(const scene of ['forest','mountain','ocean']){
        await page.goto(settings);
        await page.locator('.vr-scene-option:has([data-landscape='+scene+'])').click();
        await ready('preview');
        assert.equal(await motion.count(),1);
        await page.goto(base+'#/today');
        await ready('home');
        assert.equal(await motion.getAttribute('data-period'),theme==='dark'?'night':'day');
        assert.equal(await motion.evaluate(c=>c.parentElement.dataset.landscape),scene);
        if(scene==='ocean'){
          await surfPlaying();
          await page.goto(base+'#/focus');
          await plainFocus();
          continue;
        }
        const info=await motion.evaluate(async canvas=>{
          const before=canvas.toDataURL();
          const ctx=canvas.getContext('2d');
          const start=performance.now();
          let count=0,glints=0;
          const draw=ctx.drawImage;
          ctx.drawImage=function(tile,x,y,w,h){
            if(w>=28 && Math.abs(x+w/2-493)<.01 && Math.abs(y+h/2-362)<2)glints++;
            return draw.apply(this,arguments);
          };
          const clear=ctx.clearRect;
          ctx.clearRect=function(...args){count++;return clear.apply(this,args);};
          await new Promise(resolve=>setTimeout(resolve,1100));
          delete ctx.clearRect;
          delete ctx.drawImage;
          const fps=Math.round(count*10000/(performance.now()-start))/10;
          const changed=canvas.toDataURL()!==before;
          return {fps,changed,glints,pixels:canvas.width*canvas.height};
        });
        console.log('SCENE 4x',theme,scene,JSON.stringify(info));
        if(scene==='mountain')assert.equal(info.glints>0,theme==='light');
        assert.ok(info.changed && info.pixels>0 && info.pixels<=320000);
        await page.goto(base+'#/focus');
        await plainFocus();
      }
    }
    await client.send('Emulation.setCPUThrottlingRate',{rate:1});
    await page.goto(base+'#/today');
    await ready('home');
    const toggle=page.locator('.vr-theme-toggle');
    const flip=async period=>{
      assert.equal(await toggle.count(),1);
      await toggle.click();
      await page.waitForFunction(dark=>document.documentElement.classList.contains('dark')===dark,period==='night');
      if(await page.locator('.vr-focus-clean').count())await plainFocus();
      else await page.waitForSelector('.vr-scene-motion[data-state=playing][data-period='+period+']');
    };
    await flip('day');
    await page.goto(base+'#/focus');
    await plainFocus();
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
    await page.waitForFunction(()=>{
      const video=document.querySelector('video.vr-scene-motion');
      return video?.paused && video.dataset.state==='still' && getComputedStyle(video).display==='none';
    });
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
    await page.goto(base+'#/today');
    await ready('home');
    await page.emulateMedia({reducedMotion:'reduce'});
    await page.waitForFunction(()=>document.querySelector('canvas.vr-scene-motion')?.width===0);
    await page.emulateMedia({reducedMotion:'no-preference'});
    await ready('home');
    console.log('PASS scene motion, settings, scrolling, plain focus and reduced motion');
  } finally {
    await client.send('Emulation.setCPUThrottlingRate',{rate:1});
    await client.detach();
    await page.setViewportSize({width:390,height:844});
  }
};
