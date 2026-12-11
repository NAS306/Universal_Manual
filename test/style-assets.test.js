const test = require('node:test');
const assert = require('node:assert/strict');
const path = require('node:path');
const fs = require('node:fs');
const {inlineStyleAssets} = require('../lib/style-assets');
const src = path.join(__dirname,'../src');

test('local theme PNG and font URLs embed original bytes for offline deployment',()=>{
  for (const [file,asset,mime] of [
    ['styles/themes/minecraft.css','../../assets/minecraft/stone.png','image/png'],
    ['styles/themes/pixelbeat-font.css','../../assets/fonts/neodgm.woff2','font/woff2']
  ]) {
    const output = inlineStyleAssets('url("'+asset+'")',file,src);
    const expected = fs.readFileSync(path.resolve(src,path.dirname(file),asset)).toString('base64');
    assert.equal(output,'url("data:'+mime+';base64,'+expected+'")');
  }
});
test('offline asset bundler rejects missing files, remote URLs and paths outside src',()=>{
  for (const url of ['../../assets/minecraft/missing.png','https://example.com/stone.png','//example.com/stone.png','../../../outside.png']) {
    assert.throws(()=>inlineStyleAssets('url("'+url+'")','styles/themes/minecraft.css',src));
  }
  assert.equal(inlineStyleAssets('url("data:image/png;base64,AAAA") url(#filter)','styles/main.css',src),'url("data:image/png;base64,AAAA") url(#filter)');
});
