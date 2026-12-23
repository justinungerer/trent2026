'use strict';
// One overlay per iframe. Simulation loops supply their own play and pause states.
window.Field = (() => {
  const style = document.createElement('style');
  style.textContent = `
    @media(orientation:landscape) and (max-height:480px) {
      html:not(.reading-game-instructions) :is(#pause-sheet,#box-sheet,#panel,#sheet) > .card {
        max-width:calc(100vw - 174px)!important;margin-right:136px!important;
      }
      #panel .card:has(#retry-current:not([hidden])) .game-steps,
      #sheet .card:has(#retry-current:not([hidden])) .game-steps {display:none!important}
    }
    @media(orientation:portrait) {
      #sheet .card:has(#retry-current:not([hidden])) .game-steps {display:none!important}
      #sheet .card:has(#retry-current:not([hidden])) button{margin-block:3px}
      @media (max-height: 620px) {
        html[data-game="frosted-skies"] #sheet:has(#retry-current:not([hidden])) {
          padding-bottom:max(12px, env(safe-area-inset-bottom));
        }
        html[data-game="frosted-skies"] #sheet .card:has(#retry-current:not([hidden])) {padding:14px}
      }
      html[data-menu-geometry] :is(#paused, #pause-sheet, #sheet:has(#retry-current:not([hidden]))) {
        padding-top:max(env(safe-area-inset-top), calc(var(--chapter-menu-bottom, 0px) + 8px));
        grid-template-rows:minmax(0, 1fr);
      }
      html[data-menu-geometry] :is(#pause-sheet, #sheet:has(#retry-current:not([hidden]))) > .card {
        max-height:100%;overflow-y:auto;overscroll-behavior:contain;
      }
    }
    .field-retries{position:fixed;pointer-events:none;z-index:5;top:calc(var(--chapter-menu-bottom,62px) + 5px);
      right:max(12px,env(safe-area-inset-right));background:#081923e8;border:1px solid #e5c18b99;
      border-radius:7px;color:#ffe5ad;padding:3px 8px;font:800 12px/1.25 system-ui;font-variant-numeric:tabular-nums}
    html[data-game="rescue-junction"] .field-retries{top:max(12px,env(safe-area-inset-top));left:max(12px,env(safe-area-inset-left));right:auto}
    .field-call,.field-ready{position:fixed;z-index:16;pointer-events:none;left:50%;transform:translate(-50%,-50%);text-align:center;
      background:linear-gradient(#173345f2,#081923f2);border:1px solid #e5c18b;border-radius:8px;box-shadow:0 4px 18px #07111d66;
      font:800 clamp(12px,2.1vmin,16px)/1.25 system-ui;color:#ffe5ad;padding:7px 14px;top:31%;max-width:55%;width:max-content}
    .field-damage::after{content:attr(data-cue);position:absolute;left:50%;top:21%;transform:translateX(-50%);background:#4b1613ed;border:1px solid #ff9979;color:#fff1db;font:800 14px system-ui;padding:4px 12px;border-radius:7px}
    :is(.hud,#hud,.boxing-hud,header) :is(#health,#hull,#lives,#pips,#falls,#slips,#workshop-hull,#box-hp){color:#ffdbac;font-weight:850}
    :is(.hud,#hud,.boxing-hud,header) :is(#distance,#progress,#run,#score,#time,#gate,#objective,#roof-objective){color:#b7f3e4;font-weight:800}
    .hud-block > :first-child:not(strong){letter-spacing:.065em;color:#f5deb4;font-weight:750}
    html[data-game="frosted-skies"] .card :is(#retry-current,#restart-sequence,.ghost){background:#19354b;color:#ffedcc;border:1px solid #d6b784;margin-top:5px}
    header #status {color:#ffdbac;font-weight:850;font-variant-numeric:tabular-nums}
    body:has(#toast:not([hidden])) .field-call {top:17%}
    body:has(#boarding-sheet:not([hidden]),#map-sheet:not([hidden])) .field-call {display:none}
    .field-ready{top:48%;font-size:34px;min-width:64px;z-index:60}
    .field-damage{position:fixed;inset:0;box-shadow:inset 0 0 42px 9px #ff452ac4;pointer-events:none;z-index:12}
    .field-call[hidden],.field-ready[hidden],.field-damage[hidden]{display:none}
    @media(orientation:portrait){.field-call{top:26%;max-width:82%}}
    html:not(.reading-game-instructions) :is(.hud,.boxing-hud,#hud,header) {font-family:system-ui,sans-serif;font-variant-numeric:tabular-nums;text-shadow:0 1px 3px #05111e,0 0 6px #05111e99}
    html:not(.reading-game-instructions) :is(#pause,#box-pause,#resume){font:800 15px system-ui;border:2px solid #ead1a3;border-radius:10px;background:#102636ed;color:#fff0cd;min-height:44px}
  `;
  // Only opt in after the player saves a layout. Preserve native offsets and
  // transforms, including joystick hit testing and the centre brake button.
  try {
    const prefs=JSON.parse(localStorage.getItem('trent-touch-v1'));
    if(prefs&&(prefs.size!==100||prefs.lift||prefs.inset||prefs.opacity!==100)){
      const bounded=(n,min,max,def)=>Number.isFinite(n)?Math.min(max,Math.max(min,n)):def;
      const size=bounded(prefs.size,90,115,100)/100;
      const lift=bounded(prefs.lift,0,42,0);
      const inset=bounded(prefs.inset,0,24,0);
      const opacity=bounded(prefs.opacity,55,100,100)/100;
      const sets={
        prologue:['#stick','#fire,#brace'],
        'blackout-run':['#steer-left','#steer-right','#brake'],
        'white-rail':['.track-pad','#brake,#pump'],
        'chapter-2':['#pad','#send-mac'],
        'rescue-junction':[null,null,'.controls'],
        'shelf-escape':['#move','.action-buttons'],
        'listening-wire':['.pad','.action-stack'],
        'holding-camp':['#move-pad','.attacks'],
        'wrapping-line':['.mark-controls','.belt-controls'],
        'chimney-road':['.move,.boxing-left','#jump,.boxing-right']
      };
      const game=location.pathname.split('/').filter(Boolean).filter(x=>x!=='index.html').pop();
      sets[game]?.forEach((selector,i)=>{
        if(!selector)return;
        const full=i===2&&game!=='blackout-run';
        // Scale each connected group together so Load cannot slide over Bay 4.
        // The retry counter needs clearance above stacked combat controls.
        const stacked=['prologue','white-rail','holding-camp','chimney-road'].includes(game);
        const factor=full?Math.min(size,1):size;
        const gap=i===2?0:Math.min(inset,innerWidth*.046)*(i?-1:1);
        const y=stacked?'clamp(-'+lift+'px,calc(310px - 100dvh),0px)':'-'+lift+'px';
        style.textContent+='\n:is('+selector+'){translate:'+gap+'px '+y+'!important;'+
          'scale:'+factor+'!important;opacity:'+opacity+'!important;transform-origin:'+
          ['left','right','center'][i]+' bottom!important;}';
      });
    }
  }catch{}
  document.head.append(style);
  function overlay(name) {
    const el = document.createElement('div');
    el.className = 'field-' + name;
    el.hidden = true;
    document.body.append(el);
    return el;
  }
  const call = overlay('call'), ready = overlay('ready'), damage = overlay('damage');
  call.setAttribute('role','status');
  let until = 0, last = 0, seconds = 0, hits = 0, playing = false, resume = false, timer, flash;
  const landscape = window.TrentOrientation.gameUsesLandscape(document.documentElement.dataset.game);
  function note(text, ms = 1550) {
    clearTimeout(timer);
    call.textContent = text;
    call.hidden = false;
    timer = setTimeout(() => call.hidden = true, ms);
  }
  let saved = false, frozen = false, points = null;
  const tier = new URLSearchParams(location.search).get('bonus');
  const retryLimit = 3 + (/^[1-3]$/.test(tier) ? Number(tier) : 0);
  let retriesLeft = retryLimit;
  // The trail and rooftop games have their own counters in the HUD.
  const counter = ['blackout-run','chimney-road'].includes(document.documentElement.dataset.game)
    ? null : overlay('retries');
  function updateCounter() {
    if (counter) counter.textContent = 'Retries ' + retriesLeft;
  }
  function spendRetry() {
    if (!retriesLeft) return false;
    retriesLeft--;
    updateCounter();
    return true;
  }
  function autoRetry() {
    if (!spendRetry()) return false;
    note('Back at the checkpoint · ' + (retriesLeft ? retriesLeft + (retriesLeft === 1 ? ' retry left' : ' retries left') : 'Last chance'));
    return true;
  }
  function begin(restore = false) {
    restore = !!restore && spendRetry();
    // A continuation keeps elapsed time and damage. Only a fresh level resets them.
    if (!restore) {
      seconds = hits = 0;
      points = null;
      saved = false;
      retriesLeft = retryLimit;
      updateCounter();
    }
    last = until = 0;
    frozen = resume = playing = false;
    damage.hidden = call.hidden = ready.hidden = true;
    window.dispatchEvent(new Event('field:checkpoint'));
    return restore;
  }
  function hit(cue = 'Hit') {
    damage.dataset.cue = cue;
    hits++;
    clearTimeout(flash);
    damage.hidden = false;
    flash = setTimeout(() => damage.hidden = true, 420);
  }
  // Keep native resolution unless a sustained slowdown warrants fewer pixels.
  let density = Infinity, slowFrames = 0;
  // The simulation pauses during the count. Suppress immediate actions such as
  // firing, rotating or spending a power-up. Let movement pads track a held
  // pointer so play resumes without requiring a second press.
  for (const type of ['pointerdown','touchstart','keydown','click']) {
    window.addEventListener(type, event => {
      if (!frozen || event.target.closest?.('#pause,#box-pause,button[id*="menu"]') || event.key === 'Escape') return;
      if ((type === 'pointerdown' || type === 'touchstart') && event.target.closest?.('[data-movement]')) return;
      event.preventDefault();
      event.stopImmediatePropagation();
    }, {capture:true,passive:false});
  }
  let repaint = false;
  window.addEventListener('resize',()=>{ repaint = true; });
  function tick(now, active, paused, paint) {
    const dt = last ? Math.max(0, Math.min(.25,(now-last)/1000)) : 0;
    last = now;
    frozen = false;
    const blocked = document.hidden || window.TrentOrientation.blocked(landscape);
    if (counter && counter.hidden !== (!active || blocked)) counter.hidden = !active || blocked;
    if ((paused || blocked) && playing) resume = true;
    if (!active || blocked) {
      ready.hidden = call.hidden = true;
      if (!paused && !blocked) playing = resume = false;
      until = 0;
      return blocked;
    }
    playing = true;
    if (resume) {
      until = now + 1500;
      repaint = true;
      resume = false;
    }
    if (until > now) {
      const count = String(Math.ceil((until-now)/500));
      if (ready.textContent !== count) ready.textContent = count;
      ready.hidden = false;
      frozen = true;
      // A resize clears the canvas. Repaint the paused scene without advancing play.
      if (paint && repaint) {
        repaint = false;
        paint(0);
      }
      return true;
    }
    ready.hidden = true;
    slowFrames = dt > .04 ? slowFrames + 1 : Math.max(0, slowFrames - 2);
    if (slowFrames >= 28 && density > 1) {
      const cap = Math.min(density, Math.max(1.5, devicePixelRatio));
      density = cap > 2 ? 2 : cap > 1.5 ? 1.5 : cap > 1.25 ? 1.25 : 1;
      slowFrames = 0;
      window.dispatchEvent(new Event('resize'));
    }
    seconds += dt;
    return false;
  }
  function checkpoint(text = 'Checkpoint saved') {
    if (!retriesLeft) return;
    saved = true;
    window.dispatchEvent(new Event('field:checkpoint'));
    note(text);
    window.TrentSfx?.play('bell', .7);
  }
  return { begin, autoRetry, retryLimit, get retriesLeft(){return retriesLeft;},
    get failureTitle(){return saved && retriesLeft ? "Retry available" : "Game over";},
    score(value){points=value;}, get saved(){return saved;}, get frozen(){return frozen;}, get density(){ return density; }, tick, note, hit, checkpoint, report: () => ({seconds:Math.max(1,Math.round(seconds)), hits, points}) };
})();
