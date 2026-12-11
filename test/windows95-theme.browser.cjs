// Offline, isolated profile: desktop chrome must not alter manual content.
const assert = require('node:assert/strict');
const fs = require('node:fs');
const path = require('node:path');
const {pathToFileURL} = require('node:url');
const {chromium} = require(process.env.PLAYWRIGHT_MODULE || 'playwright');

(async()=>{
  const browser = await chromium.launch({headless:true});
  try {
    const context = await browser.newContext({viewport:{width:1440,height:960},offline:true});
    const page = await context.newPage();
    page.setDefaultTimeout(8000);
    const errors=[],requests=[];
    page.on('pageerror',error=>errors.push(error.message));
    page.on('request',request=>{if (/^https?:/.test(request.url())) requests.push(request.url());});
    await page.goto(pathToFileURL(path.resolve(__dirname,'../index.html')).href);
    await page.waitForSelector('#main-accordion > .accordion-item');
    const original = await page.evaluate(()=>JSON.stringify(UniversalManual.debug.getManualData()));
    const openSettings = async()=>{
      await page.getByRole('button',{name:'메뉴얼 관리 메뉴',exact:true}).click();
      await page.getByRole('button',{name:'설정',exact:true}).click();
    };
    await openSettings();
    const theme = page.locator('#settings-theme input[value="windows95"]');
    await theme.check();
    await page.getByRole('button',{name:'설정 닫기',exact:true}).click();
    assert.equal(await page.evaluate(()=>getComputedStyle(document.body).backgroundColor),'rgb(0, 128, 128)');
    assert.equal(await page.evaluate(()=>JSON.stringify(UniversalManual.debug.getManualData())),original);
    const menu = page.locator('#menu-toggle');
    const buttonState = ()=>menu.evaluate(el=>{
      const s=getComputedStyle(el),r=el.getBoundingClientRect();
      return {top:s.borderTopColor,bottom:s.borderBottomColor,shadow:s.boxShadow,w:r.width,h:r.height};
    });
    const normal = await buttonState();
    await menu.hover();await page.mouse.down();const pressed=await buttonState();
    assert.notEqual(pressed.top,normal.top);assert.notEqual(pressed.shadow,normal.shadow);
    assert.equal(pressed.w,normal.w);assert.equal(pressed.h,normal.h);
    await page.mouse.up();
    assert.deepEqual(await buttonState(),normal);
    await menu.click();
    await menu.focus();await page.keyboard.press('Shift+Tab');await page.keyboard.press('Tab');
    assert.equal(await menu.evaluate(el=>el===document.activeElement),true);
    assert.equal(await menu.evaluate(el=>getComputedStyle(el).outlineStyle),'dotted');
    await menu.evaluate(el=>{el.disabled=true;});
    assert.equal(await menu.evaluate(el=>getComputedStyle(el).color),'rgb(128, 128, 128)');
    await menu.evaluate(el=>{el.disabled=false;});

    const title=page.locator('#main-accordion > .accordion-item > .accordion-header .accordion-toggle').first();
    await title.click();
    assert.equal(await title.locator('..').evaluate(el=>getComputedStyle(el).backgroundColor),'rgb(0, 0, 128)');
    assert.equal(await title.getAttribute('aria-expanded'),'true');
    const output=path.resolve(__dirname,'../output/theme-preview');fs.mkdirSync(output,{recursive:true});
    const screenshot=async name=>{
      await page.mouse.move(0,0);
      await page.evaluate(async()=>Promise.allSettled(document.getAnimations().filter(a=>a.effect?.getComputedTiming().endTime!==Infinity).map(a=>a.finished)));
      const target=path.join(output,name+'.png');
      if(fs.existsSync(target))fs.copyFileSync(target,path.join(output,name+'_BU.png'));
      await page.screenshot({path:target,fullPage:true});
    };
    await screenshot('windows95-desktop');
    await openSettings();await page.locator('.settings-body').evaluate(el=>{el.scrollTop=0;});
    await screenshot('windows95-settings');
    await page.getByRole('button',{name:'설정 닫기',exact:true}).click();
    await page.getByRole('button',{name:'수정 모드 켜기',exact:true}).click();
    const editor=page.locator('#main-accordion > .accordion-item > .accordion-content.open > pre').first();
    await editor.fill('Windows 95 theme editing check');
    await page.getByRole('button',{name:'편집 완료',exact:true}).click();
    await page.locator('#manual-search-input').fill('Windows 95 theme editing check');
    await page.locator('#main-accordion mark.search-highlight').first().waitFor({state:'visible'});
    await page.locator('#manual-search-input').fill('');
    for(const width of [320,390,768,1024,1100,1440]){
      await page.setViewportSize({width,height:960});
      for(const edit of [false,true]){
        if(edit)await page.getByRole('button',{name:'수정 모드 켜기',exact:true}).click();
        assert.equal(await page.evaluate(()=>document.documentElement.scrollWidth<=innerWidth),true,'overflow at '+width+' edit='+edit);
        if(width<=1024)assert((await page.locator('.app-header').boundingBox()).height<=48,'compact header at '+width);
        if(edit)await page.getByRole('button',{name:'편집 완료',exact:true}).click();
      }
      if(width===390)await screenshot('windows95-mobile');
    }
    const edited=await page.evaluate(()=>JSON.stringify(UniversalManual.debug.getManualData()));
    await openSettings();await page.locator('#settings-theme input[value="modern"]').check();
    assert.notEqual(await page.evaluate(()=>getComputedStyle(document.body).backgroundColor),'rgb(0, 128, 128)');
    assert.equal(await page.evaluate(()=>JSON.stringify(UniversalManual.debug.getManualData())),edited);
    await theme.check();await page.getByRole('button',{name:'설정 닫기',exact:true}).click();
    await page.reload();assert.equal(await page.evaluate(()=>document.documentElement.dataset.theme),'windows95');
    await page.emulateMedia({media:'print'});
    assert.notEqual(await page.evaluate(()=>getComputedStyle(document.body).backgroundColor),'rgb(0, 128, 128)');
    assert.deepEqual(errors,[]);assert.deepEqual(requests,[]);
    console.log('PASS: teal desktop, navy captions, bevel press/release, dotted keyboard focus, disabled state, editing/search, six widths in both modes, persistence, theme isolation, print and zero network requests');
  } finally {await browser.close();}
})().catch(error=>{console.error(error);process.exitCode=1;});
