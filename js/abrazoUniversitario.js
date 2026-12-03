/* Abrazo Universitario del Bachillerato Nacional
   Comportamiento compartido: imágenes faltantes, carrusel, modal y búsqueda. */
(function () {
  "use strict";

  /* Si una imagen aún no existe en assets/, se oculta y queda el recuadro de respaldo */
  document.querySelectorAll("img.au-img, .au-inst-card__logo img, .au-sub__logo img, .au-aval__logo img").forEach(function (img) {
    function markMissing() {
      img.classList.add("is-missing");
      var alt = img.getAttribute("alt") || "";
      if (img.closest(".au-media")) return;
      var span = document.createElement("span");
      span.className = "au-logo-fallback";
      span.textContent = img.getAttribute("data-fallback") || alt;
      img.replaceWith(span);
    }
    if (img.complete && img.naturalWidth === 0) markMissing();
    else img.addEventListener("error", markMissing);
  });

  /* Carrusel de instituciones */
  document.querySelectorAll("[data-au-carousel]").forEach(function (root) {
    var track = root.querySelector(".au-carousel__track");
    var prev = root.querySelector("[data-au-prev]");
    var next = root.querySelector("[data-au-next]");
    var index = 0;

    function visible() {
      var card = track.children[0];
      if (!card) return 1;
      var vp = root.querySelector(".au-carousel__viewport").clientWidth;
      return Math.max(1, Math.round(vp / (card.getBoundingClientRect().width + 12)));
    }

    function update() {
      var max = Math.max(0, track.children.length - visible());
      index = Math.min(Math.max(index, 0), max);
      var card = track.children[0];
      var step = card ? card.getBoundingClientRect().width + 12 : 0;
      track.style.transform = "translateX(" + -index * step + "px)";
    }

    prev.addEventListener("click", function () { index -= 1; update(); });
    next.addEventListener("click", function () { index += 1; update(); });
    window.addEventListener("resize", update);
  });

  /* Modal */
  var lastTrigger = null;

  function openModal(modal, trigger) {
    lastTrigger = trigger || null;
    modal.classList.add("is-open");
    modal.setAttribute("aria-hidden", "false");
    document.body.classList.add("au-modal-open");
    var close = modal.querySelector(".au-modal__close");
    if (close) close.focus();
  }

  function closeModal(modal) {
    modal.classList.remove("is-open");
    modal.setAttribute("aria-hidden", "true");
    document.body.classList.remove("au-modal-open");
    if (lastTrigger) lastTrigger.focus();
  }

  document.querySelectorAll("[data-au-open]").forEach(function (btn) {
    btn.addEventListener("click", function () {
      var modal = document.getElementById(btn.getAttribute("data-au-open"));
      if (!modal) return;
      /* Si el botón está en una tarjeta, el modal toma el nombre e ícono de esa formación */
      var card = btn.closest(".au-card");
      if (card) {
        var name = card.querySelector("h3");
        var icon = card.querySelector(".au-card__icon svg");
        var title = modal.querySelector(".au-modal__title");
        var modalIcon = modal.querySelector(".au-modal__icon");
        if (name && title) title.textContent = name.textContent.trim();
        if (icon && modalIcon) modalIcon.innerHTML = icon.outerHTML;
      }
      openModal(modal, btn);
    });
  });

  document.querySelectorAll(".au-modal").forEach(function (modal) {
    modal.addEventListener("click", function (e) {
      if (e.target === modal || e.target.closest("[data-au-close]")) closeModal(modal);
    });
  });

  document.addEventListener("keydown", function (e) {
    if (e.key !== "Escape") return;
    var open = document.querySelector(".au-modal.is-open");
    if (open) closeModal(open);
  });

  /* Búsqueda de formaciones por nombre */
  var search = document.getElementById("au-search-input");
  if (search) {
    var cards = Array.prototype.slice.call(document.querySelectorAll(".au-card"));
    var empty = document.querySelector(".au-cards__empty");
    var normalize = function (s) {
      return s.toLowerCase().normalize("NFD").replace(/[̀-ͯ]/g, "");
    };
    search.addEventListener("input", function () {
      var q = normalize(search.value.trim());
      var shown = 0;
      cards.forEach(function (card) {
        var match = !q || normalize(card.textContent).indexOf(q) !== -1;
        card.style.display = match ? "" : "none";
        if (match) shown += 1;
      });
      if (empty) empty.style.display = shown ? "none" : "block";
    });
  }
})();
