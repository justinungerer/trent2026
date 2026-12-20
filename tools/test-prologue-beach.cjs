const fs = require('node:fs');
const path = require('node:path');
const { webkit } = require('playwright');
const root = path.resolve(__dirname, '..');
const hook = String.raw`
window.beachLayout=()=>{
 const craters=bombSites;
 if(obstacles.some(o=>o.kind==='crater')) throw Error('Pre-existing crater');
 if(craters.length!==columns) throw Error('Crater rate '+craters.length+'/'+columns);
 const boost=rally||breach?0.2:0.1;
 const authored=Math.round(mines.length/(1+boost));
 if(mines.length!==Math.round(authored*(1+boost))) throw Error('Mine count '+mines.length);
 // Six initial mines and one on alternate columns, then the second pass and boost.
 const expected=Math.round(2*(6+Math.ceil(columns/2))*(1+boost));
 if(mines.length!==expected) throw Error('Unexpected mine count '+mines.length+' expected '+expected);
 function hits(c,o){
  if(o.w!==undefined){
   const dx=c.x-Math.max(o.x,Math.min(c.x,o.x+o.w));
   const dy=c.y-Math.max(o.y,Math.min(c.y,o.y+o.h));
   return dx*dx+dy*dy<45*45;
  }
  return Math.hypot(c.x-o.x,c.y-o.y)<45+o.r;
 }
 if(craters.some(c=>obstacles.concat(craters).some(o=>o!==c&&hits(c,o))||mines.some(m=>Math.hypot(c.x-m.x,c.y-m.y)<45+m.r)))
  throw Error('A crater overlaps another obstacle or a mine');
 if(breach&&craters.slice(1).some(c=>c.y!==200&&c.y!==680)) throw Error('Level 3 crater moved off the seawall line');
 if(craters.some(c=>packs.concat(hearts,dispatches).some(p=>Math.hypot(c.x-p.x,c.y-p.y)<c.r+52)))
  throw Error('Crater overlaps a pickup');
 beginRun();resize();frameCamera();
 const site=craters[0];
 seaTime=.36;beachAction(.01);
 const first=strikes[0];
 if(first?.site!==site) throw Error('Missing opening flyover');
 seaTime=first.land-.4;beachAction(.01);
 if(!first.whistled||first.spent||blocked(site.x,site.y)) throw Error('Early crater or missing bomb');
 player.x=site.x;player.y=site.y;
 seaTime=first.land+.01;beachAction(.01);
 if(!first.spent||!site.hit||!obstacles.includes(site)||blocked(site.x,site.y)) throw Error('Trapped at impact');
 tryMove(75,0);updateStrikes();
 if(!blocked(site.x,site.y)) throw Error('Crater does not block re-entry');
 beginRun();nextShell=Infinity;
 if(strikes.length||craters.some(c=>c.hit||obstacles.includes(c))) throw Error('Retry retained impacts');
 for(const c of craters){
  player.x=c.x-100;player.y=c.y;frameCamera();
  seaTime=nextFlyover+.01;updateStrikes();
  const strike=strikes.find(s=>!s.spent);
  if(strike?.site!==c) throw Error('Missing flyover at '+c.x);
  seaTime=strike.land+.01;updateStrikes();
  if(!blocked(c.x,c.y)) throw Error('Missing crater at '+c.x);
 }
 if(obstacles.filter(o=>o.kind==='crater').length!==columns) throw Error('Incorrect final crater count');
 for(const brace of [false,true]){
  beginRun();seaTime=nextShell;beachAction(.01);
  player.x=shell.x;player.y=shell.y;keyBrace=brace;
  seaTime=shell.land+.01;beachAction(.01);
  if(!shell.spent||shellScars.length!==1||player.stumbles!==(brace?0:1)) throw Error('Barrage impact, brace='+brace);
 }
 return {stage:stage||'shingle',craters:craters.length,columns,mines:mines.length};
};
`;
(async () => {
  const browser = await webkit.launch();
  try {
    const page = await browser.newPage({ viewport: { width: 844, height: 390 }, hasTouch: true });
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
