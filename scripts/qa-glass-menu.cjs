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
  await checkPlanningFlow(page,base);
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

async function checkPlanningFlow(page,base) {
 const nav=page.locator('.valorost-mobile-nav');
 const add=()=>nav.locator('.valorost-nav-add').click();
 const button=name=>page.getByRole('button',{name,exact:true});
 const title=page.locator('#task-modal-title-input');
 const save=async name=>{
   await title.fill(name);
   await button('ذخیرهٔ کار').click();
   await title.waitFor({state:'hidden'});
 };
 const percent=async (value,fraction=value/100)=>{
   await page.locator('.vr-elevation strong').and(page.getByText(value+'%',{exact:true})).waitFor();
   assert.equal(Number(await page.locator('.vr-lit').getAttribute('stroke-dashoffset')),1-fraction);
 };
 await page.goto(base+'#/today');
 await page.locator('.valorost-home').waitFor();
 assert.deepEqual(await nav.locator('.valorost-nav-side').evaluateAll(sides=>sides.map(s=>s.children.length)),[3,3]);
 await page.goto(base+'#/projects');
 await page.locator('.vr-journey').waitFor();
 await add();
 await button('پروژهٔ جدید').click();
 await page.getByLabel('نام پروژه',{exact:true}).fill('مسیر یادگیری');
 await button('ساخت پروژه').click();
 await page.locator('.vr-journey h3').filter({hasText:'مسیر یادگیری'}).waitFor();
 for(const task of ['مقدمه','تمرین']){
   await add();
   await button('کار در همین پروژه').click();
   if(task==='مقدمه'){
     await page.locator('#task-editor-date').click();
     const mini=page.locator('dialog.vr-mini');
     await mini.getByLabel('ماه بعد',{exact:true}).click();
     await mini.getByRole('button',{name:'امروز',exact:true}).click();
     await button('ماتریس').click();
     await page.getByLabel('اهمیت و فوریت').selectOption('2');
   }
   await save(task);
   await page.getByLabel('انجام '+task,{exact:true}).waitFor();
 }
 await percent(0);
 await page.getByLabel('انجام تمرین',{exact:true}).click();
 await percent(50);
 await page.getByLabel('انجام مقدمه',{exact:true}).click();
 await percent(100);
 await page.getByLabel('انجام مقدمه',{exact:true}).click();
 await percent(50);
 await add();
 await button('کار در همین پروژه').click();
 await save('مرور درس');
 await percent(33.33,1/3);
 await page.getByLabel('انجام مرور درس',{exact:true}).click();
 await percent(66.67,2/3);
 await page.reload();
 await percent(66.67,2/3);
 await add();
 await button('افزودن زیرپروژه').click();
 await page.getByLabel('نام زیرپروژه',{exact:true}).fill('درس دوم');
 await button('ساخت زیرپروژه').click();
 await page.locator('.vr-journey h3').filter({hasText:'درس دوم'}).waitFor();
 await page.goto(base+'#/tasks?view=priorities');
 await page.locator('.quadrant-1').click();
 await page.locator('.valorost-matrix-list').getByText('مقدمه').waitFor();
 await button('افزودن کار در ماتریس').click();
 await title.waitFor();
 await page.waitForSelector('select[aria-label="اهمیت و فوریت"]');
 assert.equal(await page.getByLabel('اهمیت و فوریت').inputValue(),'2');
 await button('بستن پنجره').click();
 await page.goto(base+'#/calendar');
 await page.locator('.vr-calendar').waitFor();
 for(const width of [320,390,428,1280]){
   await page.setViewportSize({width,height:844});
   assert.equal(await page.evaluate(()=>document.documentElement.scrollWidth>innerWidth),false);
 }
 await page.goto(base+'#/insights');
 await page.locator('.vr-analytics summary').click();
 await page.locator('.vr-analytics .vr-more').waitFor();
 await page.setViewportSize({width:390,height:844});
 console.log('PASS home layout, Jalali date picker, project tasks, reversible 0/50/100% trail, subproject, explicit matrix choice, calendar and weekly report');
}
