/* Programas Modulares (Modelo Educativo 2025)
   Pinta las tarjetas de modeloeducativo2025.html y la página detalleProgramas.html
   a partir de assets/modeloEducativo/2025/modeloEducativo.json */
(function () {
  const RUTA_DATOS = "assets/modeloEducativo/2025/modeloEducativo.json";
  const PAGINA_DETALLE = "detalleProgramas.html";

  const SVG = (trazos) =>
    `<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true">${trazos}</svg>`;
  const SVG_DOC = SVG('<path d="M14 3H7a2 2 0 0 0-2 2v14a2 2 0 0 0 2 2h10a2 2 0 0 0 2-2V8z"/><path d="M14 3v5h5M9 13h6M9 17h6"/>');
  const SVG_ABRIR = SVG('<path d="M14 4h6v6M20 4l-9 9M18 14v5a1 1 0 0 1-1 1H5a1 1 0 0 1-1-1V7a1 1 0 0 1 1-1h5"/>');
  const SVG_SUBMODULOS = SVG('<circle cx="12" cy="5" r="3"/><circle cx="5" cy="19" r="3"/><circle cx="19" cy="19" r="3"/><path d="M10.5 7.5l-4 9M13.5 7.5l4 9M8 19h8"/>');

  const escapar = (texto) =>
    String(texto).replace(/[&<>"']/g, (c) => `&#${c.charCodeAt(0)};`);
  const ruta = (archivo) => escapar(encodeURI(archivo));

  function cargarDatos() {
    return fetch(RUTA_DATOS, { cache: "no-cache" }).then((respuesta) => {
      if (!respuesta.ok) throw new Error(`${RUTA_DATOS}: HTTP ${respuesta.status}`);
      return respuesta.json();
    });
  }

  /* ---------- modeloeducativo2025.html ---------- */

  function pintarTarjetas(datos, contenedor) {
    contenedor.innerHTML = datos.modulos
      .map(
        (modulo) => `
      <div class="col-md-4">
        <a class="tarjeta_mc2" href="${PAGINA_DETALLE}#${escapar(modulo.id)}">
          <img class="icon_tarjeta_mc" src="${ruta(modulo.icono)}" alt="" />
          <p>${escapar(modulo.titulo)}</p>
          <img class="flecha_mc" src="assets/modeloeducativo2025/82.png" alt="" />
        </a>
      </div>`
      )
      .join("");

    // Al volver de una página de detalle, las tarjetas recién pintadas mueven el ancla
    if (["#programas-modulares", "#catalogo-optativas"].includes(location.hash)) {
      const destino = document.getElementById(location.hash.slice(1));
      destino.style.scrollMarginTop = "150px"; // alto del menú fijo
      destino.scrollIntoView();
    }
  }

  /* ---------- detalleProgramas.html ---------- */

  function pintarDetalle(datos, contenedor) {
    const id = location.hash.slice(1); // detalleProgramas.html#id-del-modulo
    const modulo = datos.modulos.find((m) => m.id === id);
    if (!modulo) {
      contenedor.innerHTML = `
        <h1>Sección no encontrada</h1>
        <p>Elige una de estas secciones:</p>
        <ul>${datos.modulos
          .map((m) => `<li><a href="#${escapar(m.id)}">${escapar(m.titulo)}</a></li>`)
          .join("")}</ul>`;
      return;
    }

    document.title = `${modulo.titulo} | Programas Modulares`;
    contenedor.innerHTML = `
      <h1>${escapar(modulo.titulo)}</h1>
      <p class="dme-subtitulo">${escapar(modulo.subtitulo)}</p>
      <section class="dme-panel">
        <h2>${SVG_SUBMODULOS}Submódulos</h2>
        ${modulo.submodulos
          .map(
            (s) => `
          <a class="dme-submodulo" href="${ruta(s.archivo)}" target="_blank" rel="noopener" aria-label="${escapar(s.titulo)} (abre en una pestaña nueva)">
            <span class="dme-icono">${SVG_DOC}</span>
            <span class="dme-nombre">${escapar(s.titulo)}</span>
            ${SVG_ABRIR}
          </a>`
          )
          .join("")}
      </section>`;
  }

  /* ---------- Inicio ---------- */

  const detalle = document.getElementById("detalle-modelo-educativo");
  const tarjetas = document.getElementById("tarjetas-modulos");
  const destino = detalle || tarjetas;
  if (!destino) return;

  cargarDatos()
    .then((datos) => {
      if (!detalle) return pintarTarjetas(datos, tarjetas);
      pintarDetalle(datos, detalle);
      window.addEventListener("hashchange", () => pintarDetalle(datos, detalle));
    })
    .catch((error) => {
      console.error("Programas Modulares:", error);
      destino.innerHTML = "<p>No fue posible cargar la información. Intenta de nuevo más tarde.</p>";
    });
})();
