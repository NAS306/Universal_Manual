const fs = require('node:fs');
const path = require('node:path');

// Resolve CSS-relative assets at build time, keeping the deployment offline.
const mimeTypes = {'.png':'image/png','.jpg':'image/jpeg','.jpeg':'image/jpeg',
  '.gif':'image/gif','.webp':'image/webp','.svg':'image/svg+xml',
  '.woff':'font/woff','.woff2':'font/woff2'};
function inlineStyleAssets(source, styleFile, srcDir) {
  return source.replace(/url\(\s*(?:"([^"]*)"|'([^']*)'|([^\s)]+))\s*\)/gi, (match, double, single, bare) => {
    const resource = double ?? single ?? bare;
    if (/^(?:data:|#)/i.test(resource)) return match;
    if (/^(?:[a-z][a-z\d+.-]*:|\/\/)/i.test(resource)) throw new Error('External CSS asset is not offline: '+resource);
    const resolved = path.resolve(srcDir,path.dirname(styleFile),resource);
    const relative = path.relative(srcDir,resolved);
    if (relative === '..' || relative.startsWith('..'+path.sep) || path.isAbsolute(relative)) throw new Error('CSS asset must stay inside src: '+resource);
    const mime = mimeTypes[path.extname(resolved).toLowerCase()];
    if (!mime) throw new Error('Unsupported CSS asset: '+resource);
    return 'url("data:'+mime+';base64,'+fs.readFileSync(resolved).toString('base64')+'")';
  });
}
module.exports = {inlineStyleAssets};
