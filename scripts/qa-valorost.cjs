const {chromium}=require('playwright');
const assert=require('node:assert/strict');
const fs=require('node:fs');
const base=process.env.KAIROS_QA_URL||'http://127.0.0.1:4186/';
(async()=>{
 const browser=await chromium.launch({headless:true,executablePath:process.env.KAIROS_CHROME_PATH||'C:/Program Files/Google/Chrome/Application/chrome.exe'});
 const errors=[];fs.mkdirSync('qa-output',{recursive:true});
 try{
  const context=await browser.newContext({viewport:{width:390,height:844},locale:'fa-IR',timezoneId:'Asia/Tehran'});
  await context.addInitScript(()=>localStorage.setItem('kairos_onboarding_seen_version','1'));
  const page=await context.newPage();page.on('pageerror',e=>errors.push(String(e)));page.setDefaultTimeout(10000);
  await page.goto(base+'#/today');await page.locator('main').waitFor();
  await page.getByRole('button',{name:'افزودن کار',exact:true}).click();
  await page.getByLabel('عنوان کار *',{exact:true}).fill('آزمون اتصال فرانت');
  await page.getByRole('button',{name:'ذخیرهٔ کار',exact:true}).click();
  await page.locator('[role=dialog]').waitFor({state:'hidden'});
  assert.match(await page.locator('.valorost-progress').innerText(),/1/);
  await page.reload();await page.locator('.valorost-home').waitFor();
  await page.waitForFunction(()=>document.querySelector('.valorost-progress')?.textContent.includes('1'));
  assert.match(await page.locator('.valorost-progress').innerText(),/1/);
  await page.getByRole('button',{name:'شروع تمرکز',exact:true}).click();
  const before=await page.locator('.valorost-clock-pill').innerText();
  await page.getByRole('button',{name:'رفتن به حالت شب'}).click();
  await page.waitForTimeout(1000);
  assert.equal(await page.locator('.valorost-play').getAttribute('aria-label'),'توقف موقت تمرکز');
  assert.equal(await page.locator('.valorost-landscape.valorost-dusk').evaluate(e=>getComputedStyle(e).opacity),'1');
  await page.screenshot({path:'qa-output/home-dark.png'});
  await page.getByRole('button',{name:'رفتن به حالت روز'}).click();
  await page.waitForTimeout(1000);await page.screenshot({path:'qa-output/home-light.png'});
  assert.notEqual(await page.locator('.valorost-clock-pill').innerText(),before);
  await page.getByRole('button',{name:'اولویت‌ها',exact:true}).click();await page.locator('.valorost-matrix').waitFor();
  assert.match(await page.locator('.valorost-matrix').innerText(),/1/);
  await page.goto(base+'#/focus');await page.getByTestId('focus-timer-clock').waitFor();
  await page.getByTestId('focus-timer-play-pause').click();
  await page.screenshot({path:'qa-output/focus-light.png'});
  console.log('PASS real task save/reload, home progress, live timer continuity through theme and navigation, priority matrix');
  for(const width of [320,390,1280]){
   await page.setViewportSize({width,height:900});
   for(const route of ['today','tasks','projects','calendar','habits','focus','notes','events','tracking','capacity','planner','insights','settings','more','customize']){
    await page.goto(base+'#/'+route);await page.locator('main').waitFor();
    const overflow=await page.evaluate(()=>document.documentElement.scrollWidth>innerWidth+2);
    assert.equal(overflow,false,`horizontal overflow ${route} at ${width}`);
   }
  }
  console.log('PASS 15 routes at 320, 390 and 1280 widths');
  await page.setViewportSize({width:390,height:844});
  await page.goto(base+'#/projects');
  await page.locator('.valorost-mobile-nav .valorost-nav-add').click();
  await page.getByRole('button',{name:'پروژهٔ جدید',exact:true}).click();
  await page.getByLabel('نام پروژه',{exact:true}).fill('پروژه آزمایشی');
  await page.getByRole('button',{name:'ساخت پروژه',exact:true}).click();
  await page.locator('.vr-journey h3').filter({hasText:'پروژه آزمایشی'}).waitFor();
  await page.screenshot({path:'qa-output/projects-light.png'});
  await page.goto(base+'#/habits');await page.screenshot({path:'qa-output/habits-light.png'});
  await context.close();assert.deepEqual(errors,[]);console.log('PASS project creation, no browser exceptions');
 }finally{await browser.close();}
})().catch(e=>{console.error(e);process.exit(1)});
