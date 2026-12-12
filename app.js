(() => {
  'use strict';
  const $ = (s, root = document) => root.querySelector(s);
  const $$ = (s, root = document) => [...root.querySelectorAll(s)];
  const clamp = (n, min=0, max=1) => Math.min(max, Math.max(min, n));
  const body = document.body;
  const motionQuery = matchMedia('(prefers-reduced-motion: reduce)');
  const desktopQuery = matchMedia('(min-width: 701px) and (hover: hover)');
  const gallery = $('.collection');
  const stage = $('.collection-stage');
  const viewport = $('.gallery-window');
  const track = $('.gallery-track');
  const progressBar = $('.gallery-progress span');
  const prev = $('.gallery-prev');
  const next = $('.gallery-next');
  let customReduced = false;
  try { customReduced = localStorage.getItem('altera-reduced-motion') === 'true'; } catch {}
  let reduced = motionQuery.matches || customReduced;
  let horizontal = false, distance = 0, galleryStart = 0, headerHeight = 76;
  let queued = false;
  const connection = navigator.connection;
  const lightDevice = connection?.saveData || (navigator.deviceMemory && navigator.deviceMemory <= 2);

  // CSS sticky pins the gallery. A single rAF writes only transform and progress.
  function measure() {
    headerHeight = parseFloat(getComputedStyle(document.documentElement).getPropertyValue('--header'));
    horizontal = desktopQuery.matches && !reduced && !lightDevice;
    body.classList.toggle('horizontal-mode', horizontal);
    track.style.transform = '';
    distance = Math.max(0, track.scrollWidth - viewport.clientWidth);
    gallery.style.height = horizontal ? `${stage.offsetHeight + distance}px` : '';
    galleryStart = gallery.getBoundingClientRect().top + scrollY - headerHeight;
    if(horizontal) viewport.scrollLeft = 0;
    update();
  }
  function update() {
    queued = false;
    const p = horizontal ? clamp((scrollY-galleryStart)/Math.max(1,distance)) : clamp(viewport.scrollLeft/Math.max(1,distance));
    if (horizontal) track.style.transform = `translate3d(${-distance*p}px,0,0)`;
    progressBar.style.transform = `scaleX(${.06+.94*p})`;
    prev.disabled = p < .001;
    next.disabled = p > .999;
    $('#header').classList.toggle('is-fixed', scrollY > 24);
  }
  function schedule() { if (!queued) { queued = true; requestAnimationFrame(update); } }
  addEventListener('scroll', schedule, {passive:true});
  viewport.addEventListener('scroll',schedule,{passive:true});
  let resizeTimer;
  addEventListener('resize',()=>{clearTimeout(resizeTimer);resizeTimer=setTimeout(measure,120);},{passive:true});
  desktopQuery.addEventListener('change',measure);
  function moveGallery(direction) {
    const current = horizontal ? clamp(scrollY-galleryStart,0,distance) : viewport.scrollLeft;
    const target = clamp(current + direction*viewport.clientWidth*.65,0,distance);
    if(horizontal) scrollTo({top:galleryStart+target,behavior:reduced?'instant':'smooth'});
    else viewport.scrollTo({left:target,behavior:reduced?'instant':'smooth'});
  }
  prev.addEventListener('click',()=>moveGallery(-1));
  next.addEventListener('click',()=>moveGallery(1));
  viewport.addEventListener('keydown',e=>{
    if(e.key==='ArrowRight'||e.key==='ArrowLeft') {e.preventDefault();moveGallery(e.key==='ArrowRight'?1:-1);}
  });
  // Keyboard focus must bring the selected photograph into the horizontal window.
  viewport.addEventListener('focusin',e=>{
    const look = e.target.closest('.look');
    if(!look || !horizontal) return;
    const target = clamp(look.offsetLeft - parseFloat(getComputedStyle(track).paddingLeft),0,distance);
    if(e.target.matches(':focus-visible')) scrollTo({top:galleryStart+target,behavior:'instant'});
  });

  let revealObserver;
  function configureMotion() {
    reduced = motionQuery.matches || customReduced;
    body.classList.toggle('reduce-motion',reduced);
    body.classList.toggle('js-motion',!reduced && !lightDevice);
    const toggle = $('.motion-toggle');
    toggle.setAttribute('aria-pressed',String(reduced));
    toggle.textContent = reduced ? 'Движение уменьшено' : 'Уменьшить движение';
    toggle.title = motionQuery.matches ? 'Уменьшение движения включено в системе' : '';
    revealObserver?.disconnect();
    if(!reduced && !lightDevice) {
      revealObserver = new IntersectionObserver(entries=>{
        entries.forEach(entry=>{if(entry.isIntersecting){
          const target=entry.target;
          const img=target.querySelector('img');
          // Decode before opening the mask. Observe the unmasked wrapper so that
          // clip-path cannot prevent IntersectionObserver or lazy loading.
          if(img) img.loading='eager';
          const ready=img?.decode ? img.decode().catch(()=>{}) : Promise.resolve();
          ready.then(()=>target.classList.add('in-view'));
          revealObserver.unobserve(target);
        }});
      },{threshold:0,rootMargin:'0px 0px 6% 0px'});
      $$('.mask-reveal').forEach(el=>revealObserver.observe(el));
    }
    measure();
  }
  $('.motion-toggle').addEventListener('click',()=>{
    customReduced = !reduced;
    try {localStorage.setItem('altera-reduced-motion',String(customReduced));} catch {}
    configureMotion();
  });
  motionQuery.addEventListener('change',configureMotion);
  configureMotion();

  const navigation = $('#navigation');
  const menuOpen = $('.menu-open');
  menuOpen.addEventListener('click',()=>{
    navigation.showModal();body.classList.add('dialog-open');menuOpen.setAttribute('aria-expanded','true');
  });
  $('.menu-close').addEventListener('click',()=>navigation.close());
  navigation.addEventListener('close',()=>{body.classList.remove('dialog-open');menuOpen.setAttribute('aria-expanded','false');});
  $$('a',navigation).forEach(a=>a.addEventListener('click',()=>navigation.close()));

  // Native anchor behavior remains available without JavaScript.
  $$('a[href^="#"]').forEach(a=>a.addEventListener('click',e=>{
    const id = a.getAttribute('href');
    const target = $(id);
    if(!target) return;
    e.preventDefault();
    if(navigation.open) navigation.close();
    const top = id==='#collection' ? galleryStart : target.getBoundingClientRect().top+scrollY-headerHeight;
    scrollTo({top:Math.max(0,top),behavior:reduced?'instant':'smooth'});
    try {history.pushState(null,'',id);} catch {}
  }));
  const sections = $$('main > section');
  const navLinks = $$('.desktop-nav a');
  const activeObserver = new IntersectionObserver(entries=>{
    for (const entry of entries) if(entry.isIntersecting){
      navLinks.forEach(link=>link.removeAttribute('aria-current'));
      navLinks.find(link=>link.hash==='#'+entry.target.id)?.setAttribute('aria-current','location');
    }
  },{rootMargin:'-20% 0px -55% 0px',threshold:0});
  sections.forEach(section=>activeObserver.observe(section));

  const details = {
    gown: ['Женская коллекция','Скульптура шёлка','Асимметричная линия плеча переходит в мягкую драпировку. Серебристый шёлк меняет оттенок при каждом движении.','Серебристое скульптурное платье в полный рост'],
    jacket: ['Женская коллекция','Архитектура складки','Глубокий изумрудный цвет и чёткая геометрия лацкана. Плотная ткань удерживает объём, сохраняя мягкость силуэта.','Изумрудный жакет с асимметричным лацканом'],
    textile: ['Материалы','Ближе к форме','Свет скользит по шерсти и шёлку, проявляя переплетение волокон. Гладкое серебро подчёркивает живую фактуру ткани.','Фактура изумрудной ткани и серебряное кольцо'],
    'black-look': ['Женская коллекция','Непрерывная линия','Сдержанный чёрный силуэт раскрывается в движении. Складка у плеча, диагональ драпировки и точная форма кожаных аксессуаров.','Чёрное асимметричное платье с сумкой и сапогами'],
    jewelry: ['Ювелирная коллекция','Геометрия света','Изумруд и зелёный турмалин в холодном металле. Чёрный оникс, открытые плоскости серебра и чистые линии оправ.','Кольцо, серьги, колье и браслет из серебра с зелёными и чёрными камнями'],
    'jewelry-model': ['Ювелирная коллекция','На коже','Ломаная линия колье и вытянутые серьги продолжают рисунок силуэта. Серебро отражает свет, зелёный камень удерживает его внутри.','Модель в геометрических серебряных украшениях'],
    accessories: ['Аксессуары','Точность детали','Архитектурная сумка, собранная из мягких плоскостей кожи. Скульптурный каблук, дымчатые линзы и серебряная фурнитура.','Чёрные сумка, сапоги, очки и ремень с серебряной фурнитурой']
  };
  const viewer = $('#viewer');
  const viewerImage = $('#viewer-image');
  const imageArea = $('.viewer-image-area');
  const zoom = $('.viewer-zoom');
  function resetZoom(){imageArea.classList.remove('is-zoomed');zoom.setAttribute('aria-pressed','false');zoom.innerHTML='Приблизить фактуру <span aria-hidden="true">+</span>';}
  $$('[data-view]').forEach(button=>button.addEventListener('click',()=>{
    const name=button.dataset.view, [category,title,description,alt]=details[name];
    $('#viewer-category').textContent=category;$('#viewer-title').textContent=title;$('#viewer-description').textContent=description;
    viewerImage.src=`./assets/images/${name}-1600.webp`;viewerImage.alt=alt;
    resetZoom();viewer.showModal();viewer.scrollTop=0;body.classList.add('dialog-open');
  }));
  $('.viewer-close').addEventListener('click',()=>viewer.close());
  viewer.addEventListener('close',()=>{body.classList.remove('dialog-open');resetZoom();});
  viewer.addEventListener('click',e=>{if(e.target===viewer){const r=viewer.getBoundingClientRect();if(e.clientX<r.left||e.clientX>r.right||e.clientY<r.top||e.clientY>r.bottom)viewer.close();}});
  zoom.addEventListener('click',()=>{
    const active=imageArea.classList.toggle('is-zoomed');zoom.setAttribute('aria-pressed',String(active));
    zoom.innerHTML=active?'Вернуться к образу <span aria-hidden="true">−</span>':'Приблизить фактуру <span aria-hidden="true">+</span>';
    if(active) {imageArea.scrollLeft=(imageArea.scrollWidth-imageArea.clientWidth)/2;imageArea.scrollTop=(imageArea.scrollHeight-imageArea.clientHeight)/3;}
  });
  imageArea.addEventListener('click',()=>{if(imageArea.classList.contains('is-zoomed'))resetZoom();});

  const fontReady = document.fonts?.ready || Promise.resolve();
  fontReady.then(()=>{measure();body.classList.add('is-ready');});
  addEventListener('load',measure,{once:true});
})();
