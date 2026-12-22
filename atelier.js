(() => {
  'use strict';
  const $ = sel=>document.querySelector(sel);
  const all = sel=>[...document.querySelectorAll(sel)];
  const reduce = matchMedia('(prefers-reduced-motion: reduce)');
  const menu=$('#menu'), menuButton=$('.burger'), detail=$('#detail');
  const motion=()=>reduce.matches?'instant':'smooth';
  let closing;
  function menuOpen(isOpen,animateClose=false){
    closing?.cancel();
    closing=null;
    document.body.classList.toggle('open',isOpen);
    menuButton.setAttribute('aria-expanded',String(isOpen));
    menuButton.setAttribute('aria-label',isOpen?'Zavřít menu':'Otevřít menu');
    $('main').inert=$('footer').inert=isOpen;
    menu.inert=!isOpen;
    if(isOpen){
      menu.hidden=false;
      menu.scrollTop=0;
    }else if(animateClose && !reduce.matches && !menu.hidden){
      closing=menu.animate([{opacity:1,transform:'none'},{opacity:0,transform:'translateY(-18px)'}],
        {duration:220,easing:'ease-in'});
      closing.onfinish=()=>{menu.hidden=true;closing=null};
    }else menu.hidden=true;
  }
  menuButton.onclick=()=>menuOpen(menu.hidden||!!closing,true);
  document.addEventListener('keydown',e=>{
    if(e.key==='Escape'&&!menu.hidden&&!closing){menuOpen(false,true);menuButton.focus({preventScroll:true})}
  });
  matchMedia('(max-width:760px)').onchange=()=>menuOpen(false);
  window.addEventListener('pageshow',()=>menuOpen(false));
  function visit(target){
    menuOpen(false);
    target.tabIndex=-1;target.focus({preventScroll:true});target.removeAttribute('tabindex');
    if(target.id==='pribeh'||target.id==='nahoru')window.scrollTo({top:0,behavior:motion()});
    else window.scrollTo({top:target.getBoundingClientRect().top+scrollY-parseFloat(getComputedStyle(document.documentElement).scrollPaddingTop)+1,behavior:motion()});
    if(location.hash)history.replaceState(history.state,'',location.pathname+location.search);
  }
  all('a[href^="#"]').forEach(link=>link.addEventListener('click',e=>{
    if(e.ctrlKey||e.metaKey||e.shiftKey)return;
    const target=$(link.getAttribute('href'));if(!target)return;
    e.preventDefault();
    if(link.dataset.item)choose(link.dataset.item);
    visit(target);
  }));
  const topics=$('.topics');
  if(topics){
    const cards=all('.posts article');
    const buttons=all('.topics button');
    function filter(topic){
      for(const button of buttons)button.setAttribute('aria-pressed',String(button.dataset.filter===topic));
      for(const card of cards)card.hidden=topic!=='vse' && card.dataset.group!==topic;
      $('.posts').classList.toggle('allTopics',topic==='vse');
      $('#topicCount').textContent='Počet článků ve výběru je '+cards.filter(c=>!c.hidden).length+'.';
    }
    for(const button of buttons)button.onclick=()=>{
      filter(button.dataset.filter);
      history.replaceState({...history.state,blog:button.dataset.filter},'');
    };
    filter(buttons.find(b=>b.dataset.filter===history.state?.blog)?.dataset.filter||'vse');
    topics.hidden=false;
  }
  const calculator=$('.yarnCalc');
  if(calculator){
    const fields=all('.yarnCalc input'), result=$('.yarnCalc output');
    const plural=new Intl.PluralRules('cs');
    function countBalls(){
      if(fields.some(field=>!field.validity.valid)){
        result.textContent='Do obou polí zadejte celé metry od 1 do 1 000 000.';
        return;
      }
      const [need,length]=fields.map(field=>field.valueAsNumber);
      const n=Math.ceil(need/length);
      const unit={one:'klubíčko',few:'klubíčka',other:'klubíček'}[plural.select(n)];
      const left=n*length-need;
      result.textContent='Potřebujete '+n.toLocaleString('cs')+' '+unit+'. '+
        (left?'Zbude vám '+left.toLocaleString('cs')+' m.':'Vyjde to přesně, bez rezervy.');
    }
    calculator.oninput=countBalls;
    countBalls();
    calculator.hidden=false;
  }
  // Galerie a poptávka jsou jen na úvodní stránce.
  if (!detail) return;
  const inspiration=$('#inspirace'), gallery=$('.gallery'), pieces=all('.piece');
  const autoplay=$('.autoplay'), preview=$('.preview');
  const interval=5000;
  const selectedPhoto=()=>pieces.findIndex(piece=>piece.dataset.anchor===location.hash.slice(1));
  const requested=selectedPhoto();
  let index=Math.max(0,requested), timer, start, swiped=false, paused=reduce.matches||requested>=0;
  let inView= !('IntersectionObserver' in window), hovering=false;
  const number=n=>String(n).padStart(2,'0');
  function schedule(){
    clearTimeout(timer);
    if(!paused && inView && !hovering && !start && !document.hidden && !detail.open && menu.hidden){
      timer=setTimeout(()=>slide(1,true),interval);
    }
  }
  function pause(value){
    paused=value;
    autoplay.classList.toggle('stopped',paused);
    autoplay.title=paused?'Spustit střídání fotek':'Pozastavit střídání fotek';
    autoplay.setAttribute('aria-label',autoplay.title);
    schedule();
  }
  function showPhoto(){
    const focused=gallery.contains(document.activeElement);
    const name=pieces[index].querySelector('.caption').textContent;
    pieces.forEach((piece,i)=>{
      piece.classList.remove('leaving');
      piece.dataset.layer=(i-index+pieces.length)%pieces.length;
      piece.inert=i!==index;
    });
    $('.counter').textContent=number(index+1)+' / '+number(pieces.length);
    preview.firstElementChild.textContent=name;
    preview.setAttribute('aria-label',name+' – otevřít detail');
    if(focused)pieces[index].focus({preventScroll:true});
  }
  function slide(direction,automatic=false){
    const previous=pieces[index];
    index=(index+direction+pieces.length)%pieces.length;
    gallery.classList.add('turning');
    showPhoto();
    if(!reduce.matches){
      previous.style.setProperty('--shift',-direction*40+'%');
      previous.style.setProperty('--angle',-direction*16+'deg');
      previous.classList.add('leaving');
    }
    if(!automatic)$('#galleryStatus').textContent=preview.textContent+', '+(index+1)+' z '+pieces.length;
    schedule();
  }
  gallery.classList.add('stack');
  showPhoto();
  pause(paused);
  window.addEventListener('hashchange',()=>{
    const photo=selectedPhoto();
    if(photo<0)return;
    index=photo;
    pause(true);
    showPhoto();
  });
  $('.back').onclick=()=>slide(-1);
  $('.next').onclick=()=>slide(1);
  autoplay.onclick=()=>pause(!paused);
  reduce.addEventListener('change',()=>pause(reduce.matches));
  if('IntersectionObserver' in window){
    new IntersectionObserver(([entry])=>{
      inView=entry.intersectionRatio>=.45;
      schedule();
    },{threshold:.45}).observe(gallery);
  }
  document.addEventListener('visibilitychange',schedule);
  detail.addEventListener('close',schedule);
  new MutationObserver(schedule).observe(menu,{attributes:true,attributeFilter:['hidden']});
  inspiration.addEventListener('focusin',e=>{
    if(e.target!==autoplay && e.target!==inspiration && e.target.matches(':focus-visible'))pause(true);
  });
  inspiration.addEventListener('keydown',e=>{
    if(e.key==='ArrowLeft'||e.key==='ArrowRight'){
      e.preventDefault();pause(true);slide(e.key==='ArrowLeft'?-1:1);
    }
  });
  gallery.onpointerenter=e=>{if(e.pointerType==='mouse'){hovering=true;schedule()}};
  gallery.onpointerleave=()=>{hovering=false;schedule()};
  gallery.onpointerdown=e=>{
    if(!e.isPrimary||e.button!==0)return;
    swiped=false;
    start={id:e.pointerId,x:e.clientX,y:e.clientY};
    pieces[index].setPointerCapture(e.pointerId);
    schedule();
  };
  gallery.onlostpointercapture=()=>{start=null;schedule()};
  gallery.onpointerup=e=>{
    if(start?.id!==e.pointerId)return;
    const dx=e.clientX-start.x,dy=e.clientY-start.y;
    start=null;
    swiped=Math.abs(dx)>32 && Math.abs(dx)>Math.abs(dy);
    if(swiped)slide(dx>0?-1:1);
    else schedule();
  };
  let current;
  function showDetail(){
    current=pieces[index];
    const img=current.querySelector('img');
    $('.object img').src=img.src;$('.object img').alt=img.alt;
    $('#pieceTitle').textContent=current.querySelector('.caption').textContent;
    $('.desc').textContent=current.dataset.blurb;
    detail.showModal();detail.scrollTop=0;schedule();
  }
  preview.onclick=showDetail;
  gallery.onclick=e=>{
    if(e.detail && swiped)return;
    if(e.target.closest('.piece')===pieces[index])showDetail();
  };
  all('[data-close]').forEach(btn=>btn.onclick=()=>btn.closest('dialog').close());
  detail.addEventListener('click',e=>{
    const box=detail.getBoundingClientRect();
    if(e.target===detail&&(e.clientX<box.left||e.clientX>box.right||e.clientY<box.top||e.clientY>box.bottom))detail.close();
  });
  const steps=all('.steps li');
  if('IntersectionObserver' in window && !reduce.matches){
    const open=new IntersectionObserver(items=>{
      for(const entry of items)if(entry.isIntersecting){
        entry.target.classList.add('bloom');
        open.unobserve(entry.target);
      }
    },{rootMargin:'0px 0px -6% 0px'});
    steps.forEach(s=>open.observe(s));
  }
  function choose(name){$('#topic').value=name}
  $('#choose').onclick=()=>{
    detail.close();choose(current.dataset.topic);visit($('#kontakt'));
  };
})();
