/* =========================================================
   Bachiradio — ondas de audio animadas
   Toma la silueta de cada PNG de pulso (.br-access__pulse, .br-voces__pulse),
   la redibuja en un <canvas> y la hace "vibrar" como un audio real:
   volumen general que sube y baja, golpes rítmicos y picos por columna
   con ataque rápido y caída lenta. El PNG queda como respaldo.
   ========================================================= */
(function () {
    var imgs = document.querySelectorAll(".br-access__pulse, .br-voces__pulse");
    if (!imgs.length || !window.HTMLCanvasElement) return;
    var reduceMotion = window.matchMedia && window.matchMedia("(prefers-reduced-motion: reduce)").matches;
    if (reduceMotion) return; // se queda la imagen fija

    var SAMPLE_W = 1600; // resolución horizontal con la que se lee la silueta del PNG
    var COL_PX = 4.5;    // separación entre barras, en px CSS
    var BAR_PX = 2;      // grosor de cada barra, en px CSS

    function readProfile(img) {
        var ratio = img.naturalHeight / img.naturalWidth;
        var w = SAMPLE_W, h = Math.max(1, Math.round(SAMPLE_W * ratio));
        var c = document.createElement("canvas");
        c.width = w; c.height = h;
        var ctx = c.getContext("2d");
        ctx.drawImage(img, 0, 0, w, h);
        var data;
        try { data = ctx.getImageData(0, 0, w, h).data; } catch (e) { return null; }
        var top = new Float32Array(w), bot = new Float32Array(w);
        var sumMid = 0, cnt = 0, color = null;
        for (var x = 0; x < w; x++) {
            var t = -1, b = -1;
            for (var y = 0; y < h; y++) {
                if (data[(y * w + x) * 4 + 3] > 128) { t = y; break; }
            }
            if (t >= 0) {
                for (var y2 = h - 1; y2 >= t; y2--) {
                    if (data[(y2 * w + x) * 4 + 3] > 128) { b = y2; break; }
                }
                sumMid += (t + b) / 2; cnt++;
                if (!color) {
                    var i = (Math.round((t + b) / 2) * w + x) * 4;
                    color = "rgb(" + data[i] + "," + data[i + 1] + "," + data[i + 2] + ")";
                }
            }
            top[x] = t; bot[x] = b;
        }
        if (!cnt) return null;
        var mid = sumMid / cnt;
        var up = new Float32Array(w), dn = new Float32Array(w);
        for (var k = 0; k < w; k++) {
            up[k] = top[k] < 0 ? 0 : (mid - top[k]) / h;
            dn[k] = bot[k] < 0 ? 0 : (bot[k] - mid) / h;
        }
        return { up: up, dn: dn, mid: mid / h, ratio: ratio, color: color || "#621333" };
    }

    // Ruido suave 1D (value noise) para el volumen que viaja a lo largo de la onda
    var PERM = [];
    for (var p = 0; p < 512; p++) PERM[p] = Math.random();
    function noise(x) {
        var i = Math.floor(x), f = x - i;
        var a = PERM[i & 511], b = PERM[(i + 1) & 511];
        f = f * f * (3 - 2 * f);
        return a + (b - a) * f;
    }

    var waves = [];

    function setup(img) {
        var prof = readProfile(img);
        if (!prof) return;
        var canvas = document.createElement("canvas");
        canvas.className = img.className + " br-wave";
        canvas.setAttribute("aria-hidden", "true");
        img.parentNode.insertBefore(canvas, img.nextSibling);
        img.style.visibility = "hidden";

        var wave = {
            img: img, canvas: canvas, ctx: canvas.getContext("2d"), prof: prof,
            cols: 0, upNow: null, dnNow: null, visible: true, seed: Math.random() * 100
        };
        function resize() {
            var cssW = canvas.getBoundingClientRect().width || img.getBoundingClientRect().width;
            if (!cssW) return;
            var dpr = Math.min(window.devicePixelRatio || 1, 2);
            canvas.width = Math.round(cssW * dpr);
            canvas.height = Math.round(cssW * prof.ratio * dpr);
            var cols = Math.max(40, Math.round(cssW / COL_PX));
            if (cols !== wave.cols) {
                wave.cols = cols;
                wave.upNow = new Float32Array(cols + 1);
                wave.dnNow = new Float32Array(cols + 1);
                wave.base = new Float32Array(cols + 1);
                wave.baseDn = new Float32Array(cols + 1);
                // silueta del PNG reducida a una columna por pico (máximo del tramo)
                for (var c = 0; c <= cols; c++) {
                    var a = Math.floor(c / cols * (SAMPLE_W - 1));
                    var b = Math.min(SAMPLE_W - 1, Math.floor((c + 1) / cols * (SAMPLE_W - 1)));
                    var mu = 0, md = 0;
                    for (var s = a; s <= b; s++) {
                        if (prof.up[s] > mu) mu = prof.up[s];
                        if (prof.dn[s] > md) md = prof.dn[s];
                    }
                    wave.base[c] = mu; wave.baseDn[c] = md;
                    wave.upNow[c] = mu * 0.6; wave.dnNow[c] = md * 0.6;
                }
            }
        }
        wave.resize = resize;
        resize();
        if ("IntersectionObserver" in window) {
            new IntersectionObserver(function (entries) {
                wave.visible = entries[0].isIntersecting;
            }).observe(canvas);
        }
        waves.push(wave);
    }

    function draw(wave, t) {
        var ctx = wave.ctx, W = wave.canvas.width, H = wave.canvas.height, cols = wave.cols;
        if (!W || !H || !cols) return;
        var mid = wave.prof.mid * H;
        var seed = wave.seed;
        // golpe rítmico (~112 bpm) que empuja toda la onda
        var beatPhase = (t * 112 / 60) % 1;
        var beat = Math.exp(-beatPhase * 5);
        ctx.clearRect(0, 0, W, H);
        ctx.fillStyle = wave.prof.color;
        ctx.beginPath();
        var x, c, target;
        for (c = 0; c <= cols; c++) {
            // volumen que viaja de izquierda a derecha + golpe + pico individual
            var loud = 0.6 + 0.4 * noise(c * 0.045 - t * 1.6 + seed);
            var peak = Math.random();
            target = wave.base[c] * Math.min(1.1, loud * (0.72 + 0.38 * peak * peak + 0.18 * beat));
            // ataque rápido, caída lenta (como un medidor de audio)
            wave.upNow[c] += (target - wave.upNow[c]) * (target > wave.upNow[c] ? 0.55 : 0.12);
            var loudDn = 0.6 + 0.4 * noise(c * 0.045 - t * 1.6 + seed + 37.1);
            var peakDn = Math.random();
            target = wave.baseDn[c] * Math.min(1.1, loudDn * (0.72 + 0.38 * peakDn * peakDn + 0.18 * beat));
            wave.dnNow[c] += (target - wave.dnNow[c]) * (target > wave.dnNow[c] ? 0.55 : 0.12);
        }
        // barras delgadas con puntas redondeadas (estilo forma de onda de editor de audio)
        var dpr = W / (wave.canvas.getBoundingClientRect().width || W);
        ctx.strokeStyle = wave.prof.color;
        ctx.lineCap = "round";
        ctx.lineWidth = BAR_PX * dpr;
        var minH = ctx.lineWidth; // nunca desaparece del todo: queda un punto sobre la línea
        for (c = 0; c <= cols; c++) {
            x = (c + 0.5) / (cols + 1) * W;
            var yTop = mid - Math.max(minH / 2, wave.upNow[c] * H);
            var yBot = mid + Math.max(minH / 2, wave.dnNow[c] * H);
            ctx.moveTo(x, yTop);
            ctx.lineTo(x, yBot);
        }
        ctx.stroke();
    }

    var last = 0;
    function loop(now) {
        requestAnimationFrame(loop);
        if (now - last < 1000 / 30) return; // ~30 cuadros por segundo
        last = now;
        var t = now / 1000;
        for (var i = 0; i < waves.length; i++) {
            if (waves[i].visible && !document.hidden) draw(waves[i], t);
        }
    }

    var pending = imgs.length;
    function ready() { if (--pending === 0 && waves.length) requestAnimationFrame(loop); }
    Array.prototype.forEach.call(imgs, function (img) {
        function go() { setup(img); ready(); }
        if (img.complete && img.naturalWidth) go();
        else { img.addEventListener("load", go); img.addEventListener("error", ready); }
    });

    var rt;
    window.addEventListener("resize", function () {
        clearTimeout(rt);
        rt = setTimeout(function () { waves.forEach(function (w) { w.resize(); }); }, 150);
    });
})();

/* =========================================================
   Bachiradio — ecualizador animado de la ilustración inferior
   Cambia la ilustración por una copia sin las 4 barras y las redibuja
   en un <canvas> encima, con barras que suben y bajan y marcas de pico
   que se quedan arriba un momento y caen despacio.
   Coordenadas en píxeles del PNG original (3800 x 1356).
   ========================================================= */
(function () {
    var img = document.querySelector(".br-story__deco");
    if (!img || !window.HTMLCanvasElement) return;

    var IMG_W = 3800, IMG_H = 1356;
    var NO_BARS_SRC = "assets/bachiRadio/BR_Detalle Inferior_sinbarras.png";
    var AREA = { x: 3080, y: 790, w: 310, h: 305 }; // zona que cubre el canvas
    var BASE = 1090;   // línea base (el cable) — centro del trazo
    var STROKE = 5;    // grosor del trazo
    var CAP_GAP = 27;  // separación entre la barra y su marca de pico
    var COLOR = "#621333";
    // x0/x1: bordes exteriores; top: altura original; max: lo más alto que puede subir
    // (bar3 y bar4 tienen tope para no chocar con el globo de diálogo)
    var BARS = [
        { x0: 3112, x1: 3157, top: 850,  max: 830 },
        { x0: 3178, x1: 3222, top: 943,  max: 860 },
        { x0: 3244, x1: 3288, top: 1019, max: 905 },
        { x0: 3309, x1: 3353, top: 974,  max: 935 }
    ];
    var MIN_TOP = 1052; // barra en silencio

    var reduceMotion = window.matchMedia && window.matchMedia("(prefers-reduced-motion: reduce)").matches;

    var canvas = document.createElement("canvas");
    canvas.className = "br-story__eq";
    canvas.setAttribute("aria-hidden", "true");
    canvas.style.position = "absolute";
    canvas.style.pointerEvents = "none";
    canvas.style.zIndex = "0";
    var ctx = canvas.getContext("2d");
    var scale = 0;

    BARS.forEach(function (b) {
        b.now = b.top; b.cap = b.top - CAP_GAP; b.capHold = 0; b.target = b.top; b.next = 0;
    });

    var placed = "";
    function place() {
        var w = img.offsetWidth, h = img.offsetHeight;
        if (!w || !h) return;
        placed = w + "x" + h + "@" + img.offsetLeft + "," + img.offsetTop;
        scale = w / IMG_W;
        canvas.style.left = (img.offsetLeft + AREA.x * scale) + "px";
        canvas.style.top = (img.offsetTop + AREA.y * (h / IMG_H)) + "px";
        canvas.style.width = (AREA.w * scale) + "px";
        canvas.style.height = (AREA.h * scale) + "px";
        var dpr = Math.min(window.devicePixelRatio || 1, 2);
        canvas.width = Math.round(AREA.w * scale * dpr);
        canvas.height = Math.round(AREA.h * scale * dpr);
        draw();
    }

    function draw() {
        if (!canvas.width) return;
        var k = canvas.width / AREA.w; // px del canvas por px del PNG
        ctx.setTransform(k, 0, 0, k, -AREA.x * k, -AREA.y * k);
        ctx.clearRect(AREA.x, AREA.y, AREA.w, AREA.h);
        ctx.strokeStyle = COLOR;
        ctx.lineWidth = STROKE;
        ctx.lineJoin = "round";
        ctx.lineCap = "round";
        var half = STROKE / 2;
        BARS.forEach(function (b) {
            var l = b.x0 + half, r = b.x1 - half, t = b.now + half;
            ctx.beginPath();
            ctx.moveTo(l, BASE);
            ctx.lineTo(l, t);
            ctx.lineTo(r, t);
            ctx.lineTo(r, BASE);
            ctx.stroke();
            ctx.beginPath();
            ctx.moveTo(l, b.cap + half);
            ctx.lineTo(r, b.cap + half);
            ctx.stroke();
        });
    }

    function step(now) {
        var t = now / 1000;
        var beat = Math.exp(-((t * 112 / 60) % 1) * 4); // mismo pulso que las ondas
        BARS.forEach(function (b, i) {
            if (now >= b.next) {
                // nuevo nivel "de audio": cada barra es una banda con su propio carácter
                var r = Math.random();
                var level = Math.min(1, 0.25 + 0.55 * r * r + 0.35 * beat * (i < 2 ? 1 : 0.6));
                b.target = MIN_TOP - (MIN_TOP - b.max) * level;
                b.next = now + 70 + Math.random() * 110;
            }
            // ataque rápido, caída lenta
            b.now += (b.target - b.now) * (b.target < b.now ? 0.45 : 0.12);
            // marca de pico: sube de golpe, espera y cae con gravedad
            var capTarget = b.now - CAP_GAP;
            if (capTarget <= b.cap) { b.cap = capTarget; b.capHold = 18; b.capVel = 0; }
            else if (b.capHold > 0) { b.capHold--; }
            else { b.capVel = (b.capVel || 0) + 0.35; b.cap = Math.min(capTarget, b.cap + b.capVel); }
        });
        draw();
    }

    var last = 0, visible = true;
    function loop(now) {
        requestAnimationFrame(loop);
        if (!visible || document.hidden || now - last < 1000 / 30) return;
        last = now;
        // si la ilustración cambió de tamaño o lugar, se reacomoda el canvas
        if (img.offsetWidth + "x" + img.offsetHeight + "@" + img.offsetLeft + "," + img.offsetTop !== placed) place();
        step(now);
    }

    function start() {
        img.parentNode.insertBefore(canvas, img.nextSibling);
        place();
        if (reduceMotion) return; // barras fijas en su posición original
        if ("IntersectionObserver" in window) {
            new IntersectionObserver(function (e) { visible = e[0].isIntersecting; }).observe(canvas);
        }
        requestAnimationFrame(loop);
    }

    // Se cambia a la versión sin barras; si no carga, se deja la original sin animar.
    var clean = new Image();
    clean.onload = function () {
        img.addEventListener("load", function onl() { img.removeEventListener("load", onl); start(); });
        img.src = NO_BARS_SRC;
    };
    clean.src = NO_BARS_SRC;

    var rt;
    function later() { clearTimeout(rt); rt = setTimeout(place, 100); }
    if ("ResizeObserver" in window) new ResizeObserver(later).observe(img);
    else window.addEventListener("resize", later);
})();

/* =========================================================
   Bachiradio — carrusel "Voces del Bachillerato Nacional"
   ========================================================= */
(function () {
    var track = document.querySelector(".br-voces__track");
    if (!track) return;
    function step(dir) {
        var item = track.querySelector(".br-voces__item");
        var gap = parseFloat(getComputedStyle(track).columnGap) || 0;
        var amount = item ? item.getBoundingClientRect().width + gap : 200;
        var atEnd = track.scrollLeft + track.clientWidth >= track.scrollWidth - 2;
        var atStart = track.scrollLeft <= 2;
        if (dir > 0 && atEnd) track.scrollLeft = 0;
        else if (dir < 0 && atStart) track.scrollLeft = track.scrollWidth;
        else track.scrollBy({ left: dir * amount, behavior: "smooth" });
    }
    var prev = document.querySelector(".br-voces__nav--prev");
    var next = document.querySelector(".br-voces__nav--next");
    if (prev) prev.addEventListener("click", function () { step(-1); });
    if (next) next.addEventListener("click", function () { step(1); });
})();

/* =========================================================
   Bachiradio — modal de reproducción (Tainacan)
   ========================================================= */
(function () {
    var TAINACAN_ITEM_URL = "https://tainacan.bidiban.sep.gob.mx/wp-json/tainacan/v2/items/";

    var modal = document.getElementById("brPlayerModal");
    if (!modal) return;

    var audioEl = document.getElementById("brModalAudio");
    var titleEl = document.getElementById("brModalTitle");
    var tagEl = document.getElementById("brModalTag");
    var descEl = document.getElementById("brModalDesc");
    var metaEl = document.getElementById("brModalMeta");

    var lastFocusedEl = null;
    var currentRequestId = 0;

    // Campos de metadata que ya se muestran aparte o son de uso interno de Tainacan.
    var META_SKIP = ["titulo-2", "public_url", "modification_date", "user_last_modified", "creation_date"];
    var TAG_KEY_HINTS = ["asignatura"];

    function setState(state) {
        modal.classList.remove("is-loading", "is-error", "is-ready");
        modal.classList.add("is-" + state);
    }

    function resetContent() {
        audioEl.pause();
        audioEl.removeAttribute("src");
        audioEl.load();
        titleEl.textContent = "";
        tagEl.textContent = "";
        descEl.textContent = "";
        metaEl.innerHTML = "";
    }

    function extractAudioSrc(item) {
        if (item.document_as_html) {
            var match = /src="([^"]+)"/.exec(item.document_as_html);
            if (match) return match[1];
        }
        return "";
    }

    function findTag(metadata) {
        for (var key in metadata) {
            if (TAG_KEY_HINTS.some(function (hint) { return key.indexOf(hint) !== -1; })) {
                var value = metadata[key].value_as_string;
                if (value) return value;
            }
        }
        return "";
    }

    function renderMeta(metadata) {
        metaEl.innerHTML = "";
        Object.keys(metadata).forEach(function (key) {
            if (META_SKIP.indexOf(key) !== -1) return;
            var field = metadata[key];
            var value = field.value_as_string;
            if (!value) return;

            var row = document.createElement("div");
            var dt = document.createElement("dt");
            dt.textContent = field.name;
            var dd = document.createElement("dd");
            dd.textContent = value;
            row.appendChild(dt);
            row.appendChild(dd);
            metaEl.appendChild(row);
        });
    }

    function renderItem(item) {
        titleEl.textContent = item.title || "";
        descEl.textContent = item.description || "";
        tagEl.textContent = findTag(item.metadata || {});

        var src = extractAudioSrc(item);
        if (src) audioEl.setAttribute("src", src);

        if (item.metadata) renderMeta(item.metadata);
    }

    function loadEpisode(id) {
        var requestId = ++currentRequestId;
        resetContent();
        setState("loading");

        fetch(TAINACAN_ITEM_URL + encodeURIComponent(id))
            .then(function (res) {
                if (!res.ok) throw new Error("HTTP " + res.status);
                return res.json();
            })
            .then(function (item) {
                if (requestId !== currentRequestId) return; // el modal se cerró/cambió de episodio
                renderItem(item);
                setState("ready");
            })
            .catch(function () {
                if (requestId !== currentRequestId) return;
                setState("error");
            });
    }

    function openModal(id) {
        lastFocusedEl = document.activeElement;
        modal.classList.add("is-open");
        modal.setAttribute("aria-hidden", "false");
        document.body.style.overflow = "hidden";

        if (!id) {
            setState("error");
            return;
        }
        loadEpisode(id);
    }

    function closeModal() {
        currentRequestId++; // invalida cualquier fetch en curso
        modal.classList.remove("is-open");
        modal.setAttribute("aria-hidden", "true");
        document.body.style.overflow = "";
        resetContent();
        setState("loading");
        if (lastFocusedEl && typeof lastFocusedEl.focus === "function") {
            lastFocusedEl.focus();
        }
    }

    document.addEventListener("click", function (event) {
        var playBtn = event.target.closest(".br-play");
        if (playBtn) {
            event.preventDefault();
            openModal(playBtn.getAttribute("data-tainacan-id"));
            return;
        }
        if (event.target.closest("[data-br-modal-close]")) {
            closeModal();
        }
    });

    document.addEventListener("keydown", function (event) {
        if (event.key === "Escape" && modal.classList.contains("is-open")) {
            closeModal();
        }
    });
})();
