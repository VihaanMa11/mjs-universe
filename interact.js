(() => {
  'use strict';
  const $ = selector => document.querySelector(selector);
  const $$ = selector => Array.from(document.querySelectorAll(selector));
  const compact = matchMedia('(max-width: 1050px)');
  const reduce = matchMedia('(prefers-reduced-motion: reduce)');
  const nav = $('#navigation');
  const toggle = $('.toggle');
  const header = $('.masthead');
  const branches = $$('.branch');
  const quick = $('.quick');
  const footer = $('footer');
  const first = $('main > section');
  let menuOpen = false;
  let onMenuChange;
  function branch(node, open) {
    node.classList.toggle('open', open);
    node.querySelector('button').setAttribute('aria-expanded',String(open));
    node.querySelector('.drop').inert = !open;
  }
  function closeMenus(except) {
    branches.forEach(b => {if (b !== except) branch(b, false)});
  }
  function showMenu(open) {
    const changed = open !== menuOpen;
    menuOpen = open;
    if (changed) onMenuChange?.();
    document.body.classList.toggle('menu-open', open);
    toggle.setAttribute('aria-expanded',String(open));
    toggle.setAttribute('aria-label',open ? 'Close menu' : 'Open menu');
    nav.inert = compact.matches && !open;
    $('main').inert = footer.inert = open;
    if (!open) closeMenus();
    if (open) nav.querySelector('a').focus({preventScroll:true});
    updateQuick();
  }
  const landing = document.documentElement.classList.contains('landing');
  function updateQuick() {
    if (landing) header.classList.toggle('scrolled',window.scrollY > 12);
    const threshold = landing ? header.offsetHeight + 2 : 72;
    const active = !menuOpen && first && first.getBoundingClientRect().bottom <= threshold &&
      footer.getBoundingClientRect().top > innerHeight - 20;
    quick.classList.toggle('active',!!active);
    quick.inert = !active;
  }
  toggle.addEventListener('click',()=>showMenu(!menuOpen));
  compact.addEventListener('change',()=>showMenu(false));
  $('.scrim').addEventListener('click',()=>showMenu(false));
  branches.forEach(b=>{
    b.querySelector('button').addEventListener('click',()=>{
      const next = !b.classList.contains('open');
      closeMenus(b);
      branch(b,next);
    });
  });
  document.addEventListener('pointerdown', event=>{
    document.body.classList.remove('keyboard');
    if (!header.contains(event.target)) closeMenus();
  });
  document.addEventListener('focusin', event=>{
    if (!compact.matches) closeMenus(event.target.closest('.branch'));
  });
  document.addEventListener('keydown',event=>{
    document.body.classList.add('keyboard');
    if(event.key==='Escape'){
      const open = $('.branch.open');
      if(open){closeMenus();open.querySelector('button').focus()}
      else if (menuOpen){showMenu(false);toggle.focus()}
    }
    if(event.key==='Tab' && menuOpen){
      const focusable=Array.from(header.querySelectorAll('a,button')).filter(el=>el.offsetWidth&&!el.closest('[inert]'));
      if (event.shiftKey && document.activeElement===focusable[0]){event.preventDefault();focusable.at(-1).focus()}
      if (!event.shiftKey && document.activeElement===focusable.at(-1)){event.preventDefault();focusable[0].focus()}
    }
  });
  window.addEventListener('pageshow',()=>showMenu(false));
  window.addEventListener('resize',updateQuick);
  window.addEventListener('scroll',updateQuick,{passive:true});
  showMenu(false);
  $$('a[href^="#"]').forEach(a=>a.addEventListener('click',event=>{
    const el=$(a.getAttribute('href'));
    if(!el || event.metaKey || event.ctrlKey || !event.detail || reduce.matches) return;
    event.preventDefault();
    history.pushState(null,'',a.getAttribute('href'));
    el.tabIndex=-1;
    el.focus({preventScroll:true});
    el.scrollIntoView({behavior:'smooth'});
  }));
  const scenes=$$('.scene');
  if(!scenes.length) return;
  const photos=['Courtyard with a sunlit tree and still water','Warm light in a living room','Brass compass on an architectural plan'];
  // Decode off-screen slides while the first one is displayed. If a
  // responsive file fails, retry at the other size before changing frames.
  async function prepareScene(img) {
    try {
      await img.decode();
    } catch {
      if (img.naturalWidth) return true;
      const chosen = img.currentSrc || img.src;
      const alternate = chosen.endsWith('-small.webp') ? img.src : img.src.replace('.webp','-small.webp');
      img.removeAttribute('srcset');
      img.src = alternate;
      try { await img.decode(); } catch { return !!img.naturalWidth; }
    }
    return img.naturalWidth > 0;
  }
  const ready = scenes.map(prepareScene);
  let index = 0;
  let target = 0;
  let request = 0;
  const intervalMs = 5000;
  const rotation = $('.rotation');
  let paused = reduce.matches;
  let inView = true;
  let timer;
  function canRotate() {
    return !paused && !document.hidden && inView && !menuOpen;
  }
  function schedule() {
    clearTimeout(timer);
    if (canRotate()) timer = setTimeout(() => slide(1, true),intervalMs);
  }
  function setPaused(value) {
    paused = value;
    const label = paused ? 'Play slideshow' : 'Pause slideshow';
    rotation.classList.toggle('paused',paused);
    rotation.setAttribute('aria-label',label);
    rotation.title = label;
    schedule();
  }
  rotation.addEventListener('click',()=>setPaused(!paused));
  reduce.addEventListener('change',()=>setPaused(reduce.matches));
  document.addEventListener('visibilitychange',schedule);
  first.addEventListener('transitionend',event=>{
    if (event.target.matches('.scene.on')) {
      scenes.forEach(img=>img.classList.remove('outgoing'));
    }
  });
  new IntersectionObserver(([entry])=>{
    if (inView === entry.isIntersecting) return;
    inView = entry.isIntersecting;
    schedule();
  }).observe(first);
  onMenuChange = schedule;
  setPaused(paused);

  async function slide(diff, automatic=false) {
    clearTimeout(timer);
    if (automatic && !canRotate()) return;
    const ticket = ++request;
    target = (target + diff + scenes.length)%scenes.length;
    const img = scenes[target];
    if (!img.complete) img.fetchPriority = 'high';
    let available = await ready[target];
    if (ticket !== request) return;
    if (!available || !img.complete || !img.naturalWidth) {
      available = await prepareScene(img);
      if (ticket !== request) return;
    }
    if (automatic && !canRotate()) {
      target = index;
      return;
    }
    if (!available) {
      target = index;
      if (!automatic) $('#scene-info').textContent='This image is unavailable. Please try again.';
      schedule();
      return;
    }
    const previous = index;
    index = target;
    scenes.forEach((img,i)=>{
      img.classList.toggle('outgoing',i===previous && previous!==index);
      img.classList.toggle('on',i===index);
    });
    $('.counter b').textContent=String(index+1).padStart(2,'0');
    $('.counter i').style.setProperty('--offset',index*100+'%');
    const info = $('#scene-info');
    info.setAttribute('aria-live',automatic ? 'off' : 'polite');
    info.textContent=photos[index]+', '+(index+1)+' of '+scenes.length;
    schedule();
  }
  $$('[data-shift]').forEach(btn=>btn.addEventListener('click',()=>slide(Number(btn.dataset.shift))));
  let touch;
  $('.hero').addEventListener('touchstart',e=>{touch=e.touches.length===1 ? e.touches[0] : null},{passive:true});
  $('.hero').addEventListener('touchend',e=>{
    if(!touch) return;
    const dx=touch.clientX-e.changedTouches[0].clientX;
    const dy=touch.clientY-e.changedTouches[0].clientY;
    if(Math.abs(dx)>65 && Math.abs(dx)>Math.abs(dy)*2) slide(dx>0 ? 1 : -1);
    touch=null;
  },{passive:true});
})();
