(() => {
  const slides = window.valorostSlides;
  const get = id => document.getElementById('kairos-intro-' + id);
  const root = get('root');
  const next = get('next');
  const embedded = !!window.KairosOnboarding?.postMessage;
  const options = new URLSearchParams(location.hash.slice(1));
  root.dataset.motion = options.get('motion') || 'full';
  let index = 0, ended = false, clean = () => {};
  const emit = type => window.KairosOnboarding?.postMessage(JSON.stringify({
    version: 1, totalSlides: slides.length, slideId: slides[index].id, slideIndex: index, type,
  }));
  function finish(type) {
    if (ended) return;
    if (!embedded) { restart(); return; }
    ended = true;
    clean();
    emit(type);
  }
  const dots = slides.map(({label}, i) => {
    const button = document.createElement('button');
    button.setAttribute('aria-label', label);
    button.onclick = () => goTo(i);
    get('dots').append(button);
    return button;
  });
  function goTo(i) {
    if (ended || !Number.isInteger(i) || i < 0 || i >= slides.length) return;
    clean();
    index = i;
    const slide = slides[i];
    root.dataset.slide = slide.id;
    get('title').textContent = slide.title;
    get('status').textContent = slide.label;
    document.getElementById('description').textContent = slide.description;
    next.querySelector('span').textContent = !embedded && i === slides.length-1 ? 'نمایش دوباره' : slide.next;
    get('prev').hidden = !i;
    dots.forEach((dot,j) => dot.setAttribute('aria-current', i === j ? 'step' : 'false'));
    clean = window.drawValorostDemo(document.getElementById('demo'), slide.id);
    document.documentElement.scrollTop = 0;
  }
  function restart() { ended = false; goTo(0); }
  next.onclick = () => index === slides.length-1 ? finish('complete') : goTo(index + 1);
  get('prev').onclick = () => goTo(index - 1);
  get('skip').onclick = () => finish('skip');
  get('skip').hidden = !embedded;
  document.addEventListener('keydown', e => {
    if (e.altKey || e.ctrlKey || e.metaKey) return;
    if (e.key === 'ArrowLeft') goTo(index + 1);
    if (e.key === 'ArrowRight') goTo(index - 1);
  });
  let touch;
  root.addEventListener('pointerdown', e => {
    if (e.isPrimary && e.pointerType !== 'mouse' && !e.target.closest('button')) touch = {x:e.clientX, y:e.clientY};
  });
  root.addEventListener('pointercancel', () => { touch = null; });
  root.addEventListener('pointerup', e => {
    if (!touch) return;
    const dx = e.clientX-touch.x, dy = e.clientY-touch.y;
    touch = null;
    if (Math.abs(dx)>55 && Math.abs(dx)>Math.abs(dy)*1.5) goTo(index+(dx>0?1:-1));
  });
  window.KairosIntro = {
    next:()=>goTo(index+1), previous:()=>goTo(index-1), goTo, restart,
    getState:()=>({index, slideId:slides[index].id, ended, version:1}),
    setTheme(mode) {
      if (!['light','dark','system'].includes(mode)) return false;
      if (mode === 'system') delete root.dataset.theme;
      else root.dataset.theme = mode;
      return true;
    },
  };
  goTo(0);
  emit('ready');
})();
