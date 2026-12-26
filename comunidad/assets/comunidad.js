// Bóveda de la comunidad: botones de copiar, selector Mac/Windows, progreso de la guía y checklists.
(function () {
  function store(key, val) {
    try {
      if (val === undefined) return localStorage.getItem(key);
      localStorage.setItem(key, val);
    } catch (e) { return null; }
  }

  // Copiar
  document.querySelectorAll('[data-copy]').forEach(function (btn) {
    btn.addEventListener('click', function () {
      var src = document.getElementById(btn.getAttribute('data-copy'));
      if (!src) return;
      var text = src.innerText;
      var done = function () {
        var old = btn.textContent;
        btn.textContent = 'Copiado';
        btn.classList.add('is-done');
        setTimeout(function () { btn.textContent = old; btn.classList.remove('is-done'); }, 1800);
      };
      var fallback = function () {
        var r = document.createRange(); r.selectNodeContents(src);
        var s = window.getSelection(); s.removeAllRanges(); s.addRange(r);
        try { document.execCommand('copy'); done(); } catch (e) {}
      };
      if (navigator.clipboard && navigator.clipboard.writeText) {
        navigator.clipboard.writeText(text).then(done, fallback);
      } else { fallback(); }
    });
  });

  // Mac / Windows
  var osBtns = document.querySelectorAll('[data-os]');
  if (osBtns.length) {
    var guess = /Mac|iPhone|iPad/.test(navigator.platform || navigator.userAgent) ? 'mac' : 'win';
    var setOs = function (os) {
      document.documentElement.setAttribute('data-os', os);
      osBtns.forEach(function (b) { b.setAttribute('aria-pressed', b.getAttribute('data-os') === os ? 'true' : 'false'); });
      store('boveda-os', os);
    };
    setOs(store('boveda-os') || guess);
    osBtns.forEach(function (b) { b.addEventListener('click', function () { setOs(b.getAttribute('data-os')); }); });
  }

  // Progreso de la guía
  var steps = document.querySelectorAll('.step[data-step]');
  if (steps.length) {
    var key = 'boveda-guia-' + (document.body.getAttribute('data-guide') || 'x');
    var saved = {};
    try { saved = JSON.parse(store(key) || '{}') || {}; } catch (e) { saved = {}; }
    var bar = document.querySelector('.progress__bar i');
    var txt = document.querySelector('.progress__txt b');
    var fin = document.querySelector('.fin');
    var paint = function () {
      var n = 0;
      steps.forEach(function (s) {
        var on = !!saved[s.getAttribute('data-step')];
        s.classList.toggle('is-done', on);
        var b = s.querySelector('.done-btn');
        if (b) b.textContent = on ? 'Hecho ✓' : 'Listo, siguiente paso';
        var a = document.querySelector('[data-ir="' + s.getAttribute('data-step') + '"]');
        if (a) { a.classList.toggle('is-done', on); a.querySelector('.oculto').textContent = on ? ' (hecho)' : ''; }
        if (on) n++;
      });
      if (bar) bar.style.width = (n / steps.length * 100) + '%';
      if (txt) txt.textContent = n;
      if (fin) fin.hidden = n < steps.length;
    };
    steps.forEach(function (s, i) {
      var b = s.querySelector('.done-btn');
      if (!b) return;
      b.addEventListener('click', function () {
        var id = s.getAttribute('data-step');
        saved[id] = !saved[id];
        store(key, JSON.stringify(saved));
        paint();
        if (!saved[id]) return;
        var suave = window.matchMedia('(prefers-reduced-motion: reduce)').matches ? 'auto' : 'smooth';
        if (fin && !fin.hidden) { fin.scrollIntoView({ behavior: suave, block: 'center' }); fin.focus({ preventScroll: true }); }
        else if (steps[i + 1]) {
          steps[i + 1].scrollIntoView({ behavior: suave, block: 'start' });
          var h = steps[i + 1].querySelector('h2');
          h.tabIndex = -1;
          h.focus({ preventScroll: true });
        }
      });
    });
    paint();

    // El índice marca el paso que estás leyendo
    var enlaces = document.querySelectorAll('[data-ir]');
    if (enlaces.length && 'IntersectionObserver' in window) {
      var visibles = {};
      var io = new IntersectionObserver(function (es) {
        es.forEach(function (en) { visibles[en.target.getAttribute('data-step')] = en.isIntersecting; });
        var actual = null;
        enlaces.forEach(function (a) { if (visibles[a.getAttribute('data-ir')]) actual = a; });
        enlaces.forEach(function (a) {
          if (a === actual) a.setAttribute('aria-current', 'step'); else a.removeAttribute('aria-current');
        });
      }, { rootMargin: '-35% 0px -60% 0px' });
      steps.forEach(function (s) { io.observe(s); });
    }
  }

  // Checklists que se recuerdan
  document.querySelectorAll('.check[data-key]').forEach(function (list) {
    var k = 'boveda-check-' + list.getAttribute('data-key');
    var st = {};
    try { st = JSON.parse(store(k) || '{}') || {}; } catch (e) { st = {}; }
    list.querySelectorAll('input[type=checkbox]').forEach(function (cb) {
      cb.checked = !!st[cb.id];
      cb.addEventListener('change', function () { st[cb.id] = cb.checked; store(k, JSON.stringify(st)); });
    });
  });

  // Profundidad: tarjetas que entran girando y se inclinan hacia el puntero
  var mq = function (q) { return window.matchMedia(q).matches; };
  var quieto = window.matchMedia('(prefers-reduced-motion: reduce)');
  var clamp = function (v) { return Math.min(1, Math.max(0, v)); };
  var tilt = [].slice.call(document.querySelectorAll('.card, .feature, .panel'));
  var ticking = false;
  var activa = false;
  var entrada = function () {
    ticking = false;
    var vh = window.innerHeight;
    if (window.innerWidth <= 700 || quieto.matches) { // sin entrada 3D: se limpia una vez y no se mide más
      if (activa) tilt.forEach(function (el) { el.style.removeProperty('--in'); });
      activa = false;
      return;
    }
    activa = true;
    // primero se mide todo y después se escribe, para no recalcular en cada tarjeta
    var tops = tilt.map(function (el) { return el.offsetParent ? el.offsetParent.getBoundingClientRect().top + el.offsetTop : 0; });
    tilt.forEach(function (el, i) {
      el.style.setProperty('--in', (1 - clamp((vh - tops[i]) / (vh * 0.4))).toFixed(3));
    });
  };
  var pedir = function () { if (!ticking) { ticking = true; requestAnimationFrame(entrada); } };
  if (tilt.length) {
    window.addEventListener('scroll', pedir, { passive: true });
    window.addEventListener('resize', pedir);
    if (quieto.addEventListener) quieto.addEventListener('change', pedir);
    entrada();
  }
  if (!mq('(hover: hover) and (pointer: fine)')) return;
  tilt.forEach(function (el) {
    var box = null, scroll = 0;
    el.addEventListener('pointerenter', function () {
      if (quieto.matches) return;
      box = el.getBoundingClientRect(); scroll = window.scrollY;
      el.classList.add('is-tilting');
    });
    el.addEventListener('pointermove', function (ev) {
      if (!box) return;
      var x = clamp((ev.clientX - box.left) / box.width);
      var y = clamp((ev.clientY + window.scrollY - scroll - box.top) / box.height);
      var g = el.classList.contains('feature') ? 5 : 10; // la grande, más suave
      el.style.setProperty('--ry', ((x - 0.5) * g).toFixed(2) + 'deg');
      el.style.setProperty('--rx', ((0.5 - y) * g).toFixed(2) + 'deg');
      el.style.setProperty('--mx', (x * 100).toFixed(1) + '%');
      el.style.setProperty('--my', (y * 100).toFixed(1) + '%');
    });
    el.addEventListener('pointerleave', function () {
      box = null;
      el.classList.remove('is-tilting');
      el.style.removeProperty('--rx'); el.style.removeProperty('--ry');
    });
  });
  var iso = document.querySelector('.iso, .demo');
  if (iso) window.addEventListener('pointermove', function (ev) {
    if (quieto.matches) return;
    iso.style.setProperty('--px', (ev.clientX / window.innerWidth - 0.5).toFixed(3));
    iso.style.setProperty('--py', (ev.clientY / window.innerHeight - 0.5).toFixed(3));
  }, { passive: true });
})();
