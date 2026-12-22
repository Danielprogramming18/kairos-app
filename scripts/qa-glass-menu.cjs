const {chromium}=require('playwright');
const assert=require('node:assert/strict');
const fs=require('node:fs');
(async()=>{
 const browser=await chromium.launch({headless:true,executablePath:process.env.KAIROS_CHROME_PATH||'C:/Program Files/Google/Chrome/Application/chrome.exe'});
 try {
  const context=await browser.newContext({viewport:{width:390,height:844},locale:'fa-IR'});
  // Pin a fast profile for full-motion assertions independent of the CI runner.
  await context.addInitScript(()=>{Object.defineProperties(navigator,{hardwareConcurrency:{value:8,configurable:true},deviceMemory:{value:8,configurable:true}});});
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
   await page.goto(base+'#/settings?section=appearance');await page.getByTestId('settings-theme-option-'+mode).click();
   await page.goto(base+'#/more');await page.locator('.vr-menu-row').first().waitFor();
   await checkMobileMenu(page, mode);
   const text=await page.locator('.vr-menu').innerText();
   for(const removed of ['شاخص‌ها','ظرفیت','قالب‌های کار']) assert.ok(!text.includes(removed));
   await page.waitForTimeout(1000);
   await page.screenshot({path:`qa-output/menu-${mode}.png`,fullPage:true});
   assert.equal(await page.getByLabel('جست‌وجوی بخش‌ها').count(),0);
   await page.locator('.vr-menu-row').filter({hasText:'ماتریس اولویت‌ها'}).click();await page.locator('.valorost-matrix').waitFor();
   assert.equal(await page.locator('.valorost-quadrant').count(),4);
   for(const title of ['مهم و فوری','مهم و غیرفوری','فوری و غیرمهم','غیرمهم و غیرفوری']) assert.ok((await page.locator('.valorost-matrix').innerText()).includes(title));
  }
  await checkSupport(page,base);
  for(const route of ['capacity','tracking']){
   await page.goto(base+'#/'+route);await page.locator('.vr-menu').waitFor();
  }
  await page.goto(base+'#/projects');await page.locator('.kp').waitFor();
  assert.equal(await page.locator('#project-templates').count(),0);
  await checkPlanningFlow(page,base);
  await checkMobilePages(page,base);
  await checkReleaseTools(page,base);
  await checkPersonalListsAndAppearance(page,base);
  await require('./qa-keyboard.cjs')(browser,base);
  await checkNightScenes(page,base);
  await require('./qa-scene-motion.cjs')(page,base);
  await require('./qa-android-motion.cjs')(browser);
  await checkCleanViews(page,base);
  await page.goto(base+'#/customize');await page.locator('.km-menu-row').first().waitFor();
  await checkMenuRows(page);
  await page.locator('.km-menu-row summary').first().click();
  await page.locator('.km-menu-row[open] select').selectOption('more');
  await page.locator('.km-menu-row[open]').waitFor({state:'hidden'});
  await page.reload();await page.locator('.km-menu-row').first().waitFor();
  await checkNav(page);
  assert.ok(!(await page.locator('.valorost-mobile-nav .vr-mobile-item').allTextContents()).includes('امروز'));
  await page.goto(base+'#/habits');await page.getByRole('button',{name:'افزودن عادت',exact:true}).click();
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
   await page.waitForFunction(ratio=>{
     const trail=document.querySelector('.vr-lit');
     return trail&&Number(trail.getAttribute('stroke-dashoffset'))===1-ratio;
   },fraction,{timeout:6000});
   if(fraction===1) await page.locator('.vr-summit').waitFor({state:'attached',timeout:3000});
   await checkClimber(page);
   assert.equal(await page.locator('.vr-summit').count(),fraction===1?1:0);
 };
 await page.goto(base+'#/today');
 await page.locator('.valorost-home').waitFor();
 assert.deepEqual(await nav.locator('.valorost-nav-side').evaluateAll(sides=>sides.map(s=>s.children.length)),[3,3]);
 await page.goto(base+'#/projects');
 await page.locator('.valorost-project-overview .vr-project-empty').waitFor();
 assert.equal(await page.locator('.vr-journey').count(),0);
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
   await page.getByLabel('تکمیل کار '+task,{exact:true}).waitFor();
 }
 await percent(0);
 assert.equal(await page.locator('.vr-terrain polyline').count(),1,'no preview line ahead of the hiker');
 assert.equal(await page.locator('.vr-lit').getAttribute('opacity'),'0');
 await page.locator('.vr-project-sections .vr-task-row').filter({hasText:'تمرین'}).locator('.vr-task-toggle').click();
 await page.waitForFunction(()=>{
   const offset=Number(document.querySelector('.vr-lit').getAttribute('stroke-dashoffset'));
   return offset>.5&&offset<1;
 },null,{timeout:4000});
 await checkClimber(page);
 await percent(50);
 await page.locator('.vr-project-sections .vr-task-row').filter({hasText:'مقدمه'}).locator('.vr-task-toggle').click();
 // At the summit, the glove must descend to the handle before it rises.
 await page.waitForFunction(()=>{
   const line=document.querySelector('.vr-lit');
   if(line?.getAttribute('stroke-dashoffset')!=='0') return false;
   const climber=document.querySelector('.vr-climber').transform.baseVal.getItem(0).matrix;
   const hand=document.querySelector('.vr-glove').getPointAtLength(0).matrixTransform(climber);
   const flag=document.querySelector('.vr-pennant').transform.baseVal.getItem(0).matrix;
   return flag.f>34&&Math.hypot(flag.e-hand.x,flag.f-hand.y)<.2;
 },null,{timeout:6000});
 await page.waitForFunction(()=>{
   const flag=document.querySelector('.vr-pennant').transform.baseVal.getItem(0).matrix;
   return flag.f<32&&flag.f>0;
 },null,{timeout:3000});
 await percent(100);
 await page.locator('.vr-project-sections .vr-task-row').filter({hasText:'مقدمه'}).locator('.vr-task-toggle').click();
 await percent(50);
 await add();
 await button('کار در همین پروژه').click();
 await save('مرور درس');
 await percent(33,1/3);
 await page.locator('.vr-project-sections .vr-task-row').filter({hasText:'مرور درس'}).locator('.vr-task-toggle').click();
 await percent(67,2/3);
 await page.emulateMedia({reducedMotion:'reduce'});
 await page.reload();
 await percent(67,2/3);
 await page.locator('.vr-project-sections .vr-task-row').first().waitFor();
 await page.locator('.vr-project-sections .vr-task-row').filter({hasText:'مرور درس'}).locator('.vr-task-toggle').click();
 await page.locator('.vr-elevation strong').and(page.getByText('33%',{exact:true})).waitFor();
 assert.equal(Number(await page.locator('.vr-lit').getAttribute('stroke-dashoffset')),1-1/3);
 await page.locator('.vr-project-sections .vr-task-row').filter({hasText:'مرور درس'}).locator('.vr-task-toggle').click();
 await percent(67,2/3);
 await page.locator('.vr-project-sections .vr-task-row').filter({hasText:'مقدمه'}).locator('.vr-task-toggle').click();
 await percent(100);
 await page.locator('.vr-project-sections .vr-task-row').filter({hasText:'مقدمه'}).locator('.vr-task-toggle').click();
 await percent(67,2/3);
 await page.emulateMedia({reducedMotion:'no-preference'});
 const projectRoute=page.url();
 await page.goto(base+'#/today');await page.locator('.valorost-home').waitFor();
 await page.goto(projectRoute);await page.locator('.vr-lit').waitFor({state:'attached'});
 assert.equal(Number(await page.locator('.vr-lit').getAttribute('stroke-dashoffset')),1-2/3,'re-entry starts at saved progress');
 await page.waitForTimeout(500);
 assert.equal(Number(await page.locator('.vr-lit').getAttribute('stroke-dashoffset')),1-2/3,'re-entry does not replay animation');
 assert.equal(await page.locator('.vr-project-sections > details').count(),0);
 await page.getByLabel('فیلتر کارهای پروژه').selectOption('pending');
 assert.equal(await page.locator('.vr-project-sections .vr-task-row').count(),1);
 await page.getByLabel('فیلتر کارهای پروژه').selectOption('all');
 console.log('PASS hydrated project re-entry and filters');
 console.log('PASS hidden untraveled path, exact distance, crouch, flag pickup, overhead lift, undo and reduced motion');
 await add();
 await button('افزودن زیرپروژه').click();
 await page.getByLabel('نام زیرپروژه',{exact:true}).fill('درس دوم');
 await button('ساخت زیرپروژه').click();
 await page.locator('.vr-journey h3').filter({hasText:'درس دوم'}).waitFor();
 assert.equal(await page.locator('.vr-journey').count(),1);
 await page.locator('.valorost-back').click();
 await page.locator('.vr-journey h3').filter({hasText:'مسیر یادگیری'}).waitFor();
 await page.locator('.valorost-back').click();
 await button('باز کردن پروژه مسیر یادگیری').waitFor();
 assert.equal(await page.locator('.vr-journey').count(),1);
 assert.equal(await page.locator('.valorost-project-summary,.valorost-project-list').count(),0);
 await page.goto(base+'#/tasks?view=priorities');
 await page.locator('.quadrant-1 .vr-quadrant-open').click();
 await page.locator('.vr-matrix-detail').getByText('مقدمه',{exact:true}).waitFor();
 assert.ok(page.url().includes('quadrant=2'));
 assert.equal(await page.locator('.vr-matrix-back').count(),0);
 assert.equal(await page.locator('.valorost-back').count(),1);
 assert.equal(await page.locator('.valorost-matrix').count(),0);
 await add();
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


async function checkNav(page) {
 const nav=page.locator('.valorost-mobile-nav');
 const sides=await nav.locator('.valorost-nav-side').evaluateAll(nodes=>nodes.map(el=>el.children.length));
 assert.deepEqual(sides,[3,3]);
 const offset=await nav.locator('.valorost-nav-add').evaluate(el=>{
   const rect=el.getBoundingClientRect();
   return Math.abs(rect.left+rect.width/2-innerWidth/2);
 });
 assert.ok(offset<=1,'center + is centered to within one pixel');
 return nav.locator('.vr-mobile-item').allTextContents();
}

async function checkMobileMenu(page,mode) {
 await checkNav(page);
 assert.equal(await page.locator('.valorost-header [aria-label="افزودن کار جدید"]').count(),0);
 assert.equal(await page.locator('.vr-menu-row small').count(),0);
 const heights=await page.locator('.vr-menu-row').evaluateAll(rows=>rows.map(el=>el.offsetHeight));
 assert.ok(heights.every(h=>h>=44&&h<=56));
 await page.getByRole('button',{name:'افزودن میان‌بر',exact:true}).click();
 const chooser=page.locator('dialog[open][aria-label="افزودن میان‌بر"]');
 await chooser.waitFor();
 assert.equal(await page.locator('#task-modal-title-input').count(),0);
 await chooser.getByRole('button',{name:'عادت‌ها',exact:true}).click();
 const replacement=page.getByRole('dialog',{name:'کدام میان‌بر جایگزین شود؟'});
 await replacement.getByRole('button',{name:'انصراف'}).click();
 await replacement.waitFor({state:'hidden'});
 console.log('PASS compact More rows and shortcut picker in '+mode);
}

async function checkSupport(page,base) {
 const url='https://www.goftino.com/c/Tb6bAt';
 const context=page.context();
 let visits=0;
 await context.route(url, route=>{
   visits++;
   assert.equal(route.request().headers().referer,undefined);
   return route.fulfill({contentType:'text/html',body:'<meta charset=utf-8><input placeholder="پیام آزمایشی">'});
 });
 try {
  for(const path of ['#/more','#/settings?section=help']){
   await page.goto(base+path);
   const button=page.getByRole('button',{name:'پشتیبانی و بازخورد',exact:true});
   await button.waitFor();
   const original=page.url();
   const before=visits;
   const panel=page.getByRole('dialog',{name:'پشتیبانی والوروست'});
   assert.equal(await panel.count(),0);
   await button.click();
   const field=panel.frameLocator('iframe').getByPlaceholder('پیام آزمایشی');
   await field.waitFor();
   assert.equal(visits,before+1);
   assert.equal(context.pages().length,1);
   assert.equal(page.url(),original);
   const box=await panel.boundingBox();
   assert.ok(box.width<=400 && box.y>0 && box.x>=0);
   await panel.getByRole('button',{name:'بارگذاری دوباره گفتگو'}).click();
   await field.waitFor();
   assert.equal(visits,before+2);
   await panel.getByRole('button',{name:'بستن گفتگو'}).click();
   await panel.waitFor({state:'detached'});
   assert.equal(page.url(),original);
  }
  await context.setOffline(true);
  await page.waitForFunction(()=>!navigator.onLine);
  await page.getByRole('button',{name:'پشتیبانی و بازخورد',exact:true}).click();
  await page.getByText('برای گفتگو به اینترنت وصل شو.').waitFor();
  assert.equal(await page.locator('.vr-chat iframe').count(),0);
  await page.keyboard.press('Escape');
  await page.locator('.vr-chat').waitFor({state:'detached'});
 } finally {await context.setOffline(false);await context.unroute(url);}
 console.log('PASS in-app support panel, retry, close and offline in More and Settings');
}

async function checkMenuRows(page) {
 for(const width of [320,390,428]) {
   await page.setViewportSize({width,height:844});
   await checkNav(page);
   const valid=await page.locator('.km-menu-row summary').evaluateAll(nodes=>nodes.every(row=>{
     const title=row.querySelector('span'), arrow=row.querySelector('.km-expand');
     return row.offsetHeight>=44 && row.offsetHeight<=56 && title.clientWidth>=100 &&
       title.scrollWidth<=title.clientWidth && arrow.getBoundingClientRect().width<=20;
   }));
   assert.ok(valid,'customization labels must fit on one horizontal row at '+width);
 }
 await page.setViewportSize({width:390,height:844});
 console.log('PASS single-line menu names at 320, 390 and 428 px');
}

async function checkMobilePages(page,base) {
 await page.setViewportSize({width:428,height:630});
 let labels;
 for(const [route,selector] of [['today','.valorost-home'],['focus','.vr-focus'],['projects','.vr-journey'],['calendar','.vr-calendar'],['more','.vr-menu'],['tasks','.vr-task-list .vr-task-row']]){
   await page.goto(base+'#/'+route);
   await page.locator(selector).first().waitFor();
   const current=await checkNav(page);
   if(!labels) labels=current;
   assert.deepEqual(current,labels,'same destinations on '+route);
   if(route==='focus') assert.equal(await page.locator('.valorost-scene,.vr-scene-motion').count(),0);
   if(route==='today') {
     const info=await page.evaluate(()=>{
       const header=document.querySelector('.valorost-header'),scene=document.querySelector('.valorost-scene');
       window.scrollTo({top:0,behavior:'instant'});
       const top=el=>el.getBoundingClientRect().top;
       const start=top(header);
       window.scrollTo({top:100,behavior:'instant'});
       const result={scrolled:scrollY,header:start-top(header),scene:0-top(scene),
          clear:getComputedStyle(header).backgroundColor==='rgba(0, 0, 0, 0)',
          feathered:getComputedStyle(scene).maskImage.includes('linear-gradient')};
       window.scrollTo({top:0,behavior:'instant'});
       return result;
     });
     assert.ok(info.header===info.scrolled&&info.scene===info.scrolled,JSON.stringify(info));
     assert.ok(info.clear&&info.feathered,JSON.stringify(info));
   }
 }
 const row=page.locator('.vr-task-list .vr-task-row').filter({hasText:'کار آزمایشی'});
 assert.ok((await row.boundingBox()).height<=66);
 const more=row.locator('.vr-task-title');
 await more.click();
 await row.getByRole('button',{name:'ویرایش کار کار آزمایشی'}).waitFor();
 await more.click();
 assert.equal(await row.locator('.vr-task-tools').count(),0);
 await page.setViewportSize({width:390,height:844});
 console.log('PASS consistent 3+3 navigation, scrolling transparent headers, feathered mountains and compact expandable tasks');
}


async function checkClimber(page) {
 const {drift,startsAtBase,inside,gripsFlag}=await page.locator('.vr-terrain').evaluate(el=>{
   const line=el.querySelector('.vr-lit');
   const svg=line.ownerSVGElement.viewBox.baseVal;
   const start=line.getPointAtLength(0);
   const fraction=1-Number(line.getAttribute('stroke-dashoffset'));
   const tip=line.getPointAtLength(fraction*line.getTotalLength());
   const climber=el.querySelector('.vr-climber');
   const matrix=climber.transform.baseVal.getItem(0).matrix;
   const box=climber.getBBox();
   const hand=el.querySelector('.vr-glove').getPointAtLength(0).matrixTransform(matrix);
   const flag=el.querySelector('.vr-pennant').transform.baseVal.getItem(0).matrix;
   const cloth=el.querySelector('.vr-flag-cloth').getBoundingClientRect();
   const terrain=line.ownerSVGElement.getBoundingClientRect();
   return {
     drift:Math.hypot(matrix.e-tip.x,matrix.f-tip.y),
     startsAtBase:start.x<svg.x+svg.width*.05&&start.y>svg.y+svg.height*.96,
     inside:matrix.e+box.x>=svg.x&&matrix.f+box.y>=svg.y&&
       matrix.e+box.x+box.width<=svg.x+svg.width&&matrix.f+box.y+box.height<=svg.y+svg.height,
     gripsFlag:cloth.top>=terrain.top && cloth.right<=terrain.right &&
       (fraction===1 ? flag.f<tip.y-54 && Math.hypot(flag.e-hand.x,flag.f-hand.y)<.05 : flag.f>35),
   };
 });
 assert.ok(startsAtBase,'start at the bottom left foot of the mountain');
 assert.ok(inside,'boots, pack and poles must stay inside the terrain');
 assert.ok(gripsFlag,'flag rests on the ridge until the climber lifts it overhead');
 assert.ok(drift<0.05,'climber must follow the exact illuminated arc, drift '+drift);
}

async function checkReleaseTools(page,base){
 await page.goto(base+'#/today');
 assert.equal(await page.getByRole('button',{name:'راهنمای این بخش'}).count(),0);
 assert.equal(await page.getByTestId('header-theme-trigger').count(),0);
 await page.goto(base+'#/tasks');
 await page.getByRole('button',{name:'جست‌وجوی کارها',exact:true}).click();
 await page.getByLabel('جستجو در عنوان یا توضیحات کار').fill('کار آزمایشی');
 const matched=page.locator('.vr-task-row').filter({hasText:'کار آزمایشی'});
 await matched.locator('.vr-task-title').click();
 await matched.getByRole('button',{name:'ویرایش کار کار آزمایشی',exact:true}).click();
 await page.waitForFunction(()=>{const input=document.querySelector('#task-modal-title-input');return input&&!input.matches(':disabled')&&input.value==='کار آزمایشی';});
 assert.equal(await page.locator('#task-modal-title-input').inputValue(),'کار آزمایشی');
 await page.getByRole('button',{name:'بستن پنجره',exact:true}).click();
 await page.goto(base+'#/today');
 await page.locator('.valorost-mobile-nav .valorost-nav-add').click();
 await page.locator('#task-modal-title-input').fill('تکرار روزانه آزمایشی');
 await page.getByLabel('تکرار کار',{exact:true}).selectOption('daily');
 await page.getByRole('button',{name:'ذخیرهٔ کار',exact:true}).click();
 await page.locator('#task-modal-title-input').waitFor({state:'hidden'});
 await page.goto(base+'#/tasks');
 const dateFilter=page.getByLabel('فیلتر تاریخ کارها',{exact:true});
 const pending=page.getByRole('button',{name:'تکمیل کار تکرار روزانه آزمایشی',exact:true});
 const completed=page.getByRole('button',{name:'بازگرداندن کار تکرار روزانه آزمایشی',exact:true});
 await dateFilter.selectOption('today');
 await pending.click();
 const toast=page.getByRole('status').filter({hasText:'کار انجام شد؛ نوبت بعدی ساخته شد.'});
 await toast.getByText('کار انجام شد؛ نوبت بعدی ساخته شد.',{exact:true}).waitFor();
 await dateFilter.selectOption('completed');
 await completed.waitFor();
 assert.equal(await completed.getAttribute('aria-pressed'),'true');
 await dateFilter.selectOption('tomorrow');
 await pending.waitFor();
 await toast.getByText('کار انجام شد؛ نوبت بعدی ساخته شد.',{exact:true}).locator('xpath=..').getByRole('button',{name:'واگرد (Undo)',exact:true}).click();
 await pending.waitFor({state:'hidden'});
 await dateFilter.selectOption('today');
 await pending.waitFor();
 assert.equal(await pending.getAttribute('aria-pressed'),'false');
 await dateFilter.selectOption('completed');
 await completed.waitFor({state:'hidden'});
 await page.goto(base+'#/focus');
 await page.getByLabel('افزودن موسیقی',{exact:true}).waitFor();
 assert.equal(await page.locator('.vr-tick-timer line').count(),60);
 assert.equal(await page.evaluate(()=>document.documentElement.dataset.accent),'violet');
 assert.notEqual(await page.locator('.vr-focus-clean').evaluate(el=>getComputedStyle(el).getPropertyValue('--accent-primary').trim()),await page.evaluate(()=>getComputedStyle(document.documentElement).getPropertyValue('--accent-primary').trim()));
 assert.equal(await page.locator('.vr-tick-timer').evaluate(el=>getComputedStyle(el).backgroundColor),'rgba(0, 0, 0, 0)');
 assert.equal(await page.getByText('سابقهٔ تمرکز امروز',{exact:true}).count(),0);
 assert.equal(await page.locator('#music-volume').count(),0);
 await page.getByRole('button',{name:'پومودورو',exact:true}).click();
 await page.waitForFunction(()=>document.querySelector('[data-testid=focus-timer-clock]')?.textContent==='25:00');
 await page.getByTestId('timer-custom-duration-toggle').click();
 await page.getByLabel('مدت تمرکز',{exact:true}).fill('37');
 await page.getByRole('button',{name:'اعمال',exact:true}).click();
 await page.waitForFunction(()=>document.querySelector('[data-testid=focus-timer-clock]')?.textContent==='37:00');
 // A silent test WAV; no external music or user content.
 const wav=Buffer.alloc(8044);wav.write('RIFF',0);wav.writeUInt32LE(8036,4);wav.write('WAVEfmt ',8);wav.writeUInt32LE(16,16);wav.writeUInt16LE(1,20);wav.writeUInt16LE(1,22);wav.writeUInt32LE(8000,24);wav.writeUInt32LE(8000,28);wav.writeUInt16LE(1,32);wav.writeUInt16LE(8,34);wav.write('data',36);wav.writeUInt32LE(8000,40);wav.fill(128,44);
 await page.waitForFunction(()=>!document.querySelector('input[aria-label="افزودن موسیقی"]')?.disabled);
 const upload=page.getByLabel('افزودن موسیقی',{exact:true});
 const [chooser]=await Promise.all([page.waitForEvent('filechooser'),upload.click()]);
 await chooser.setFiles({name:'silence.wav',mimeType:'audio/wav',buffer:wav});
 assert.equal(await page.locator('.vr-music-add').evaluate(n=>getComputedStyle(n).outlineStyle),'none');
 await page.getByRole('button',{name:'silence',exact:true}).waitFor();
 const mute=page.getByRole('button',{name:'قطع صدای موسیقی',exact:true});
 const unmute=page.getByRole('button',{name:'وصل صدای موسیقی',exact:true});
 await mute.click();
 await page.waitForTimeout(300);
 await page.reload();
 await unmute.waitFor();
 await page.getByRole('button',{name:'silence',exact:true}).click();
 await page.getByRole('slider',{name:'موقعیت پخش موسیقی'}).waitFor();
 // Observe the actual off-DOM player without changing playback behavior.
 await page.evaluate(()=>{
   const play=HTMLAudioElement.prototype.play;
   HTMLAudioElement.prototype.play=function(){
     if(this.src.startsWith('blob:')){
       window.focusAudio=this;
       window.focusPlayCount=(window.focusPlayCount||0)+1;
     }
     return play.call(this);
   };
 });
 const timer=page.getByTestId('focus-timer-play-pause');
 await timer.click();
 await page.waitForFunction(()=>window.focusAudio?.muted && !window.focusAudio.paused);
 await unmute.click();
 await page.waitForFunction(()=>!window.focusAudio.muted && !window.focusAudio.paused);
 const clockBeforeMute=await page.getByTestId('focus-timer-clock').innerText();
 await mute.click();
 await page.waitForFunction(before=>window.focusAudio.muted && !window.focusAudio.paused &&
   document.querySelector('[data-testid=focus-timer-clock]').textContent!==before,clockBeforeMute);
 await unmute.click();
 await page.waitForFunction(()=>!window.focusAudio.muted && !window.focusAudio.paused);
 assert.equal(await page.evaluate(()=>window.focusPlayCount),1);
 await timer.click();
 await page.evaluate(()=>{delete HTMLAudioElement.prototype.play;delete window.focusAudio;delete window.focusPlayCount;});
 console.log('PASS focus music mute, reload, continuous playback and countdown');
 await page.getByRole('button',{name:'حذف silence.wav',exact:true}).click();
 await page.getByRole('button',{name:'silence',exact:true}).waitFor({state:'hidden'});
 console.log('PASS search, contextual tutorial, repeat creation & undo, local audio picker');
}


async function checkPersonalListsAndAppearance(page,base){
 const button=name=>page.getByRole('button',{name,exact:true});
 const title=page.locator('#task-modal-title-input');
 const listMenu=()=>page.getByRole('button',{name:/، باز کردن فهرست‌های من$/}).click();
 await page.goto(base+'#/tasks');
 await listMenu();
 await button('ساخت فهرست جدید').click();
 await page.getByLabel('نام فهرست',{exact:true}).fill('یادگیری شخصی');
 await button('ذخیرهٔ فهرست').click();
 await page.getByRole('dialog',{name:'فهرست‌های من'}).waitFor({state:'hidden'});
 await page.locator('.vr-list-switch').getByText('یادگیری شخصی',{exact:true}).waitFor();
 await page.locator('.valorost-mobile-nav .valorost-nav-add').click();
 await title.fill('درس بدون تاریخ');
 await page.getByText('این کار در تقویم و کارهای عقب‌افتاده نمایش داده نمی‌شود.',{exact:true}).waitFor();
 assert.equal(await page.getByLabel('فهرست شخصی').locator('option:checked').innerText(),'یادگیری شخصی');
 await button('ذخیرهٔ کار').click();
 await title.waitFor({state:'hidden'});
 const row=page.locator('.vr-task-row').filter({hasText:'درس بدون تاریخ'});
 await row.waitFor();
 await page.reload();await row.waitFor();
 await listMenu();
 await button('ویرایش فهرست یادگیری شخصی').click();
 await button('حذف فهرست').click();
 await button('تأیید حذف فهرست').click();
 await page.getByRole('dialog',{name:'فهرست‌های من'}).waitFor({state:'hidden'});
 await row.waitFor();
 await page.getByLabel('فیلتر تاریخ کارها').selectOption('undated');
 await row.waitFor();
 await page.getByLabel('فیلتر تاریخ کارها').selectOption('overdue');
 await row.waitFor({state:'hidden'});
 await page.goto(base+'#/settings?section=appearance');
 await page.locator('.vr-scene-grid').waitFor();
 assert.equal(await page.locator('[data-landscape=desert],[data-landscape=cactus]').count(),0);
 await button('جنگل مه‌آلود').click();
 await button('فیروزه‌ای').click();
 await page.getByRole('checkbox',{name:/مشکی خالص/}).check();
 await page.getByLabel('نشانگر پیشرفت',{exact:true}).selectOption('dot');
 await page.reload();
 await page.waitForFunction(()=>document.documentElement.dataset.scene==='forest'&&document.documentElement.dataset.accent==='teal'&&document.documentElement.dataset.oled==='true'&&document.documentElement.dataset.marker==='dot');
 await page.goto(base+'#/today');
 await page.locator('.valorost-scene[data-landscape=forest]').waitFor();
 await page.goto(base+'#/calendar');
 await button('هفته').click();await page.locator('.vr-calendar .vr-week-strip').waitFor();
 await button('روز').click();assert.equal(await page.locator('.vr-calendar .vr-week-strip').count(),0);
 await page.goto(base+'#/settings?section=appearance');await button('پیش‌فرض').click();
 console.log('PASS personal lists, undated task persistence, list deletion keeps task, appearance persistence, no desert/cactus, calendar day/week');
}

async function checkNightScenes(page,base){
 const settings=base+'#/settings?section=appearance';
 const theme=async mode=>{
   await page.getByTestId('settings-theme-option-'+mode).click();
   await page.waitForFunction(dark=>document.documentElement.classList.contains('dark')===dark,mode==='dark');
 };
 const previews=()=>page.locator('.vr-scene-sample').evaluateAll(async samples=>{
   const photos={};
   for(const sample of samples){
     const url=getComputedStyle(sample).backgroundImage;
     photos[sample.dataset.landscape]=url;
     if(url==='none')continue;
     const img=new Image();
     img.src=url.slice(5,-2);
     await img.decode();
   }
   return photos;
 });
 await page.goto(settings);
 await theme('light');
 const day=await previews();
 await theme('dark');
 const night=await previews();
 assert.equal(night.plain,'none');
 assert.ok(!('moon' in day) && !('moon' in night));
 for(const id of ['mountain','forest','ocean']){
   assert.notEqual(night[id],day[id]);
   assert.notEqual(night[id],'none');
 }
 assert.ok(await page.locator('.vr-setting-panel:visible').first().evaluate(el=>getComputedStyle(el).backgroundColor==='rgba(0, 0, 0, 0)'));
 await page.locator('.vr-scene-option:has([data-landscape=ocean])').click();
 await page.goto(base+'#/today');
 const sea=page.locator('.valorost-scene[data-landscape=ocean]');
 await sea.waitFor();
 assert.equal(await sea.locator('.valorost-dusk').evaluate(el=>getComputedStyle(el).backgroundImage),night.ocean);
 assert.equal(await sea.locator('.valorost-day').evaluate(el=>getComputedStyle(el).backgroundImage),day.ocean);
 for(const width of [320,390,428,1280]){
   await page.setViewportSize({width,height:844});
   const logo=await sea.locator('.valorost-brand').boundingBox();
   const scene=await sea.boundingBox();
   const toggle=await sea.locator('.vr-theme-toggle').boundingBox();
   assert.ok(scene.height>=844*.38 && toggle.x>width*2/3 && toggle.width>=44 && toggle.height>=44);
   assert.ok(logo.x<width/3 && logo.y>=scene.y && logo.y+logo.height<scene.y+scene.height*.4);
 }
 await page.setViewportSize({width:390,height:256});
 await page.goto(base+'#/more');
 await page.getByRole('button',{name:'افزودن میان‌بر',exact:true}).click();
 const panel=page.locator('dialog.vr-picker[open]');
 await panel.waitFor();
 const bounds=await panel.boundingBox();
 assert.ok(Math.abs(bounds.y+bounds.height-256)<1 && bounds.width===390,JSON.stringify(bounds));
 const before=await panel.locator('header').boundingBox();
 assert.ok(await panel.locator('.vr-options').evaluate(el=>{el.scrollTop=el.scrollHeight;return el.scrollTop>0;}));
 const after=await panel.locator('header').boundingBox();
 assert.equal(before.y,after.y);
 await panel.locator('header button').click();
 await page.setViewportSize({width:390,height:844});
 await page.goto(settings);
 await page.locator('.vr-scene-option:has([data-landscape=plain])').click();
 await page.goto(base+'#/today');
 await page.locator('.valorost-header .valorost-brand').waitFor();
 assert.equal(await page.locator('.valorost-scene').count(),0);
 await page.locator('.valorost-header .vr-theme-toggle').click();
 await page.waitForFunction(()=>!document.documentElement.classList.contains('dark'));
 await page.goto(settings);
 await page.getByRole('button',{name:'پیش‌فرض',exact:true}).click();
 console.log('PASS distinct decoded day/night assets, logo placement, plain mode and mobile sheet edges');
}

async function checkCleanViews(page,base){
 const button=name=>page.getByRole('button',{name,exact:true});
 const add=()=>page.locator('.valorost-mobile-nav .valorost-nav-add').click();
 await page.goto(base+'#/today');
 await page.locator('.valorost-home').waitFor();
 assert.ok(await page.evaluate(()=>document.querySelector('.valorost-header').getBoundingClientRect().top>=document.querySelector('.valorost-scene').getBoundingClientRect().bottom-1));
 await page.goto(base+'#/tasks?view=priorities');
 await page.locator('.vr-quadrant-open').first().waitFor();
 for(const width of [320,390,428]){
   await page.setViewportSize({width,height:844});
   assert.ok(await page.locator('.vr-quadrant-open strong').evaluateAll(nodes=>nodes.length===4&&nodes.every(n=>parseFloat(getComputedStyle(n).fontSize)<=14&&n.scrollWidth<=n.clientWidth+1)));
 }
 await page.goto(base+'#/focus');
 await page.locator('#focus-task-select').click();
 const chooser=page.locator('dialog.vr-picker[open]');
 await chooser.waitFor();
 assert.equal(await chooser.locator('header strong').innerText(),'کار این جلسه');
 await chooser.locator('header button').click();
 await page.goto(base+'#/settings?section=appearance');
 await page.getByTestId('settings-theme-option-light').click();
 const density=page.getByLabel('فاصلهٔ بیشتر بین ردیف‌ها',{exact:true});
 const height=()=>page.locator('.vr-theme-preview>div').first().evaluate(n=>n.offsetHeight);
 const compact=await height();
 await density.check();
 assert.ok(await height()>compact);
 await density.uncheck();
 const plus=page.locator('.valorost-mobile-nav .valorost-nav-add');
 assert.equal(await plus.isEnabled(),true);
 assert.equal(await plus.evaluate(n=>getComputedStyle(n).opacity),'1');
 await add();
 await page.locator('#task-modal-title-input').waitFor();
 await button('بستن پنجره').click();
 await page.goto(base+'#/notes');
 for(const name of ['یادداشت','ایده']){
   if(name==='ایده')await page.locator('.vr-notebook .vr-text-tabs button').last().click();
   await page.locator('.vr-notebook').waitFor();
   assert.equal(await page.locator('.vr-notebook form').count(),0);
   await add();
   const panel=page.locator('dialog.vr-entry-dialog[open]');
   const title='نمونه '+name;
   await panel.locator('input[type=text],input:not([type])').fill(title);
   await panel.locator('textarea').fill('متن آزمایشی برای بررسی خلاصه');
   await panel.locator('input[type=checkbox]').check();
   await panel.locator('button[type=submit]').click();
   const row=page.locator('.vr-entry').filter({hasText:title});
   await row.waitFor();
   await page.reload();
   await row.waitFor();
   await page.locator('.vr-notebook select').selectOption('pinned');
   await row.click();
   assert.equal(await panel.locator('article p').innerText(),'متن آزمایشی برای بررسی خلاصه');
   await panel.locator('header button').click();
 }
 console.log('PASS home scenery, compact matrix, focus picker, light-mode add, density preview, notes and ideas');
 await page.goto(base+'#/projects');
 await button('باز کردن پروژه مسیر یادگیری').waitFor();
 await add();await button('پروژهٔ جدید').click();
 await page.getByLabel('نام پروژه',{exact:true}).fill('پروژه دوم');
 await button('ساخت پروژه').click();
 await page.locator('.vr-journey h3').filter({hasText:'پروژه دوم'}).waitFor();
 await add();await button('کار در همین پروژه').click();
 await page.locator('#task-modal-title-input').fill('حذف آزمایشی');
 await button('ذخیرهٔ کار').click();
 await button('گزینه‌های کار حذف آزمایشی').click();
 await button('حذف کار').click();
 await button('بله، حذف شود').click();
 await button('گزینه‌های کار حذف آزمایشی').waitFor({state:'hidden'});
 const notices=page.locator('[role=status][aria-live=polite]');
 assert.equal(await notices.getByText('کار به سطل زباله منتقل شد.',{exact:true}).count(),0);
 assert.equal(await notices.getByRole('button',{name:'واگرد (Undo)',exact:true}).count(),0);
 console.log('PASS music picker without pointer outline and task deletion without toast or undo');
 await page.locator('.valorost-back').click();
 await button('باز کردن پروژه مسیر یادگیری').waitFor();
 assert.equal(await page.locator('.vr-project-cards .vr-journey').count(),2);
 await button('باز کردن پروژه مسیر یادگیری').click();
 await page.locator('.vr-project-sections').waitFor();
 assert.deepEqual(await page.locator('.vr-journey h3').allTextContents(),['مسیر یادگیری']);
 await page.locator('.valorost-back').click();
 await button('گزینه‌های پروژه پروژه دوم').click();
 await button('حذف پروژه').click();
 await button('انصراف').click();
 await button('گزینه‌های پروژه پروژه دوم').click();
 await button('حذف پروژه').click();
 await button('تأیید حذف پروژه').click();
 await button('باز کردن پروژه پروژه دوم').waitFor({state:'hidden'});
 await page.reload();
 await button('باز کردن پروژه مسیر یادگیری').waitFor();
 assert.equal(await page.locator('.vr-journey').count(),1);
 console.log('PASS project cards, clean detail navigation, confirmed task and project removal, cancel and reload');
}
