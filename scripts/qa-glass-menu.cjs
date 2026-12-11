const {chromium}=require('playwright');
const assert=require('node:assert/strict');
const fs=require('node:fs');
(async()=>{
 const browser=await chromium.launch({headless:true,executablePath:process.env.KAIROS_CHROME_PATH||'C:/Program Files/Google/Chrome/Application/chrome.exe'});
 try {
  const context=await browser.newContext({viewport:{width:390,height:844},locale:'fa-IR'});
  await context.addInitScript(()=>localStorage.setItem('kairos_onboarding_seen_version','1'));
  const page=await context.newPage(); const errors=[];page.on('pageerror',e=>errors.push(String(e)));
  const base=process.env.KAIROS_QA_URL||'http://127.0.0.1:4192/';
  fs.mkdirSync('qa-output',{recursive:true});
  await page.goto(base);
  await page.locator('.valorost-home').waitFor();
  await page.locator('.valorost-mobile-nav').getByRole('button',{name:'افزودن کار'}).click();
  await page.getByRole('dialog').getByLabel('عنوان کار *',{exact:true}).fill('کار آزمایشی');
  await page.getByRole('button',{name:'ذخیرهٔ کار',exact:true}).click();
  await page.getByRole('dialog').waitFor({state:'hidden'});
  for(const mode of ['light','dark']){
   await page.goto(base+'#/more');await page.locator('.vr-menu-row').first().waitFor();
   await page.getByTestId('header-theme-trigger').click();await page.getByTestId('header-theme-option-'+mode).click();
   const text=await page.locator('.vr-menu').innerText();
   for(const removed of ['شاخص‌ها','ظرفیت','قالب‌های کار']) assert.ok(!text.includes(removed));
   await page.waitForTimeout(1000);
   await page.screenshot({path:`qa-output/menu-${mode}.png`,fullPage:true});
   await page.getByLabel('جست‌وجوی بخش‌ها').fill('ماتریس');
   assert.equal(await page.locator('.vr-menu-row').count(),1);
   await page.locator('.vr-menu-row').click();await page.locator('.valorost-matrix').waitFor();
   assert.equal(await page.locator('.valorost-quadrant').count(),4);
   for(const title of ['مهم و فوری','مهم و غیرفوری','فوری و غیرمهم','غیرمهم و غیرفوری']) assert.ok((await page.locator('.valorost-matrix').innerText()).includes(title));
  }
  for(const route of ['capacity','tracking']){
   await page.goto(base+'#/'+route);await page.locator('.vr-menu').waitFor();
  }
  await page.goto(base+'#/projects');await page.locator('.kp').waitFor();
  assert.equal(await page.locator('#project-templates').count(),0);
  await page.goto(base+'#/customize');await page.locator('.km-menu-row').first().waitFor();
  await page.locator('.km-menu-row summary').first().click();
  await page.locator('.km-menu-row[open] select').selectOption('more');
  await page.reload();await page.locator('.km-menu-row').first().waitFor();
  await page.goto(base+'#/habits');await page.getByRole('button',{name:'افزودن عادت جدید',exact:true}).click();
  await page.getByRole('button',{name:'نوشیدن آب',exact:true}).click();
  const dialog=page.getByRole('dialog');
  await dialog.locator('input[type=text]').first().fill('آب روزانه');
  await page.getByRole('button',{name:'ذخیرهٔ عادت',exact:true}).click();await dialog.waitFor({state:'hidden'});
  await page.reload();await page.getByText('آب روزانه',{exact:true}).first().waitFor();
  assert.ok(!(await page.locator('main').innerText()).includes('💧'));
  assert.ok(await page.locator('main svg.lucide-droplets').count()>0);
  for(const width of [320,390,1280]){
   await page.setViewportSize({width,height:844});await page.goto(base+'#/more');await page.locator('.vr-menu').waitFor();
   assert.equal(await page.evaluate(()=>document.documentElement.scrollWidth>innerWidth),false);
   for(const b of await page.locator('.vr-menu-row').all()) assert.ok((await b.boundingBox()).height>=44);
  }
  assert.deepEqual(errors,[]);
  console.log('PASS menu search/navigation, retired routes, templates removal, customization save, habit icon save/reload, responsive touch targets, both themes');
 } finally {await browser.close();}
})().catch(e=>{console.error(e);process.exit(1)});
