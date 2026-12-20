// NEXO · web de presentación
(() => {
  const GROUPS = [
    [['#ffe28a', '#ffa94d'], ['Pádel', 'Tenis', 'Bádminton', 'Pickleball', 'Golf']],
    [['#ffb59a', '#ff7fa8'], ['Running', 'Ciclismo', 'Triatlón', 'Patinaje']],
    [['#c9b6ff', '#8fb2fa'], ['Gimnasio', 'Crossfit', 'Calistenia']],
    [['#9fe0bd', '#7fd0dc'], ['Yoga', 'Pilates', 'Baile']],
    [['#bddc96', '#dbe77a'], ['Senderismo', 'Escalada', 'Esquí', 'Snowboard']],
    [['#9fd0f3', '#8be2e7'], ['Natación', 'Surf', 'Kayak', 'Vela']],
    [['#ffc98f', '#ffe07a'], ['Fútbol', 'Baloncesto', 'Voleibol', 'Rugby', 'Balonmano']],
    [['#f6a6b3', '#ffbe9a'], ['Boxeo', 'Artes marciales']]];
  const ROT = [['#ffd23f', '#ffa94d'], ['#ff8f6b', '#ff6fa0'], ['#a68af0', '#7aa2f7'], ['#52c493', '#3fb6c9'], ['#86b85e', '#b5c93a'], ['#5aaee8', '#3fc0c9'], ['#ffa94d', '#f0b400'], ['#ef7287', '#ff9a6b']];

  // franja de deportes (duplicada para que el bucle no tenga corte)
  const chips = GROUPS.flatMap(([c, l]) => l.map(s => `<span style="--c1:${c[0]};--c2:${c[1]}">${s}</span>`));
  const tr = document.getElementById('track');
  tr.innerHTML = chips.join('') + chips.map(x => x.replace('<span', '<span aria-hidden="true"')).join('');

  // palabra que va cambiando en el titular
  const words = [[0, 'pádel'], [1, 'running'], [5, 'surf'], [4, 'escalada'], [3, 'yoga'], [6, 'fútbol'], [1, 'ciclismo'], [0, 'tenis'], [2, 'crossfit'], [7, 'boxeo']];
  const rot = document.getElementById('rot');
  const setW = ([g, w]) => { rot.textContent = w; rot.style.setProperty('--c1', ROT[g][0]); rot.style.setProperty('--c2', ROT[g][1]); };
  setW(words[0]);
  let wi = 0, busy = false, timer;
  const next = () => { if (busy) return; busy = true; rot.classList.add('out'); setTimeout(() => { wi = (wi + 1) % words.length; setW(words[wi]); rot.classList.remove('out'); busy = false; }, 350); };
  const auto = () => { clearInterval(timer); timer = setInterval(next, 2200); };
  if (!matchMedia('(prefers-reduced-motion: reduce)').matches) { auto(); rot.addEventListener('mouseenter', () => { next(); auto(); }); }
  rot.addEventListener('click', () => { next(); auto(); });

  // barra con línea al bajar
  const nav = document.getElementById('nav');
  const onS = () => nav.classList.toggle('on', scrollY > 10);
  addEventListener('scroll', onS, { passive: true }); onS();

  // puntero: un punto que sigue al ratón y un aro que lo persigue con suavidad
  if (matchMedia('(pointer: fine)').matches && !matchMedia('(prefers-reduced-motion: reduce)').matches) {
    const R = document.documentElement, ring = document.getElementById('cur'), dot = document.getElementById('curDot');
    let x = -100, y = -100, rx = x, ry = y, on = false;
    addEventListener('mousemove', e => {
      x = e.clientX; y = e.clientY;
      if (!on) { on = true; rx = x; ry = y; R.classList.add('has-cur'); }
      dot.style.transform = `translate3d(${x}px,${y}px,0)`;
      R.classList.toggle('cur-hov', !!e.target.closest('a,button,summary,.track span'));
    }, { passive: true });
    document.addEventListener('mouseleave', () => R.classList.add('cur-out'));
    document.addEventListener('mouseenter', () => R.classList.remove('cur-out'));
    addEventListener('mousedown', () => R.classList.add('cur-down'));
    addEventListener('mouseup', () => R.classList.remove('cur-down'));
    const loop = () => { rx += (x - rx) * .18; ry += (y - ry) * .18; ring.style.transform = `translate3d(${rx}px,${ry}px,0)`; requestAnimationFrame(loop); };
    loop();
    // inclinación 3D de móviles y tarjetas
    document.querySelectorAll('[data-tilt]').forEach(el => {
      const max = +el.dataset.tilt || 8, base = el.classList.contains('tilt') ? ' rotate(3deg)' : '', lift = el.classList.contains('card') ? ' translateY(-6px)' : '';
      el.addEventListener('mousemove', e => {
        const r = el.getBoundingClientRect(), px = (e.clientX - r.left) / r.width - .5, py = (e.clientY - r.top) / r.height - .5;
        el.classList.add('tilting'); el.style.transform = `perspective(900px) rotateX(${-py * max}deg) rotateY(${px * max}deg)${lift}${base}`;
      });
      el.addEventListener('mouseleave', () => { el.classList.remove('tilting'); el.style.transform = ''; });
    });
    // foco de luz dentro de tarjetas
    document.querySelectorAll('.glow').forEach(el => el.addEventListener('mousemove', e => {
      const r = el.getBoundingClientRect(); el.style.setProperty('--mx', (e.clientX - r.left) + 'px'); el.style.setProperty('--my', (e.clientY - r.top) + 'px');
    }));
    // portada: luz y etiquetas flotantes que se mueven con el ratón
    const hero = document.querySelector('.hero'), floats = [...document.querySelectorAll('.hshot .float')];
    hero.addEventListener('mousemove', e => {
      const r = hero.getBoundingClientRect(), px = (e.clientX - r.left) / r.width - .5, py = (e.clientY - r.top) / r.height - .5;
      hero.style.setProperty('--hx', (e.clientX - r.left) + 'px'); hero.style.setProperty('--hy', (e.clientY - r.top) + 'px');
      floats.forEach((f, k) => { const d = [28, -22, 18][k]; f.style.translate = `${px * d}px ${py * d}px`; });
    });
    hero.addEventListener('mouseleave', () => floats.forEach(f => f.style.translate = ''));
    // final: burbuja de luz
    const end = document.querySelector('.end .in');
    end.addEventListener('mousemove', e => { const r = end.getBoundingClientRect(); end.style.setProperty('--ex', (e.clientX - r.left) + 'px'); end.style.setProperty('--ey', (e.clientY - r.top) + 'px'); });
    // botones «imán»: se acercan un poco al puntero
    document.querySelectorAll('.btn').forEach(b => {
      b.addEventListener('mousemove', e => { const r = b.getBoundingClientRect(); b.style.transform = `translate(${(e.clientX - r.left - r.width / 2) * .18}px,${(e.clientY - r.top - r.height / 2) * .3}px)`; });
      b.addEventListener('mouseleave', () => { b.style.transform = ''; });
    });
  }

  // aparecer al bajar
  const els = document.querySelectorAll('.rv');
  if ('IntersectionObserver' in window) {
    const io = new IntersectionObserver(es => es.forEach(e => { if (e.isIntersecting) { e.target.classList.add('vis'); io.unobserve(e.target); } }), { threshold: .12, rootMargin: '0px 0px -40px' });
    els.forEach(e => io.observe(e));
  } else els.forEach(e => e.classList.add('vis'));
})();
