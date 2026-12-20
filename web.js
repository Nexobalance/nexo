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
