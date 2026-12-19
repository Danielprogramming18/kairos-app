const assert = require('node:assert/strict');

module.exports = async function checkKeyboard(browser,base) {
  const context=await browser.newContext({viewport:{width:390,height:844},isMobile:true,hasTouch:true,locale:'fa-IR'});
  try {
    await context.addInitScript(()=>localStorage.setItem('kairos_onboarding_seen_version','1'));
    const page=await context.newPage();
    page.setDefaultTimeout(7500);
    // Headless Chrome has no software keyboard. Pan and shrink just the visual
    // viewport as a keyboard overlay does, leaving the layout viewport intact.
    const viewport=(height,top=0)=>page.evaluate(async ([height,top])=>{
      Object.defineProperties(visualViewport,{
        height:{configurable:true,value:height},
        offsetTop:{configurable:true,value:top}
      });
      visualViewport.dispatchEvent(new Event('resize'));
      await new Promise(resolve=>requestAnimationFrame(()=>requestAnimationFrame(resolve)));
    },[height,top]);
    const readable=async field=>{
      const size=await field.evaluate(el=>parseFloat(getComputedStyle(el).fontSize));
      assert.ok(size>=16,'Mobile field too small: '+size);
    };
    const visible=async (locator,top,bottom)=>{
      const b=await locator.boundingBox();
      assert.ok(b && b.y>=top-1 && b.y+b.height<=bottom+1,locator+' '+JSON.stringify(b));
    };
    await page.goto(base+'#/today');
    await page.locator('.valorost-home').waitFor();
    assert.doesNotMatch(await page.locator('meta[name=viewport]').getAttribute('content'),/maximum-scale|user-scalable\s*=\s*no/i);
    const quick=page.locator('.vr-today input[aria-label="ثبت سریع کار جدید"]');
    await readable(quick);
    const playing=page.locator('canvas.vr-scene-motion[data-state=playing]');
    await playing.waitFor();
    const geometry=()=>page.evaluate(()=>[innerWidth,document.documentElement.clientWidth,scrollY]);
    const original=await geometry();
    await page.locator('.valorost-mobile-nav .valorost-nav-add').click();
    const title=page.locator('#task-modal-title-input');
    await title.fill('پیگیری');
    await page.locator('canvas.vr-scene-motion[data-state=paused]').waitFor();
    await readable(title);
    await viewport(350,42);
    for(const field of [title,page.locator('.kte-save'),page.locator('.kte-header')])await visible(field,42,392);
    await viewport(844);
    await page.getByRole('button',{name:'اولویت عددی',exact:true}).click();
    await page.locator('#task-editor-priority').click();
    const picker=page.locator('dialog.vr-picker[open]');
    const search=picker.locator('input[type=search]');
    await search.waitFor();
    assert.equal(await search.evaluate(el=>el===document.activeElement),false);
    await search.focus();
    await readable(search);
    await viewport(315,20);
    for(const item of [picker,search,picker.locator('.vr-options')])await visible(item,20,335);
    await picker.locator('header button').click();
    await viewport(844);
    await page.locator('.kte-save').click();
    await title.waitFor({state:'hidden'});
    await playing.waitFor();
    assert.deepEqual(await geometry(),original);
    await page.setViewportSize({width:320,height:640});
    await viewport(640);
    await page.goto(base+'#/tasks');
    await page.locator('.vr-list-switch').click();
    await page.getByRole('button',{name:'ساخت فهرست جدید'}).click();
    const name=page.locator('.vr-list-editor input').first();
    await name.fill('مطالعه');
    await readable(name);
    await viewport(282);
    await visible(page.locator('.vr-list-dialog[open]'),0,282);
    await visible(name,0,282);
    await viewport(640);
    await page.getByRole('button',{name:'بستن فهرست‌ها'}).click();
    assert.equal(await page.evaluate(()=>document.documentElement.clientWidth),320);
    console.log('PASS mobile keyboard simulation, picker focus, list and task sizing, pause and resume');
  } finally {await context.close();}
};
