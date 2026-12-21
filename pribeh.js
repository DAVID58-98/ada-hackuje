(() => {
  'use strict';
  const $ = sel => document.querySelector(sel);
  const story = $('#pribeh'), screen = $('.screen'), frame = $('.frame'), film = $('#film');
  const still = $('#still'), controls = $('.controls'), onward = $('#onward');
  const air = $('#air'), sun = air.getContext('2d');
  const reduce = matchMedia('(prefers-reduced-motion: reduce)');
  const clamp = (v,lo=0,hi=1) => Math.min(hi,Math.max(lo,v));
  const smooth = (lo,hi,x) => {const a=clamp((x-lo)/(hi-lo));return a*a*(3-2*a)};
  const portrait=matchMedia('(aspect-ratio < 1/1)'), mobileStill=$('#mobileStill');
  let vertical=portrait.matches;
  const wideStops=[0,5.67,17.5,22.29,27.42,38.33,44.96],tallStops=[0,5,11.67,20.5,27,39.8,45];
  const steps=()=>vertical?[5,9.7,12.5,17,21,26.8,30.6,39.9,45]:[5.7,13.2,18.3,22,27.1,37.5,45];
  // The final sample at 45.0 s is a real frame in this clip.
  const length = 45;
  let fallback = false, started = false, ready = false;
  let w=0,h=0,route=0,previousTime=-1, inView=true, lastPoster=0;
  let hoverX=0,hoverY=0,mx=0,my=0, needsPaint=true, lastLight=0;
  let last=0, requested=0, cursor=0, seekingSince=0, mediaTime=0;
  let ux=-1,run=0, distance=0;
  const mq = matchMedia('(pointer: fine)');
  const sections=[...document.querySelectorAll('main > section:not(#pribeh), footer')];
  let reading=null, headerHeight=0;
  // Při návratu z článku není potřeba stahovat celý úvodní film.
  let deferFilm=!!location.hash && location.hash!=='#pribeh';
  const stars=Array.from({length:84},()=>({x:Math.random(),y:Math.random(),z:Math.random(),a:Math.random()*6.28}));
  function initFilm(){
    if(started || fallback || deferFilm || !inView || reduce.matches || navigator.connection?.saveData) return;
    started=true;
    film.defaultMuted=film.muted=true;
    const compact = Math.min(innerWidth,innerHeight)<600 || innerWidth<1000;
    film.src=vertical?'media/bavlna-9x16.mp4':compact?'media/bavlna-m.mp4':'media/bavlna.mp4';
    film.load();
  }
  function dimensions(){
    const changed=vertical!==portrait.matches;
    const time=requested;
    const inStory=route>0 && distance<=route+1;
    const rotated=changed && w!==screen.clientWidth;
    w=screen.clientWidth;h=screen.clientHeight;
    route=Math.max(1,story.offsetHeight-h);
    headerHeight=parseFloat(getComputedStyle(document.documentElement).scrollPaddingTop)||0;
    if(changed){
      vertical=portrait.matches;
      ready=started=fallback=false;lastPoster=-1;ux=-1;
      requested=cursor=time;
      if(inStory)window.scrollTo(0,Math.round(route*time/length));
      else if(rotated && reading){
        const {section,fraction}=reading;
        window.scrollTo(0,Math.round(section.offsetTop+section.offsetHeight*fraction-headerHeight));
      }
      mediaTime=setPhoto(time);
    }
    const scale=Math.min(devicePixelRatio||1,2);
    air.width=Math.floor(w*scale); air.height=Math.floor(h*scale);
    sun.setTransform(scale,0,0,scale,0,0);
    needsPaint=true;
    readScroll();
  }
  // Subject positions within the original 16:9 shot. Only pan where the screen crops it.
  const path=[
    [0,.661],[1.3,.661],[4.8,.644],[7,.634],[10.5,.625],[12.4,.63],
    [15,.563],[17,.532],[20,.5],[22.5,.498],[24.8,.55],[27.5,.5],
    [30,.687],[32.9,.452],[35.3,.64],[36.3,.609],[38,.532],[40.6,.5],[45,.495]
  ];
  // Interpolate without overshoot or a pause at every tracking point.
  const slope=path.map(([time,x],i)=>{
    if(!i||i===path.length-1)return 0;
    const before=(x-path[i-1][1])/(time-path[i-1][0]);
    const after=(path[i+1][1]-x)/(path[i+1][0]-time);
    return before*after>0?2*before*after/(before+after):0;
  });
  function fit(time){
    if(vertical){
      frame.style.setProperty('--focus','50% '+(34+16*smooth(9,16,time))+'%');return;
    }
    const visible=(w/h)/(16/9);
    let x=.5,y=.5;
    if(visible<1){
      let i=1;
      while(i<path.length-1 && path[i][0]<time)i++;
      const a=path[i-1],b=path[i],duration=b[0]-a[0],u=clamp((time-a[0])/duration);
      const focus=a[1]+(b[1]-a[1])*smooth(0,1,u)
        +duration*u*(1-u)*((1-u)*slope[i-1]-u*slope[i]);
      const wide=smooth(.3,.72,visible);
      const intro=1-smooth(1.0,4.0,time);
      const boll=smooth(9,12,time)-smooth(15,18,time);
      const aim=.5+(.035+.125*wide)*intro+.12*wide*boll;
      x=clamp((focus-visible*aim)/(1-visible));
    }else if(visible>1){
      // In landscape, follow the petals down, then prioritize the flower on the bag.
      const bloom=smooth(2,7,time)-smooth(10,13,time);
      const bag=smooth(33,37,time);
      y=.36+.39*bloom+bag*(.16+.25*smooth(.1,.24,1-1/visible));
    }
    frame.style.setProperty('--focus',x*100+'% '+y*100+'%');
  }
  function light(t,dt,time){
    if(reduce.matches){sun.clearRect(0,0,w,h);frame.style.transform='';return}
    const k=1-Math.exp(-dt/145);
    mx+=(hoverX-mx)*k;my+=(hoverY-my)*k;
    const open=1-smooth(13,20,time),power=.18+.82*open;
    const amount=Math.max(Math.abs(mx),Math.abs(my))*power;
    if(mq.matches&&amount>.001){
      const depth=Math.max(w,h)*1.5;
      frame.style.transform='perspective('+depth+'px) translate3d('+(-.31*mx*power)+'%,'+(-.34*my*power)+'%,0) scale('+(1+.021*amount)+') rotateY('+(mx*.55*power)+'deg) rotateX('+(-my*.42*power)+'deg)';
    }else frame.style.transform='';
    sun.clearRect(0,0,w,h);
    if(open<=.001)return;
    const seconds=t/1000;
    for(const s of stars){
      const z=1.5-((s.z+.028*time)%1.03), depth=.77/z;
      const x=w*(.58+(s.x-.48)*depth)+depth*(Math.sin(s.a+seconds*.4)*11-mx*24);
      const y=h*(.5+(s.y-.5)*depth)+depth*(Math.cos(s.a+seconds*.29)*7-my*18-time*5);
      const amount=(.6+.38*Math.cos(seconds*.99+s.a))*open;
      if(x<0||x>w||y<0||y>h) continue;
      sun.fillStyle='rgba(255,230,161,'+amount*.53+')';sun.beginPath();sun.arc(x,y,.88*depth,0,6.29);sun.fill();
      if(z<.75){sun.fillStyle='rgba(255,217,140,'+amount*.09+')';sun.beginPath();sun.arc(x,y,2.7*depth,0,6.29);sun.fill()}
    }
  }
  function setPhoto(t){
    const stops=vertical?tallStops:wideStops;
    let i=0;
    while(i<stops.length-1 && (stops[i]+stops[i+1])/2<t)i++;
    if(lastPoster!==i){
      if(vertical)mobileStill.srcset='media/mobil-'+i+'.jpg';
      else still.src='media/obraz-'+i+'.jpg';
      lastPoster=i;
    }
    still.hidden=false;
    return stops[i];
  }
  function requestFrame(t,now){
    if(!ready||reduce.matches||fallback){
      mediaTime=setPhoto(t);return;
    }
    if(film.seeking){
      if(now-seekingSince>360 && Math.abs(t-mediaTime)>1)mediaTime=setPhoto(t);
      return;
    }
    if(Math.abs(film.currentTime-t)>.021){
      seekingSince=now;
      film.currentTime=clamp(Math.round(t*24)/24,0,length);
    }else{
      mediaTime=film.currentTime; still.hidden=true;
    }
  }
  function syncHUD(t){
    const show=1-smooth(.4,2.7,t), sub=vertical?smooth(8.9,9.7,t)*(1-smooth(11.25,12.65,t)):smooth(10.3,11.9,t)*(1-smooth(14.55,16.35,t));
    screen.style.setProperty('--show',show);
    screen.style.setProperty('--sub',sub);
    const nextLabel=t>=44.45?'O mně':t>2?'Pokračovat':'Rolujte dolů';
    if(onward.firstElementChild.textContent!==nextLabel)onward.firstElementChild.textContent=nextLabel;
  }
  function animate(now){
    run=0;
    let dt=Math.min(75,Math.max(1,now-last));last=now;
    if(!inView){cursor=requested;return}
    const k=reduce.matches?1:1-Math.exp(-dt/88);
    cursor+=(requested-cursor)*k;
    if(Math.abs(cursor-requested)<.021)cursor=requested;
    requestFrame(cursor,now);
    if(needsPaint||mediaTime!==previousTime){
      fit(mediaTime);previousTime=mediaTime;
      needsPaint=false;
    }
    if(now-lastLight>30||reduce.matches||!lastLight||(mediaTime>=20&&mediaTime<21)){
      light(now,Math.min(now-lastLight,100),mediaTime);lastLight=now;
    }
    if(ux!==cursor){syncHUD(cursor);ux=cursor}
    if((!reduce.matches&&mediaTime<20)||cursor!==requested||film.seeking||Math.abs(mx-hoverX)+Math.abs(my-hoverY)>.004&&!reduce.matches)wake();
  }
  function wake(){if(!run)run=requestAnimationFrame(animate)}
  function readScroll(){
    if(vertical!==portrait.matches)return;
    distance=window.scrollY;
    inView=distance<story.offsetHeight+1;
    const remain=story.offsetHeight-distance;
    if(distance>route){
      // Po otočení ponecháme čtenáře ve stejné části, i když se výška filmu změní.
      const top=distance+headerHeight;
      const section=sections.find(el=>el.offsetTop+el.offsetHeight>top+1);
      reading=section?{section,fraction:clamp((top-section.offsetTop)/section.offsetHeight)}:null;
    }else reading=null;
    document.body.classList.toggle('paper',remain<=Math.max(145,h*.23));
    controls.style.opacity=smooth(.82,1,remain/h);
    controls.inert=remain/h<.91;
    requested=length*clamp(distance/route);
    if(!inView)cursor=requested;
    if(inView){initFilm();wake()}
  }
  film.addEventListener('loadeddata',()=>{ready=true;needsPaint=true;wake()});
  film.addEventListener('seeked',()=>{
    mediaTime=film.currentTime;
    if(ready&&!reduce.matches)still.hidden=true;
    needsPaint=true;wake();
  });
  still.addEventListener('load',()=>{needsPaint=true;wake()});
  film.addEventListener('error',()=>{
    if(!film.src)return;
    if(film.src.endsWith('/bavlna.mp4')){
      film.src='media/bavlna-m.mp4';film.load();return;
    }
    fallback=true;needsPaint=true;wake();
  });
  function go(t){
    window.scrollTo({top:route*t/length,behavior:reduce.matches?'instant':'smooth'});
  }
  function advance(){
    const stop=steps().find(t=>t>cursor+.45);
    if(cursor>=44.45 || stop===undefined)$('#o-mne').scrollIntoView({behavior:reduce.matches?'instant':'smooth'});
    else go(stop);
  }
  onward.onclick=advance;
  document.addEventListener('keydown',e=>{
    if(!inView||document.querySelector('dialog[open]')||document.body.classList.contains('open')||e.metaKey||e.ctrlKey||e.altKey)return;
    if(e.target.closest('input,textarea,select,button,a,summary'))return;
    if(e.code==='ArrowRight'){e.preventDefault();advance()}
    else if(e.code==='ArrowLeft'){e.preventDefault();go(steps().reverse().find(t=>cursor>t+.45)||0)}
  });
  screen.addEventListener('pointermove',e=>{
    if(e.pointerType!=='mouse')return;
    wake();hoverX=(e.clientX/w-.5)*2;hoverY=(e.clientY/h-.5)*2;
  });
  screen.addEventListener('pointerleave',()=>{hoverX=hoverY=0;wake()});
  window.addEventListener('scroll',readScroll,{passive:true});
  window.addEventListener('resize',dimensions);
  portrait.addEventListener('change',dimensions);
  new ResizeObserver(dimensions).observe(story);
  document.addEventListener('visibilitychange',()=>{if(!document.hidden)wake()});
  reduce.addEventListener('change',()=>{if(!reduce.matches)initFilm();needsPaint=true;lastLight=0;wake()});
  dimensions();
  syncHUD(0);fit(0);
  if(deferFilm)window.addEventListener('pageshow',()=>requestAnimationFrame(()=>{
    deferFilm=false;
    readScroll();
  }),{once:true});
})();
