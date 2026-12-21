(() => {
  const $ = (s) => document.querySelector(s);
  const menu = $('#menu'), filtro = $('#filtro'), hamburguesa = $('.hamburguesa');
  const secciones = $('.desplegable button'), lista = $('#lista-secciones');

  const abrir = (boton, panel, si) => {
    panel.hidden = !si;
    boton.setAttribute('aria-expanded', si);
  };
  const cerrarTodo = () => { abrir(hamburguesa, menu, false); abrir(secciones, lista, false); };

  hamburguesa.addEventListener('click', () => { abrir(secciones, lista, false); abrir(hamburguesa, menu, menu.hidden); });
  secciones.addEventListener('click', () => { abrir(hamburguesa, menu, false); abrir(secciones, lista, lista.hidden); });
  $('.buscar').addEventListener('click', () => { abrir(secciones, lista, false); abrir(hamburguesa, menu, true); filtro.focus(); });
  document.addEventListener('click', (e) => { if (!e.target.closest('.barra') || e.target.closest('.menu a')) cerrarTodo(); });
  document.addEventListener('keydown', (e) => {
    if (e.key !== 'Escape' || (menu.hidden && lista.hidden)) return;
    const boton = menu.hidden ? secciones : hamburguesa;
    cerrarTodo();
    boton.focus();
  });

  // Búsqueda por título o sección, sin distinguir acentos
  const limpio = (t) => t.normalize('NFD').replace(/[\u0300-\u036f'’]/g, '').toLowerCase();
  filtro.addEventListener('input', () => {
    const q = limpio(filtro.value.trim());
    let total = 0;
    document.querySelectorAll('.indice > li').forEach((grupo) => {
      const enSeccion = limpio(grupo.querySelector('strong').textContent).includes(q);
      let visibles = 0;
      grupo.querySelectorAll('ul li').forEach((li) => {
        li.hidden = !(enSeccion || limpio(li.textContent).includes(q));
        if (!li.hidden) visibles++;
      });
      grupo.hidden = !visibles;
      total += visibles;
    });
    $('.vacio').hidden = total > 0;
  });

  // Números anteriores
  const portadas = $('.carrusel ul');
  document.querySelectorAll('[data-mover]').forEach((b) =>
    b.addEventListener('click', () => portadas.scrollBy({ left: b.dataset.mover * 180, behavior: 'smooth' })));

  // Boletín: falta conectar el servicio de envío. Sustituye este bloque por la llamada real.
  $('form').addEventListener('submit', (e) => {
    e.preventDefault();
    $('.aviso').textContent = 'El registro todavía no está disponible. No se guardaron tus datos.';
  });

  // Enlaces sin destino definido en el diseño
  document.querySelectorAll('a[href="#"]').forEach((a) => a.addEventListener('click', (e) => e.preventDefault()));
})();
