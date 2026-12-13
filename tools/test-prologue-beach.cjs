const fs = require('node:fs');
const path = require('node:path');
const { webkit } = require('playwright');
const root = path.resolve(__dirname, '..');
const hook = String.raw`
window.beachLayout=()=>{
 const craters=obstacles.filter(o=>o.kind==='crater');
 if(craters.length!==columns) throw Error('Crater rate '+craters.length+'/'+columns);
 const boost=rally||breach?0.2:0.1;
 const authored=Math.round(mines.length/(1+boost));
 if(mines.length!==Math.round(authored*(1+boost))) throw Error('Mine count '+mines.length);
 const expected=rally?26:breach?38:35;
 if(mines.length!==expected) throw Error('Unexpected mine count '+mines.length+' expected '+expected);
 function hits(c,o){
  if(o.w!==undefined){
   const dx=c.x-Math.max(o.x,Math.min(c.x,o.x+o.w));
   const dy=c.y-Math.max(o.y,Math.min(c.y,o.y+o.h));
   return dx*dx+dy*dy<45*45;
  }
  return Math.hypot(c.x-o.x,c.y-o.y)<45+o.r;
 }
 if(craters.some(c=>obstacles.some(o=>o!==c&&hits(c,o))||mines.some(m=>Math.hypot(c.x-m.x,c.y-m.y)<45+m.r)))
  throw Error('A crater overlaps another obstacle or a mine');
 if(breach&&craters.some(c=>c.y!==200&&c.y!==680)) throw Error('Level 3 crater moved off the seawall line');
 return {stage:stage||'shingle',craters:craters.length,columns,mines:mines.length};
};
`;
(async () => {
  const browser = await webkit.launch();
  try {
    const page = await browser.newPage();
    const errors = [];
    page.on('pageerror', (error) => errors.push(error.message));
    await page.addInitScript(() => { window.requestAnimationFrame = () => 0; });
    await page.route('http://localhost/**', (route) => {
      const pathname = new URL(route.request().url()).pathname;
      const file = path.join(root, pathname.endsWith('/') ? pathname + 'index.html' : pathname);
      if (pathname.endsWith('/prologue/game.js')) {
        return route.fulfill({
          contentType: 'application/javascript',
          body: fs.readFileSync(file, 'utf8').replace(/\}\)\(\);\s*$/, hook + '})();')
        });
      }
      if (/\.(mp3|wav|webp|png)$/.test(pathname)) return route.fulfill({ status: 204 });
      return fs.existsSync(file) ? route.fulfill({ path: file }) : route.fulfill({ status: 404 });
    });
    for (const stage of ['', 'ramp-and-rally', 'through-the-seawall']) {
      await page.goto('http://localhost/prologue/?stage=' + stage);
      console.log(await page.evaluate(() => beachLayout()));
    }
    if (errors.length) throw new Error(errors.join('\n'));
  } finally {
    await browser.close();
  }
})().catch((error) => {
  console.error(error);
  process.exit(1);
});
