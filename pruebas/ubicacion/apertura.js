(() => {
  const html = document.documentElement;
  const inicio = document.getElementById('apertura');
  if (!inicio) return;
  let tema;
  try { tema = html.dataset.aperturaPanel ? 'auto' : JSON.parse(localStorage.getItem('prueba-geo-circulo-estudios-1') || '{}').tema; } catch {}
  const sistema = matchMedia('(prefers-color-scheme: dark)');
  const elegido = String(tema || 'auto').toLowerCase();
  function pintar() {
    const fondo = ['claro', 'blanco', 'noche'].includes(elegido)
      ? elegido : sistema.matches ? 'noche' : 'blanco';
    inicio.dataset.aspecto = fondo;
    const meta = document.querySelector('meta[name=theme-color]');
    if (meta) meta.content = fondo === 'noche' ? '#0e1a2b' : fondo === 'claro' ? '#f7f3ea' : '#ffffff';
  }
  pintar();
  sistema.addEventListener('change', pintar);
  html.dataset.abriendo = '';
  inicio.hidden = false;
  let reloj, comienzo, preparada = false;
  const reintento = inicio.querySelector('a');
  const aviso = setTimeout(() => { reintento.hidden = false; }, 10000);
  const cambios = new MutationObserver(comprobar);
  cambios.observe(document.body, { childList: true, subtree: true });
  function terminar() {
    clearTimeout(reloj);
    clearTimeout(aviso);
    cambios.disconnect();
    sistema.removeEventListener('change', pintar);
    document.removeEventListener('visibilitychange', terminar);
    window.removeEventListener('keydown', terminar, true);
    inicio.remove();
    html.dataset.mostrando = '';
    delete html.dataset.abriendo;
    setTimeout(() => { delete html.dataset.mostrando; }, 250);
  }
  function revelar() {
    if (matchMedia('(prefers-reduced-motion: reduce)').matches || document.hidden) return terminar();
    inicio.addEventListener('transitionend', (e) => {
      if (e.target === inicio && e.propertyName === 'opacity') terminar();
    });
    inicio.classList.add('salida');
    reloj = setTimeout(terminar, 390);
  }
  // Esperar al primer contenido de la interfaz, nunca a los datos del usuario.
  function comprobar() {
    if (preparada || !document.querySelector('#acceso .marca')) return;
    if (comienzo === undefined && !document.hidden) return;
    preparada = true;
    cambios.disconnect();
    clearTimeout(aviso);
    reintento.hidden = true;
    if (document.hidden) return terminar();
    inicio.addEventListener('click', terminar);
    window.addEventListener('keydown', terminar, true);
    document.addEventListener('visibilitychange', terminar);
    reloj = setTimeout(revelar, Math.max(0, 800 - (performance.now() - comienzo)));
  }
  requestAnimationFrame(() => {
    if (!inicio.isConnected) return;
    comienzo = performance.now();
    inicio.style.setProperty('--alto-inicial', inicio.clientHeight + 'px');
    comprobar();
  });
  comprobar();
})();
