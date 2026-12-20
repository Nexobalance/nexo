// NEXO · web de presentación
(() => {
  // portada: el deporte del titular va cambiando
  const ROT = [['#ffd23f', '#ffa94d'], ['#ff8f6b', '#ff6fa0'], ['#a68af0', '#7aa2f7'], ['#52c493', '#3fb6c9'], ['#86b85e', '#b5c93a'], ['#5aaee8', '#3fc0c9'], ['#ffa94d', '#f0b400'], ['#ef7287', '#ff9a6b']];
  const words = [[0, 'pádel'], [1, 'running'], [5, 'surf'], [4, 'escalada'], [3, 'yoga'], [6, 'fútbol'], [1, 'ciclismo'], [0, 'tenis'], [2, 'crossfit'], [7, 'boxeo']];
  const rot = document.getElementById('rot');
  if (rot) {
    const setW = ([g, w]) => { rot.textContent = w; rot.style.setProperty('--c1', ROT[g][0]); rot.style.setProperty('--c2', ROT[g][1]); };
    setW(words[0]);
    let wi = 0, busy = false, timer;
    const next = () => { if (busy) return; busy = true; rot.classList.add('out'); setTimeout(() => { wi = (wi + 1) % words.length; setW(words[wi]); rot.classList.remove('out'); busy = false; }, 350); };
    const auto = () => { clearInterval(timer); timer = setInterval(next, 2200); };
    if (!matchMedia('(prefers-reduced-motion: reduce)').matches) auto();
    rot.addEventListener('click', () => { next(); auto(); });
  }

  // puntero interactivo: el punto sigue al ratón y el aro lo persigue con suavidad
  if (matchMedia('(pointer: fine)').matches && !matchMedia('(prefers-reduced-motion: reduce)').matches) {
    const R = document.documentElement, ring = document.getElementById('cur'), dot = document.getElementById('curDot');
    let x = -100, y = -100, rx = x, ry = y, on = false;
    addEventListener('mousemove', e => {
      x = e.clientX; y = e.clientY;
      if (!on) { on = true; rx = x; ry = y; R.classList.add('has-cur'); }
      dot.style.transform = `translate3d(${x}px,${y}px,0)`;
      R.classList.toggle('cur-hov', !!e.target.closest('a,button,summary,.rot,label'));
    }, { passive: true });
    document.addEventListener('mouseleave', () => R.classList.add('cur-out'));
    document.addEventListener('mouseenter', () => R.classList.remove('cur-out'));
    addEventListener('mousedown', () => R.classList.add('cur-down'));
    addEventListener('mouseup', () => R.classList.remove('cur-down'));
    const loop = () => { rx += (x - rx) * .18; ry += (y - ry) * .18; ring.style.transform = `translate3d(${rx}px,${ry}px,0)`; requestAnimationFrame(loop); };
    loop();
  }

  // barra superior: línea al bajar
  const nav = document.getElementById('nav');
  const onS = () => nav.classList.toggle('on', scrollY > 8);
  addEventListener('scroll', onS, { passive: true }); onS();

  // menú del móvil
  const burger = document.getElementById('burger');
  const setOpen = o => { nav.classList.toggle('open', o); burger.setAttribute('aria-expanded', o); burger.setAttribute('aria-label', o ? 'Cerrar menú' : 'Abrir menú'); };
  burger.onclick = () => setOpen(!nav.classList.contains('open'));
  document.querySelectorAll('#mnav a').forEach(a => a.addEventListener('click', () => setOpen(false)));
  addEventListener('keydown', e => { if (e.key === 'Escape') setOpen(false); });

  // enlace del menú marcado según la sección visible
  const navL = [...document.querySelectorAll('.links a')];
  if ('IntersectionObserver' in window) {
    const so = new IntersectionObserver(es => es.forEach(e => {
      if (e.isIntersecting) navL.forEach(l => l.classList.toggle('act', l.getAttribute('href') === '#' + e.target.id));
    }), { rootMargin: '-45% 0px -50% 0px' });
    ['como', 'producto', 'confianza', 'precios', 'preguntas'].forEach(id => { const el = document.getElementById(id); if (el) so.observe(el); });
  }

  // precios: mensual / anual
  const bill = document.querySelector('.bill'), pp = document.getElementById('pPrice'), pa = document.getElementById('pAlt');
  const P = { m: ['4,99 €', 'Se paga cada mes · cancela cuando quieras'], y: ['2,50 €', '29,99 € al año · ahorras un 50%'] };
  const setB = k => {
    bill.querySelectorAll('button').forEach(b => { const on = b.dataset.b === k; b.classList.toggle('on', on); b.setAttribute('aria-checked', on); });
    pp.classList.add('sw'); setTimeout(() => { pp.textContent = P[k][0]; pa.textContent = P[k][1]; pp.classList.remove('sw'); }, 160);
  };
  bill.querySelectorAll('button').forEach(b => b.onclick = () => setB(b.dataset.b));

  // aparecer al bajar
  const els = document.querySelectorAll('.rv');
  if ('IntersectionObserver' in window && !matchMedia('(prefers-reduced-motion: reduce)').matches) {
    const io = new IntersectionObserver(es => es.forEach(e => { if (e.isIntersecting) { e.target.classList.add('vis'); io.unobserve(e.target); } }), { threshold: .12, rootMargin: '0px 0px -40px' });
    els.forEach(e => io.observe(e));
  } else els.forEach(e => e.classList.add('vis'));
})();
