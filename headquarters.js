'use strict';
// Campaign extras share the standard level manifest, film players and mission log.
window.Headquarters=(()=>{
  const make=(tag,text,cls)=>{
    const el=document.createElement(tag);
    if(text!=null)el.textContent=text;
    if(cls)el.className=cls;
    return el;
  };
  function button(label,fn,cls=''){
    const b=make('button',label,cls);
    b.type='button';
    b.onclick=fn;
    return b;
  }
  const pad=n=>String(n).padStart(2,'0');
  const scenes=(ch,i)=>TrentChapterScenes[ch.id][['afterFirst','afterSecond','chapterEnd'][i]];
  const picture=shot=>shot.art.startsWith('assets/')?shot.art:'assets/chapter-scenes/'+shot.art;
  const medal=r=>!r?'Unplayed':r.score>=9300?'Gold':r.score>=8500?'Silver':'Bronze';
  const missions=()=>CHAPTERS.flatMap(ch=>TrentLevels[ch.id].map((level,i)=>({
    ch,level,i,number:ch.number*3+i,record:records[level.id]
  })));
  function progress(){
    // Only the active bookmark grants HQ access. Its next mission is playable
    // through Continue, but its story and rewards have not been earned yet.
    const save=TrentSaves.read().save;
    const last=save?.cleared??0;
    const list=missions();
    const won=!!save&&!save.next;
    const chapter=won?CHAPTERS.length-1:save?.next?.number??-1;
    for(const m of list)if(m.number>=last)m.record=null;
    return {save,last,list,won,chapter,clears:last};
  }
  let page,media,installRequest;
  const views={honours:'Hall of heroes',room:'Command headquarters',map:'Campaign map',journal:'Field journal',theater:'Film theater',
    radio:'Christmas metal',trophies:'Trophy room',controls:'Controls',files:'Save transfer',plus:'New Game Plus',install:'Install game',recap:'Previously',result:'Mission report'};
  window.addEventListener('beforeinstallprompt',e=>{e.preventDefault();installRequest=e;});
  window.addEventListener('storage',event=>{
    if(event.key!==null&&!['trent-campaign-save','trent-campaign-save-backup'].includes(event.key))return;
    if(page?.open){leave();showStart();open();}
    else if(document.querySelector('#headquarters-open')&&!campaignRoot.hidden)showStart();
  });
  function stopMedia(){
    if(!media)return;
    media.pause();media.removeAttribute('src');media.load();
    TrentAudioSettings.release(media);media=null;
    TrentMusic.archive(false);
  }
  function leave(){
    stopMedia();
    page?.close();page?.remove();page=null;
  }
  function go(fn){leave();fn();}
  function back(view,arg){
    const resume=()=>{showStart();open(view,arg);};
    resume.menuLabel=views[view];
    return resume;
  }
  function open(view='room',arg){
    leave();
    const dialog=page=make('dialog',null,'hq');
    dialog.id='headquarters';dialog.dataset.view=view;
    dialog.setAttribute('aria-labelledby','hq-title');
    dialog.oncancel=e=>{e.preventDefault();view==='room'||view==='recap'?leave():open();};
    const head=make('div',null,'hq-head');
    const title=make('h2',views[view]);title.id='hq-title';
    head.append(button(view==='room'||view==='recap'?'Home':'‹ HQ',view==='room'||view==='recap'?leave:()=>open()),title,
      button('Close',leave));
    const body=make('section',null,'hq-body');
    dialog.append(head,body);
    document.body.append(dialog);
    const info=progress();
    screens[view](body,info,arg);
    dialog.showModal();
    body.scrollTop=0;
  }
  function home(section){
    const {list,won,last}=progress();
    const entry=button('Headquarters',()=>open(),'hq-entry');
    entry.id='headquarters-open';
    if(last>0){
      const reached=last;
      const route=list[Math.min(32,reached)],previous=list[reached-1];
      const ribbon=make('span',won?'Christmas restored':route.ch.kicker+' · '+route.level.title);
      entry.append(ribbon);
      section.classList.add('hq-season');
      section.style.setProperty('--hq-sky',won?'#ab611d66':reached>=21?'#76212055':'#21718c44');
      section.style.setProperty('--hq-landscape','url("'+(won?'assets/headquarters.webp':picture(scenes(previous.ch,previous.i)[0]))+'")');
    }
    section.append(entry);
  }
  function intro(body,label,description){
    body.append(make('p',label,'hq-label'),make('p',description,'hq-copy'));
  }
  function room(body,{won,clears,list}){
    const set=make('div',null,'hq-room');
    if(won)set.classList.add('hq-victory');
    set.append(make('div',null,'hq-snow'),make('div',null,'hq-hearth'));
    const nav=make('div',null,'hq-nav');
    const items=[['map','Map',18,28],['trophies','Medals',79,25],['journal','Journal',20,66],
      ['radio','Radio',46,51],['theater','Films',67,58],['files','Files',40,87]];
    for(const [v,name,x,y] of items){
      const number=String(nav.childElementCount+1);
      const b=button(number,()=>open(v),'hq-pin');
      b.title=name;b.setAttribute('aria-label',name);
      b.style.left=x+'%';b.style.top=y+'%';set.append(b);
      const destination=button(views[v],()=>open(v));
      destination.dataset.pin=number;
      destination.setAttribute('aria-label',views[v]);
      nav.append(destination);
    }
    const pet=button('Pet Mack',()=>{
      TrentSfx.play('bark',.65);
      message.textContent=['Mack rolls over for a belly rub.','His ears perk up. He knows that whistle.','Mack rests his chin on your boot.'][pats++%3];
      set.classList.toggle('hq-awake');
    },'hq-pin');
    let pats=0;
    pet.setAttribute('aria-label','Pet Mack');pet.title='Pet Mack';
    pet.textContent=String.fromCharCode(9829);
    pet.classList.add('hq-pet');
    pet.style.left='83%';pet.style.top='87%';
    set.append(pet);
    const message=make('p',won?'Christmas is safe. Mack finally gets to sleep.':
      clears+' / 33 missions cleared   ·   '+list.filter(m=>medal(m.record)==='Gold').length+' gold','hq-label');
    message.setAttribute('role','status');
    for(let i=0;i<Math.floor(clears/3);i++){
      const star=make('span','★','hq-star');star.style.left=34+i*3.4+'%';set.append(star);
    }
    for(const key of ['honours','controls','plus','install'])nav.append(button(views[key],()=>open(key)));
    body.append(set,message,nav);
  }
  const pins=[[13,78],[23,61],[14,34],[31,23],[39,46],[43,72],[57,82],[64,60],[77,50],[70,25],[87,20]];
  function map(body,{last,list,save,chapter:current,won},selected){
    if(current<0)intro(body,'Campaign map locked','Save after a mission to open the campaign map.');
    const index=Math.max(0,Math.min(current,selected??save?.next?.number??current));
    const paper=make('div',null,'hq-map');
    const ns='http://www.w3.org/2000/svg',svg=document.createElementNS(ns,'svg');
    svg.setAttribute('viewBox','0 0 100 56');svg.setAttribute('preserveAspectRatio','none');
    const path=document.createElementNS(ns,'polyline');
    path.setAttribute('points',pins.map(([x,y])=>x+','+y*.56).join(' '));
    svg.append(path);paper.append(svg);
    paper.style.setProperty('--blackout',String(.54*(1-last/33)));
    const detail=make('div',null,'hq-detail');
    function select(n){
      const ch=CHAPTERS[n];
      paper.querySelectorAll('button').forEach((el,i)=>el.setAttribute('aria-pressed',i===n));
      detail.replaceChildren(make('h3',ch.kicker+' · '+ch.title));
      if(n>current){
        detail.replaceChildren(make('h3',ch.kicker+' · Locked'));
        return;
      }
      const resume=save?.next===ch;
      if(resume)detail.append(button('Continue saved mission',()=>go(()=>document.querySelector('#continue-game').click()),'hq-gold'));
      if(resume && document.querySelector('#retake-save')){
        detail.append(button('Retake quiz before continuing',()=>go(()=>document.querySelector('#retake-save').click())));
      }
      if(!resume||save.nextIndex>0){
        detail.append(button(n<current||last===33?'Replay chapter':'Start chapter',()=>go(()=>{
          if(n===current&&last<33)openChapter(ch.id);
          else openChapter(ch.id,{skipQuiz:true,returnToMenu:back('map',n)});
        }),resume?'':'hq-gold'));
      }
      const rows=make('div',null,'hq-missions');
      detail.append(rows);
      for(const m of list.filter(m=>m.ch===ch)){
        const saved=resume&&m.i===save.nextIndex;
        const can=m.number<last;
        const row=button((m.i+1)+' · '+m.level.title,()=>go(()=>launchGame(ch,0,{returnToMenu:back('map',n),selectedLevel:m.i})));
        row.disabled=!can&&!saved;
        if(saved&&!can)row.onclick=()=>go(()=>document.querySelector('#continue-game').click());
        row.append(make('small',m.record?medal(m.record)+' · '+clockText(m.record.best):can?'Replay':saved?'Continue':'Locked'));
        rows.append(row);
      }
    }
    pins.forEach(([x,y],i)=>{
      const b=button(i||'P',()=>select(i),i===current?'current':i>current?'locked':'');
      if(last>=(i+1)*3)b.classList.add('liberated');
      b.setAttribute('aria-label',CHAPTERS[i].kicker+' '+CHAPTERS[i].title);
      b.style.left=x+'%';b.style.top=y+'%';paper.append(b);
    });
    body.append(paper,detail);
    select(index);
    if(current>=0){
      const share=make('details',null,'menu-password');
      const code=make('p',won?COMPLETION_PIN:CHAPTERS[current].pin,'pin-code');
      share.append(make('summary','Share chapter password'),code);
      TrentSaves.shareButtons(code,code.textContent,won?'All chapters':CHAPTERS[current].kicker);
      body.append(share);
    }
  }
  function honours(body,{last,won}){
    const earned=window.TrentHonours.slice(0,Math.floor(last/3));
    if(!earned.length)return intro(body,'No decorations yet','Save at the end of the prologue to hang the first ornament.');
    const image=(name,alt)=>{
      const img=make('img');
      img.src='assets/legend/'+name+'.webp';
      img.alt=alt;
      return img;
    };
    const title=make('h3',won?'Savior of Christmas':'Trent Ungerer · Service record');
    const lead=make('div',null,'honour-lead');
    const portrait=earned.length<2?'rescue':earned.length<5?'avalanche':earned.length<8?'trestle':won?'medals':'gate';
    lead.append(image(portrait,'Trent on campaign'),title);
    body.append(lead);
    const nav=make('div',null,'honour-tabs');
    const display=make('section',null,'honour-display');
    const pages=['Medal wall','Field post','Mack','Enemy file','Tree'];
    let selected=earned.length-1;
    const treePins=[[50,20],[40,34],[60,34],[29,50],[50,49],[71,50],[37,65],[63,65],[19,79],[50,80],[81,79]];
    function show(section){
      nav.querySelectorAll('button').forEach((b,i)=>b.setAttribute('aria-pressed',i===section));
      display.replaceChildren();
      const rack=make('div',null,section===4?'honour-tree':'honour-wall');
      const detail=make('section',null,'honour-detail');
      detail.setAttribute('aria-live','polite');
      const select=make('select');
      select.setAttribute('aria-label','Saved chapter');
      const render=()=>{
        const [award,headline,report,letter,author,wire,service,art]=earned[selected];
        const label=CHAPTERS[selected].kicker;
        select.value=String(selected);
        rack.querySelectorAll('button').forEach((b,i)=>b.setAttribute('aria-pressed',i===selected));
        detail.replaceChildren();
        if(section===1){
          const news=make('div',null,'honour-paper');
          news.append(make('small','THE WINTER DISPATCH  /  '+label),make('h3',headline),image(art,headline),make('p',report));
          const mail=make('div',null,'honour-letter');
          mail.append(make('strong','Dear Trent,'),make('p',letter),make('i','— '+author));
          detail.append(news,mail);
        }else if(section===2){
          detail.append(image(selected===10?'medals':'promise','Trent and Mack'),make('h3','Mack · Left wing'),
            make('p','English bulldog · Tag engraved TRENT'),make('p',service));
        }else if(section===3){
          detail.append(make('strong','CLASSIFIED  /  INTERCEPT '+pad(selected+1),'intercept'),
            make('h3',selected>=3?'The Ghost of Christmas':'Unidentified courier'),
            make('p','“'+wire+'”'),make('small',label+'  ·  Translated by Buddy'));
        }else{
          detail.append(make('small',label),make('h3',award),make('p',report));
        }
      };
      earned.forEach(([award,,,,,,,art],i)=>{
        select.add(new Option(CHAPTERS[i].kicker,i));
        if(section!==0&&section!==4)return;
        const b=button('',()=>{selected=i;render()});
        b.setAttribute('aria-label',award);
        if(section===4){
          b.append(image(art,''));
          b.style.left=treePins[i][0]+'%';
          b.style.top=treePins[i][1]+'%';
        }else{
          b.append(image(art,''),make('small',award));
        }
        rack.append(b);
      });
      select.onchange=()=>{selected=Number(select.value);render()};
      if(rack.childElementCount)display.append(rack);
      else display.append(select);
      display.append(detail);
      if(won&&section===4)display.append(image('keepsakes','Trent’s helmet, hockey stick, decorations and Mack’s collar by the Book of Christmas Heroes.'));
      render();
    }
    pages.forEach((name,i)=>nav.append(button(name,()=>show(i))));
    body.append(nav,display);
    show(0);
  }
  function journal(body,{list,last},selected){
    const available=list.slice(0,last);
    if(!available.length)return intro(body,'No entries yet','Save after your first mission to open Trent’s journal.');
    const page=make('article',null,'hq-paper');
    const choice=make('select');choice.setAttribute('aria-label','Journal entry');
    for(const m of available)choice.append(new Option(pad(m.number+1)+' · '+m.level.title,m.number));
    choice.value=String(selected??available.at(-1).number);
    const previous=button('Previous entry',()=>turn(-1));
    const next=button('Next entry',()=>turn(1));
    function turn(step){
      choice.selectedIndex+=step;
      read();
      body.scrollTop=0;
    }
    function read(){
      previous.disabled=choice.selectedIndex===0;
      next.disabled=choice.selectedIndex===available.length-1;
      const m=list[Number(choice.value)],shots=scenes(m.ch,m.i);
      const image=make('img');image.src=picture(shots[0]);image.alt='';
      page.replaceChildren(image,make('small',m.ch.kicker+'  /  Entry '+pad(m.number+1)),make('h3',m.level.title),
        make('p',entries[m.number]),make('em','— Trent'),make('p',shots.at(-1).line,'hq-intel'));
    }
    choice.onchange=read;
    body.append(make('p',available.length+' / '+list.length+' entries written','hq-label'),choice,page,previous,next);
    read();
  }
  const entries=[
    "Salt in my eyes, sand under my cuffs. I kept one hand on the packets all the way to the ridge.",
    "I could hear the men calling through the surf. I still hear them when the guns stop.",
    "Made it past the wall. I counted the men who came through with me twice.",
    "The message came apart in my gloves. Every scrap was worth the climb.",
    "I read the gaps in the trees the way I used to read the defence on the ice.",
    "When the last lamps went out, the sky looked bigger than it had any right to.",
    "The scouts tried to box me in. I cut across them like I was chasing a loose puck.",
    "I could smell hot metal through the cold. The workshop was close.",
    "I kept my hands on the controls until the engines stopped shaking.",
    "I still feel that pump handle in my shoulders. The rails sang before the engines came into view.",
    "We were moving too fast to look back. I watched the far end of the track.",
    "At the loading spur I finally let my fingers uncurl.",
    "Mack found the trail before I could even get the snow out of my eyes.",
    "The parcels looked so ordinary. It made me furious to see them behind wire.",
    "Rudolph came through that gate with Mack at his heels. What a pair.",
    "I pulled the first switch and felt the whole yard shift under my boots.",
    "Every time a train cleared the tower, I could see another stretch of the line.",
    "I watched the rescue train disappear into the dark. I wanted to climb aboard.",
    "Buddy spotted things from that shelf the rest of us walked straight past.",
    "I owe that little scout more than a thank-you. He risked everything for those papers.",
    "I folded the last dispatch small enough to fit under my glove.",
    "Everything sounds close in those passages. I trusted Mack’s nose more than my ears.",
    "I counted doors and marked every turn. I wasn’t leaving anyone down there.",
    "I hope Rudolph remembers the sound of that door opening more than the sound of it closing.",
    "Santa told me later how he got through the cells. He left out what it cost him.",
    "I saw the yard after the fighting. Those guards picked the wrong man to corner.",
    "Seeing him on his feet meant more than any medal ever could.",
    "I recognised the paper on one of the boxes. We used to save it for the next year.",
    "I never thought I’d be so glad to hear the wrapping line running.",
    "The runners sank into the snow as the last parcels went aboard.",
    "Frost on the tiles. I kept my knees bent like I was back on the rink.",
    "The lanterns went on and on. Every roof brought me one house closer to home.",
    "For one quiet minute I could hear the bells again. We brought Christmas home."
  ];

  function theater(body,{list,last,won},selected=0){
    const done=()=>back('theater',selected)();
    done.menuLabel=views.theater;
    const play=(label,fn)=>button(label,()=>go(fn));
    body.append(play('Opening credits',()=>showOpeningFilm(done,CAST_FILM)));
    if(!last)return intro(body,'Chapter films locked','Save after a mission to unlock its films.');
    const picker=make('select');picker.setAttribute('aria-label','Film chapter');
    const reels=make('div',null,'hq-nav');
    for(const ch of CHAPTERS){
      const option=new Option(ch.kicker+' · '+ch.title,ch.number);
      option.disabled=ch.number*3>=last;
      picker.add(option);
    }
    function load(){
      if(media){const old=media;stopMedia();old.remove();}
      selected=Number(picker.value);
      const ch=CHAPTERS[selected];
      reels.replaceChildren(play('Chapter film',()=>playIntro(ch,done)));
      for(const m of list.filter(m=>m.ch===ch)){
        const start=play(m.level.title,()=>playLevelFilm(ch,m.i,m.level,done));
        const end=play('After '+m.level.title,()=>playChapterScenes(ch,m.i,done));
        start.disabled=m.number>=last;
        end.disabled=m.number>=last;
        reels.append(start,end);
      }
      if(won&&selected===10){
        reels.append(button('The Last Roof',()=>{
          if(media)return media.play();
          const video=media=make('video');
          video.controls=true;video.playsInline=true;video.muted=!TrentMusic.enabled();
          video.src='chimney-road/art/last-roof.mp4?v=legend-1';
          body.prepend(video);body.scrollTop=0;
          video.onerror=()=>{
            if(media!==video)return;
            stopMedia();
            video.replaceWith(make('p','Film unavailable. Check your connection and try again.','hq-copy'));
          };
          TrentMusic.archive(true);
          video.onended=()=>{stopMedia();video.remove();};
          video.play().catch(()=>{});
        }));
      }
    }
    picker.value=String(Math.min(selected,Math.floor((last-1)/3)));picker.onchange=load;
    body.append(picker,reels);load();
    if(won)body.append(play('A hero’s welcome',()=>showEnding(done)));
    body.append(make('p','Save completed missions to unlock their films.','hq-copy'));
  }
  function radio(body,{list,last}){
    const tracks=TrentPlaylist.files;
    const audio=media=make('audio');
    audio.controls=true;
    const sleeve=make('div',null,'hq-sleeve');
    const name=make('h3','Christmas metal');
    const status=make('p','Choose a track.','hq-label');
    sleeve.append(name,status);
    const deck=make('div',null,'hq-nav');
    let current=-1;
    const title=f=>f.slice(3,-4).replaceAll('-',' ').replace(/\b\w/g,c=>c.toUpperCase());
    function tune(n){
      current=(n+tracks.length)%tracks.length;
      const f=tracks[current];
      TrentMusic.archive(true);
      audio.src='assets/audio/christmas-metal/playlist-songs/'+f;
      name.textContent=title(f);
      status.textContent='Track '+pad(current+1)+' / '+tracks.length;
      sleeve.style.backgroundImage='linear-gradient(90deg,#07111cec,#08101c44),url("'+(last>0?picture(scenes(list[current%last].ch,list[current%last].i)[0]):'assets/headquarters.webp')+'")';
      [...deck.children].forEach((b,i)=>b.setAttribute('aria-pressed',i===current));
      audio.play().catch(()=>{if(audio===media)status.textContent='Press play to listen.';});
    }
    audio.onended=()=>tune(current+1);
    tracks.forEach((f,i)=>deck.append(button(pad(i+1)+' · '+title(f),()=>tune(i))));
    body.append(sleeve,audio,button('Previous',()=>tune(current<0?16:current-1)),button('Next',()=>tune(current+1)),deck);
  }
  function trophies(body,{list,clears},selected){
    const gold=list.filter(m=>medal(m.record)==='Gold').length;
    const clean=list.filter(m=>m.record&&(m.record.clean||!m.record.hits)).length;
    const awards=list.map(m=>[m.level.title,'Clear '+m.ch.kicker+' · '+(m.i+1),!!m.record]);
    for(const ch of CHAPTERS){
      awards.push([ch.title+' veteran','Clear all three missions',list.filter(m=>m.ch===ch).every(m=>m.record)]);
    }
    awards.push(['Unscathed','Clear a mission without a hit',clean>0],
      ['Ice in the veins','Ten different clean missions',clean>=10],
      ['Gold rush','Five gold medals',gold>=5],
      ['Christmas hero','Clear all 33 missions',clears===33],
      ['Full honours','Earn gold on every mission',gold===33],
      ['Second watch','Complete New Game Plus',list.every(m=>m.record?.plus)]);
    intro(body,awards.filter(a=>a[2]).length+' / 50 achievements · '+gold+' gold',
      'Every clear earns bronze. Silver starts at 8,500 mission points and gold at 9,300. The score starts at 10,000 and loses 5 per second and 150 per hit.');
    const rack=make('div',null,'hq-rack');
    awards.forEach(([title,condition,earned],i)=>{
      const m=list[i],r=m?.record;
      const item=make('details',null,'hq-award '+(earned?r?medal(r):'honour':'locked'));
      const label=make('summary',title);
      label.prepend(make('span',earned?['★','✦','✚','◆'][i%4]:'·','hq-badge'));
      label.append(make('small',earned?(r?medal(r):'Awarded'):'Locked'));
      item.append(label,make('p',condition));
      if(r)item.append(make('p',clockText(r.best)+' best · '+r.score+' points · '+r.clears+' clears'),
        button('Replay',()=>go(()=>launchGame(m.ch,0,{selectedLevel:m.i,returnToMenu:back('trophies',i)}))));
      rack.append(item);
    });
    body.append(rack);
    if(selected!=null){
      const item=rack.children[selected];
      item.open=true;
      requestAnimationFrame(()=>{if(item.isConnected)item.scrollIntoView({block:'center'});});
    }
  }
  function plus(body,{list,won}){
    if(!won)
      return intro(body,'New Game Plus · Locked','Finish The Chimney Road to unlock a second tour.');
    const next=list.find(m=>!m.record?.plus);
    intro(body,list.filter(m=>m.record?.plus).length+' / 33 veteran missions',
      'Clear each mission with at most one hit and beat the posted time. Your target is your personal best plus 15%, with at least 10 seconds of grace. Unrecorded missions allow five minutes. Your original campaign save stays intact.');
    if(!next)body.append(make('h3','Second watch complete!'));
    for(const m of list){
      const limit=m.record?Math.ceil(m.record.best+Math.max(10,m.record.best*.15)):300;
      const play=button(pad(m.number+1)+' · '+m.level.title+' · '+clockText(limit)+(m.record?.plus?' ✓':''),
        ()=>go(()=>launchGame(m.ch,0,{plus:limit,selectedLevel:m.i,returnToMenu:back('plus')})),
        m===next?'hq-gold':'');
      play.disabled=m!==next&&!m.record?.plus;
      body.append(play);
    }
  }
  function result(run,report){
    const passed=report.seconds<=run.plus && report.hits<=1;
    showStart();
    open('result',{run,report,passed});
  }
  function reportScreen(body,info,{run,report,passed}){
    if(!info.won)return plus(body,info);
    intro(body,passed?'Veteran mission cleared':'Try again',
      clockText(report.seconds)+' of '+clockText(run.plus)+' · '+report.hits+' hits · Limit 1');
    body.append(button('Second tour',()=>open('plus'),'hq-gold'),
      button('Retry this target',()=>go(()=>launchGame(run.chapter,0,{plus:run.plus,selectedLevel:run.levelIndex,returnToMenu:back('plus')}))));
  }
  function recapScreen(body,info,{save,resume}){
    const m=info.list[save.cleared-1],shots=scenes(m.ch,m.i);
    const image=make('img');image.src=picture(shots[0]);image.alt='';
    const next=button('Skip recap · Continue',()=>go(resume),'hq-gold');
    body.append(next,image);
    intro(body,m.level.title,shots[0].line+' '+shots.at(-1).line);
    body.append(button('Continue · '+save.title,()=>go(resume)));
  }
  function files(body,{save,list}){
    intro(body,'Local campaign',save?save.label+' · '+save.title:'No bookmark yet. Use Save after a level or import a file.');
    const notice=make('p');notice.setAttribute('role','status');
    const download=button('Export save and medals',()=>{
      const data={version:1,save:save.data,records:Object.fromEntries(list.filter(m=>m.record).map(m=>[m.level.id,m.record]))};
      const url=URL.createObjectURL(new Blob([JSON.stringify(data)],{type:'application/json'}));
      const a=make('a');a.download='Trent-Christmas-'+save.cleared+'.json';a.href=url;
      body.append(a);a.click();a.remove();setTimeout(()=>URL.revokeObjectURL(url),60000);
    });
    download.disabled=!save;
    const upload=make('input');upload.type='file';upload.accept='.json,application/json';
    upload.setAttribute('aria-label','Choose a campaign file');
    upload.onchange=async()=>{
      const file=upload.files[0];if(!file)return;
      try{
        if(file.size>100000)throw Error();
        const data=JSON.parse(await file.text());
        const target=TrentSaves.resolve(data.save);
        if(data.version!==1||!target||!data.records||Array.isArray(data.records)||typeof data.records!=='object')throw Error();
        const incoming={};
        for(const [id,r] of Object.entries(data.records)){
          if(!list.some(m=>m.level.id===id)||!r||!['best','score','clears','hits','time'].every(k=>Number.isSafeInteger(r[k])&&r[k]>=0)||
             !r.best||!r.clears||r.score>10000||r.time<r.best)throw Error();
          if(!list.some(m=>m.level.id===id&&m.number<target.cleared))continue;
          const old=records[id];
          incoming[id]={best:Math.min(old?.best??Infinity,r.best),score:Math.max(old?.score||0,r.score),
            clean:!!old?.clean||old?.hits===0||r.clean===true||r.hits===0,plus:!!old?.plus||r.plus===true,
            ...((old?.clears||0)>r.clears?{clears:old.clears,hits:old.hits,time:old.time}:{clears:r.clears,hits:r.hits,time:r.time})};
          const points=Math.max(old?.gameScore??-Infinity,Number.isFinite(r.gameScore)?r.gameScore:-Infinity);
          if(Number.isFinite(points))incoming[id].gameScore=points;
        }
        if(!body.isConnected||!confirm('Use '+target.label+' ('+target.percent+'%) as your bookmark? Your best medals will be kept.'))return;
        if(!TrentSaves.importSave(data.save)){notice.textContent='Storage unavailable. Import cancelled.';return;}
        Object.assign(records,incoming);
        try{localStorage.setItem(logKey,JSON.stringify(records));}
        catch{notice.textContent='Bookmark imported. Medals could not be saved.';return;}
        go(showStart);
      }catch{notice.textContent='Invalid campaign file. Choose a Trent save exported from this screen.';}
      finally{upload.value='';}
    };
    body.append(download,make('p','Transfer the JSON file to your other device, then choose it below.'),upload,notice);
  }
  function install(body){
    const apple=/iPad|iPhone|iPod/.test(navigator.userAgent)||(navigator.platform==='MacIntel'&&navigator.maxTouchPoints>1);
    intro(body,'Trent Saves Christmas',matchMedia('(display-mode: standalone)').matches||navigator.standalone?
      'Already running from the home screen.':apple?'In Safari choose Share, then Add to Home Screen.':'Open the browser menu and choose Install app or Add to Home Screen.');
    if(installRequest)body.append(button('Install game',async e=>{
      const prompt=installRequest;installRequest=null;e.currentTarget.disabled=true;await prompt.prompt();
    },'hq-gold'));
    body.append(make('p','An internet connection is required. Export your save before changing browsers or devices.'));
  }

  function controls(body){
    intro(body,'Touch layout','Changes apply next time you enter a mission. Direct flight steering stays full screen. Full-width controls keep their width.');
    const key='trent-touch-v1';
    let prefs={};
    try{prefs=JSON.parse(localStorage.getItem(key))||{};}catch{}
    const preview=make('div',null,'hq-preview');
    for(const text of ['◀  ▶','Jump'])preview.append(make('span',text));
    body.append(preview);
    const status=make('p','', 'hq-label');
    const inputs=[];
    function apply(){
      const {size,lift,inset,opacity}=prefs;
      preview.style.setProperty('--size',size/100);
      preview.style.setProperty('--lift',lift+'px');
      preview.style.setProperty('--inset',inset+'px');
      preview.style.setProperty('--alpha',opacity/100);
    }
    for(const [name,label,min,max,def] of [['size','Button size (%)',90,115,100],['lift','Height above default (px)',0,42,0],['inset','Side spacing (px)',0,24,0],['opacity','Opacity (%)',55,100,100]]){
      const row=make('label',label,'hq-slider');
      const slider=make('input');slider.type='range';slider.min=min;slider.max=max;slider.value=prefs[name]??def;
      const out=make('output');
      const sync=()=>{prefs[name]=Number(slider.value);out.value=slider.value;};
      sync();slider.oninput=()=>{sync();apply();};
      inputs.push(()=>{slider.value=def;sync();});
      row.append(out,slider);body.append(row);
    }
    apply();
    function save(){
      try{localStorage.setItem(key,JSON.stringify(prefs));status.textContent='Layout saved';}
      catch{status.textContent='Device storage unavailable';}
    }
    body.append(button('Save layout',save,'hq-gold'),button('Reset',()=>{inputs.forEach(fn=>fn());apply();save();}),status);
  }
  const screens={honours,room,map,journal,theater,radio,trophies,controls,files,plus,install,recap:recapScreen,result:reportScreen};
  return {home,medal,result,recap:(save,resume)=>open('recap',{save,resume})};
})();
