'use strict';

// The bookmark is the last completed level. Resolve the next one from the
// campaign manifest so reordering a chapter doesn't silently change a save.
window.TrentSaves = (function () {
  const slot = 'trent-campaign-save';
  const backup = slot + '-backup';
  const weapons = new Set(['laser', 'volley', 'missile', 'homing', 'flame']);
  let sessionSave = null;

  function resolve(data) {
    if (!data || data.version !== 1 || !Number.isSafeInteger(data.savedAt) ||
        data.savedAt <= 0 || data.savedAt > 8640000000000000 ||
        !Number.isInteger(data.score) || data.score < 0 || data.score > 10 ||
        typeof data.auto !== 'boolean') return null;
    const chapter = byId(data.chapter);
    if (!chapter) return null;
    const levels = window.TrentLevels[chapter.id];
    const index = levels.findIndex(l => l.id === data.level);
    if (index < 0) return null;
    if (data.loadout != null && (chapter.id !== 'frost' || !Array.isArray(data.loadout) ||
        data.loadout[0] !== 'laser' || data.loadout.length > 5 ||
        data.loadout.some(w => !weapons.has(w)))) return null;
    const next = levels[index + 1] ? chapter : byId(chapter.nextId);
    const nextIndex = next === chapter ? index + 1 : 0;
    const total = CHAPTERS.reduce((n,c) => n + window.TrentLevels[c.id].length, 0);
    const cleared = CHAPTERS.slice(0, chapter.number).reduce((n,c) => n + window.TrentLevels[c.id].length, index + 1);
    const percent = Math.round(cleared * 100 / total);
    const label = next ? next.kicker + ' · Level ' + (nextIndex + 1) : 'Campaign complete';
    const title = next ? window.TrentLevels[next.id][nextIndex].title : 'Trent saved Christmas';
    return {data, next, nextIndex, cleared, percent, label, title};
  }

  function read() {
    let damaged = false;
    try {
      for (const key of [slot, backup]) {
        const raw = localStorage.getItem(key);
        if (raw === null) continue;
        let value;
        try { value = JSON.parse(raw); } catch { damaged = true; continue; }
        if (value?.version > 1) return {error:'This save needs a newer game version.'};
        const save = resolve(value);
        if (save) return {save, raw, recovered:key === backup};
        damaged = true;
      }
      return {damaged};
    } catch {
      return {error:'Local storage is unavailable. Use chapter passwords to return.'};
    }
  }

  function verifiedWrite(key, raw) {
    localStorage.setItem(key, raw);
    if (localStorage.getItem(key) !== raw) throw new Error('Storage verification failed');
  }

  function write(data, previous) {
    if (!resolve(data) || previous.error) return false;
    try {
      // Do not rotate a corrupt primary into the only good backup.
      if (previous.save && !previous.recovered) verifiedWrite(backup, previous.raw);
      const raw = JSON.stringify(data);
      verifiedWrite(slot, raw);
      sessionSave = raw;
      return true;
    } catch { return false; }
  }

  function button(id, text, fn, style='secondary') {
    const b = document.createElement('button');
    b.type='button';
    b.className=style;
    b.id=id;
    b.textContent=text;
    b.onclick=fn;
    return b;
  }

  function shareButtons(code, pin, label) {
    const row=document.createElement('div');
    row.className='dispatch-actions';
    const msg=document.createElement('small');
    msg.setAttribute('role','status');
    const copy = async () => {
      try {
        await navigator.clipboard.writeText(pin);
        msg.textContent='Password copied';
      } catch {
        const range=document.createRange();
        range.selectNodeContents(code);
        const selection=window.getSelection();
        selection.removeAllRanges();
        selection.addRange(range);
        msg.textContent='Touch and hold the password to copy it.';
      }
    };
    const share = async () => {
      if (!navigator.share) return copy();
      try {
        await navigator.share({title:'Trent Saves Christmas', text:label+' · Password '+pin,
          url:location.origin+location.pathname});
      } catch (error) {
        if (error.name !== 'AbortError') await copy();
      }
    };
    row.append(button('copy-password','Copy password',copy),
      button('share-password','Share',share));
    code.after(row,msg);
  }

  function newGame(start) {
    const current=read();
    if (!current.save || window.confirm('Start a new campaign? Your saved game stays available until you choose to replace it.')) {
      sessionSave=null;
      start();
    }
  }

  function home(section, form, start) {
    sessionSave=null;
    const current=read();
    const save=current.save;
    const panel=document.createElement('div');
    panel.className='save-home';
    const status=document.createElement('small');
    status.setAttribute('role','status');
    if (current.error) status.textContent=current.error;
    else if (current.recovered) status.textContent='Recovered your previous save from backup.';
    else if (current.damaged) status.textContent='The save could not be read. Enter a password to unlock chapters.';
    if (save) {
      function load(retake) {
        function resumeMission(){
          sessionSave=current.raw;
          if (!save.next) return showEnding();
          if (!save.nextIndex) return openChapter(save.next.id);
          const play=score=>launchGame(save.next,score,{resumeIndex:save.nextIndex,flightLoadout:save.data.loadout});
          if (retake) retakeQuiz(save.next,save.data.score,play);
          else play(save.data.score);
        }
        if (save.next && Date.now()-save.data.savedAt>=86400000 && window.Headquarters)
          return Headquarters.recap(save,resumeMission);
        resumeMission();
      }
      const resume=button('continue-game',save.next?'Continue game':'Replay victory',()=>load(false),'primary');
      const where=document.createElement('span');
      where.textContent=save.label+' · '+save.title;
      const when=document.createElement('small');
      when.textContent=save.percent+'% complete · '+new Date(save.data.savedAt).toLocaleString(undefined,
        {month:'short',day:'numeric',hour:'numeric',minute:'2-digit'});
      resume.append(where,when);
      panel.append(resume);
      // Chapter boundaries already include the new chapter's normal quiz.
      if (save.next?.number && save.nextIndex) {
        panel.append(button('retake-save','Retake quiz',()=>load(true)));
        when.textContent+=' · Quiz '+save.data.score+'/10';
      }
      start.textContent='New game';
      start.className='secondary';
      form.querySelector('#pin').addEventListener('input', e=>{
        start.textContent=e.target.value.trim()?'Enter password':'New game';
      });
    }
    if (save) {
      const setting=button('auto-save-setting','',()=>{
        const latest=read();
        if (!latest.save || latest.raw!==current.raw) return showStart();
        const data={...save.data,auto:!save.data.auto};
        try {
          verifiedWrite(slot, JSON.stringify(data));
          showStart();
        } catch { status.textContent='Could not update auto-save. Check browser storage.'; }
      });
      setting.textContent='Auto-save '+(save.data.auto?'on':'off');
      setting.setAttribute('aria-pressed',String(save.data.auto));
      panel.append(setting);
    }
    if (panel.childElementCount || status.textContent) {
      panel.append(status);
      form.before(panel);
      section.classList.add('has-save-menu');
    }
  }

  function offer(run, advance) {
    const chapter=run.chapter;
    const last=run.levelIndex===run.levels.length-1;
    const data={version:1,chapter:chapter.id,level:run.levels[run.levelIndex].id,
      savedAt:Date.now(),score:run.score,auto:false};
    if (chapter.id==='frost' && !last) data.loadout=run.flightLoadout || ['laser'];
    const target=resolve(data);
    const current=read();
    const auto=current.save?.data.auto && sessionSave===current.raw;
    const startLabel=target.next?'Start '+target.next.kicker:'Watch victory film';
    const card=document.createElement(last?'dialog':'section');
    function leave(next) {
      if (card.open) card.close();
      next();
    }
    card.className='campaign-start dispatch';
    card.innerHTML='<div class="dispatch-art"><span>Mission complete</span></div>'+
      '<div class="dispatch-sheet"><p class="eyebrow"></p><h1 tabindex="-1"></h1>'+
      '<p class="dispatch-route"></p><div class="dispatch-share"></div>'+
      '<p class="save-result" role="status"></p><div class="save-options">'+
      '<label><input type="checkbox" id="auto-save"> Auto-save future levels</label></div></div>';
    const scenes=window.TrentChapterScenes?.[chapter.id];
    const shot=scenes?.[last?'chapterEnd':run.levelIndex===0?'afterFirst':'afterSecond']?.[0];
    if (shot) card.querySelector('.dispatch-art').style.backgroundImage='url("./'+(shot.art.startsWith('assets/')?shot.art:'assets/chapter-scenes/'+shot.art)+'")';
    card.querySelector('.eyebrow').textContent=chapter.kicker+' · Level '+(run.levelIndex+1)+' · '+target.percent+'%';
    const title=card.querySelector('h1');
    title.textContent=last?'Chapter complete':'Save your progress?';
    card.querySelector('.dispatch-route').textContent=target.next?'Next up · '+target.label+' · '+target.title:'Trent saved Christmas!';
    const options=card.querySelector('.save-options');
    const check=card.querySelector('#auto-save');
    const status=card.querySelector('.save-result');
    if (last) {
      card.setAttribute('aria-labelledby','next-chapter-title');
      card.oncancel=event=>event.preventDefault();
      title.id='next-chapter-title';
      card.querySelector('.dispatch-art span').textContent=chapter.kicker+' complete';
      if (target.next) {
        card.querySelector('.eyebrow').textContent=target.percent+'% complete · '+target.next.kicker+' next';
        title.textContent=target.next.title;
        card.querySelector('.dispatch-route').textContent='Level 1 · '+target.title;
      } else title.textContent='Campaign complete';
      const area=card.querySelector('.dispatch-share');
      const pin=target.next?.pin || COMPLETION_PIN;
      area.innerHTML='<small>Shareable password</small><p class="pin-code"></p>';
      const code=area.querySelector('.pin-code');
      code.textContent=pin;
      shareButtons(code,pin,target.next?.kicker || 'All chapters');
      status.textContent='Save progress on this device?';
    }
    if(run.earnedMedal)card.querySelector('.dispatch-art span').textContent+=' · '+run.earnedMedal;
    function save(quit) {
      const previous=read();
      const overwrites=previous.save && (sessionSave!==previous.raw || previous.save.cleared>=target.cleared);
      if (overwrites && !window.confirm('Replace your saved game at '+previous.save.label+
          ' ('+previous.save.percent+'%) with '+target.label+' ('+target.percent+'%)?')) return;
      data.auto=check.checked;
      if (!write(data,previous)) {
        status.textContent=previous.error || 'Save failed. Free some browser storage and retry, or continue without saving.';
        return;
      }
      window.TrentSfx?.play('stamp');
      status.classList.add('verified');
      status.textContent='Saved on this device';
      options.replaceChildren();
      if (last && auto && !quit) {
        options.append(button('continue-saved',startLabel,()=>leave(advance),'primary'),
          button('quit-saved','Start screen',()=>leave(showStart)));
      } else {
        setTimeout(()=>{if(card.isConnected)leave(quit?showStart:advance);},750);
      }
    }
    options.append(button('save-continue',last?(target.next?'Save & start '+target.next.kicker:'Save & watch victory film'):'Save & continue',()=>save(false),'primary'),
      button('save-quit','Save & quit',()=>save(true)),
      button('skip-save',last?startLabel+' without saving':'Continue without saving',()=>leave(advance)));
    campaignRoot.replaceChildren(card);
    campaignRoot.hidden=false;
    window.scrollTo(0,0);
    if (last) card.showModal();
    title.focus({preventScroll:true});
    window.TrentSfx?.play('paper');
    if (!auto && !matchMedia('(prefers-reduced-motion: reduce)').matches) {
      for (const delay of [90, 205, 320]) setTimeout(()=>{
        if (card.isConnected && check.isConnected) window.TrentSfx?.play('knock', .3);
      },delay);
    }
    if (auto && current.save.cleared<target.cleared) {
      check.checked=true;
      save(false);
    }
  }

  // Passwords open a chapter and earlier replays. Only a validated bookmark
  // opens completed levels inside the current chapter. Scores grant no access.
  function access(){
    const save=read().save;
    const pin=readStoredPin();
    const unlocked=pin===COMPLETION_PIN?33:(byId(PIN_TO_ID[pin])?.number??-1)*3;
    const last=Math.max(unlocked,save?.cleared??-1);
    const chapter=Math.min(CHAPTERS.length-1,Math.floor(last/3));
    return {save,last,chapter,won:last===33};
  }
  function improveScore(chapter, score) {
    const current=read();
    if (!sessionSave || current.raw!==sessionSave || current.save?.data.chapter!==chapter.id ||
        current.save.data.score>=score) return true;
    return write({...current.save.data,score},current);
  }
  return {home,newGame,offer,shareButtons,read,resolve,access,improveScore,
    importSave(data){return write(data,read());}
  };
})();
