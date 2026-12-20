// NEXO · web de presentación
(() => {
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
  const links = [...document.querySelectorAll('.links a')];
  if ('IntersectionObserver' in window) {
    const io = new IntersectionObserver(es => es.forEach(e => {
      if (e.isIntersecting) links.forEach(l => l.classList.toggle('act', l.getAttribute('href') === '#' + e.target.id));
    }), { rootMargin: '-45% 0px -50% 0px' });
    links.forEach(l => { const el = document.querySelector(l.getAttribute('href')); if (el) io.observe(el); });
  }
})();
