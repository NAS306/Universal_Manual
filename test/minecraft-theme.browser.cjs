// A separate offline browser profile; never changes the user's saved manual.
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
    const errors = [];
    const remoteRequests = [];
    page.on('pageerror',error=>errors.push(error.message));
    page.on('request',request=>{if (/^https?:/i.test(request.url())) remoteRequests.push(request.url());});
    await page.goto(pathToFileURL(path.resolve(__dirname,'../index.html')).href);
    await page.waitForSelector('#main-accordion > .accordion-item');
    const original = await page.evaluate(()=>JSON.stringify(UniversalManual.debug.getManualData()));
    const openSettings = async()=>{
      await page.getByRole('button',{name:'메뉴얼 관리 메뉴',exact:true}).click();
      await page.getByRole('button',{name:'설정',exact:true}).click();
    };
    await openSettings();
    const theme = page.locator('#settings-theme input[value="minecraft"]');
    await theme.check();
    await page.getByRole('button',{name:'설정 닫기',exact:true}).click();
    await page.evaluate(()=>document.fonts.ready);
    assert.equal(await page.evaluate(()=>document.documentElement.dataset.theme),'minecraft');
    assert.equal(await page.evaluate(()=>localStorage.getItem('universalManual.theme')),'minecraft');

    // Every image must decode from its embedded bytes with the network disabled.
    const sizes = await page.evaluate(async()=>{
      const style = getComputedStyle(document.documentElement);
      return Promise.all(['dirt','stone','cobble','grass-side','grass-top','button','button-hover','button-pressed'].map(async name=>{
        const value = style.getPropertyValue('--mc-'+name).trim();
        const src = value.match(/^url\(["']?(.*?)["']?\)$/)[1];
        if (!src.startsWith('data:image/png;base64,')) throw new Error('Texture was not embedded: '+name);
        const image = new Image();image.src = src;await image.decode();
        return {name,width:image.naturalWidth,height:image.naturalHeight};
      }));
    });
    assert(sizes.every(image=>image.width === (image.name.startsWith('button') ? 5 : 16)));
    const previewDir = path.resolve(__dirname,'../output/theme-preview');
    fs.mkdirSync(previewDir,{recursive:true});
    const screenshot = async name=>{
      await page.evaluate(async()=>{
        await document.fonts.ready;
        await Promise.allSettled(document.getAnimations().filter(animation=>animation.effect?.getComputedTiming().endTime!==Infinity).map(animation=>animation.finished));
      });
      const target = path.join(previewDir,name+'.png');
      if (fs.existsSync(target)) fs.copyFileSync(target,path.join(previewDir,name+'_BU.png'));
      await page.screenshot({path:target,fullPage:true});
    };

    // Actual pointer press and release must switch the nine-slice source.
    const menu = page.locator('#menu-toggle');
    await page.mouse.move(0,0);
    const normal = await menu.evaluate(el=>getComputedStyle(el).borderImageSource);
    const box = await menu.boundingBox();
    await menu.hover();
    const hover = await menu.evaluate(el=>getComputedStyle(el).borderImageSource);
    await page.mouse.down();
    const pressed = await menu.evaluate(el=>getComputedStyle(el).borderImageSource);
    assert.notEqual(normal,hover);assert.notEqual(hover,pressed);
    const pressedBox = await menu.boundingBox();
    assert.equal(pressedBox.width,box.width);assert.equal(pressedBox.height,box.height);
    assert(pressedBox.y>=box.y && pressedBox.y<=box.y+1.1);
    await page.mouse.up();
    assert.equal(await menu.evaluate(el=>getComputedStyle(el).borderImageSource),hover);
    await menu.click(); // Close the management menu opened by mouseup.

    const title = page.locator('#main-accordion > .accordion-item > .accordion-header .accordion-toggle').first();
    await title.click();
    assert.equal(await title.getAttribute('aria-expanded'),'true');
    const header = title.locator('..');
    const shadow = await header.evaluate(el=>getComputedStyle(el).boxShadow);
    await title.hover();await page.mouse.down();
    assert.notEqual(await header.evaluate(el=>getComputedStyle(el).boxShadow),shadow);
    await page.mouse.up();
    await title.click(); // Reopen after releasing on the toggle.
    await page.mouse.move(0,0);
    await screenshot('minecraft-desktop');
    await openSettings();
    await page.locator('.settings-body').evaluate(el=>{el.scrollTop=0;});
    await screenshot('minecraft-settings');
    await page.getByRole('button',{name:'설정 닫기',exact:true}).click();

    await page.getByRole('button',{name:'수정 모드 켜기',exact:true}).click();
    const editor = page.locator('#main-accordion > .accordion-item > .accordion-content.open > pre').first();
    await editor.fill('마인크래프트 테마 편집 검증');
    await page.getByRole('button',{name:'편집 완료',exact:true}).click();
    assert.equal(await editor.textContent(),'마인크래프트 테마 편집 검증');
    await page.locator('#manual-search-input').fill('마인크래프트 테마 편집 검증');
    await page.locator('#main-accordion mark.search-highlight').first().waitFor({state:'visible'});
    await page.locator('#manual-search-input').press('Enter');
    assert(await page.locator('#main-accordion mark.search-highlight').count()>0);
    await page.locator('#manual-search-input').fill('');

    // Both modes keep the page inside every supported width; mobile skin stays active.
    for (const width of [320,390,768,1024,1100,1440]) {
      await page.setViewportSize({width,height:960});
      for (const edit of [false,true]) {
        if (edit) await page.getByRole('button',{name:'수정 모드 켜기',exact:true}).click();
        assert.equal(await page.evaluate(()=>document.documentElement.scrollWidth<=innerWidth),true,'overflow at '+width+' edit='+edit);
        if (edit) await page.getByRole('button',{name:'편집 완료',exact:true}).click();
      }
      if (width===390) {
        assert((await menu.evaluate(el=>getComputedStyle(el).borderImageSource)).startsWith('url("data:image/png;base64,'));
        await screenshot('minecraft-mobile');
      }
    }
    const afterEditing = await page.evaluate(()=>JSON.stringify(UniversalManual.debug.getManualData()));
    assert.notEqual(afterEditing,original);
    // Theme round trips preserve the edit and remove themed texture styles.
    await openSettings();await page.locator('#settings-theme input[value="modern"]').check();
    assert.equal(await page.evaluate(()=>getComputedStyle(document.body).backgroundImage),'none');
    assert.equal(await page.evaluate(()=>JSON.stringify(UniversalManual.debug.getManualData())),afterEditing);
    await theme.check();await page.getByRole('button',{name:'설정 닫기',exact:true}).click();
    await page.reload();
    assert.equal(await page.evaluate(()=>document.documentElement.dataset.theme),'minecraft');
    await page.emulateMedia({media:'print'});
    assert.equal(await page.evaluate(()=>getComputedStyle(document.body).backgroundImage),'none');
    assert.deepEqual(errors,[]);assert.deepEqual(remoteRequests,[]);
    console.log('PASS: embedded original PNGs, button hover/press/release, accordion press, editing/search, six widths in both modes, persistence, theme isolation, print, zero network requests');
  } finally {await browser.close();}
})().catch(error=>{console.error(error);process.exitCode=1;});
