/* Photo viewer: tap a job card or photo to flick through that job's pictures.
   Without JavaScript the links just open the picture. */
(function () {
  var box, track, title, count, opener;

  function build() {
    box = document.createElement('dialog');
    box.className = 'viewer';
    box.setAttribute('aria-label', 'Job photos');
    box.innerHTML =
      '<div class="viewer-top"><p><strong></strong><span></span></p>' +
      '<button type="button" class="viewer-close">Close ✕</button></div>' +
      '<div class="viewer-track"></div>' +
      '<div class="viewer-nav"><button type="button" data-step="-1" aria-label="Previous photo">‹</button>' +
      '<a class="btn" href="tel:+441613990623">Call 0161 399 0623</a>' +
      '<button type="button" data-step="1" aria-label="Next photo">›</button></div>';
    document.body.appendChild(box);
    track = box.querySelector('.viewer-track');
    title = box.querySelector('strong');
    count = box.querySelector('.viewer-top span');
    box.querySelector('.viewer-close').addEventListener('click', function () { box.close(); });
    box.querySelectorAll('[data-step]').forEach(function (b) {
      b.addEventListener('click', function () { go(index() + Number(b.dataset.step)); });
    });
    track.addEventListener('scroll', update, { passive: true });
    box.addEventListener('keydown', function (e) {
      if (e.key === 'ArrowRight') go(index() + 1);
      if (e.key === 'ArrowLeft') go(index() - 1);
    });
    box.addEventListener('close', function () {
      track.innerHTML = '';
      document.documentElement.classList.remove('viewing');
      if (opener) opener.focus();
    });
  }

  function index() { return Math.round(track.scrollLeft / track.clientWidth); }
  function go(i) {
    var n = track.children.length;
    track.scrollTo({ left: ((i + n) % n) * track.clientWidth, behavior: 'smooth' });
  }
  function update() {
    var i = index(), n = track.children.length;
    count.textContent = (i + 1) + ' of ' + n;
    Array.prototype.forEach.call(track.children, function (slide, k) {
      var v = slide.querySelector('video');
      if (v) { if (k === i) v.play().catch(function () {}); else v.pause(); }
    });
  }

  document.addEventListener('click', function (e) {
    var link = e.target.closest('a[data-job]');
    if (!link || !window.HTMLDialogElement) return;
    var data = document.getElementById('job-' + link.dataset.job);
    if (!data) return;
    e.preventDefault();
    if (!box) build();
    opener = link;
    var job = JSON.parse(data.textContent);
    title.textContent = job.title;
    track.innerHTML = '';
    job.items.forEach(function (item) {
      var slide = document.createElement('div'), el;
      slide.className = 'viewer-slide';
      if (item.video) {
        el = document.createElement('video');
        el.src = item.video; el.poster = item.src;
        el.muted = true; el.loop = true; el.controls = true; el.playsInline = true; el.preload = 'metadata';
      } else {
        el = document.createElement('img');
        el.src = item.src; el.alt = item.alt; el.loading = 'lazy';
      }
      slide.appendChild(el);
      track.appendChild(slide);
    });
    box.showModal();
    document.documentElement.classList.add('viewing');
    track.scrollLeft = (Number(link.dataset.start) || 0) * track.clientWidth;
    update();
  });
})();

/* Swipe strips: arrows, counter, and videos that play only while on screen. */
(function () {
  document.querySelectorAll('.swipe').forEach(function (box) {
    var strip = box.querySelector('.strip'), slides = strip.children;
    var count = box.querySelector('.swipe-count'), nav = box.querySelector('.swipe-nav');
    if (slides.length < 2) { nav.hidden = true; return; }
    function step() { return slides[1].offsetLeft - slides[0].offsetLeft; }
    function index() {
      if (strip.scrollLeft + strip.clientWidth >= strip.scrollWidth - 2) return slides.length - 1;
      return Math.round(strip.scrollLeft / step());
    }
    function update() { count.textContent = (index() + 1) + ' of ' + slides.length; }
    box.querySelectorAll('[data-swipe]').forEach(function (b) {
      b.addEventListener('click', function () {
        var dir = Number(b.dataset.swipe), end = strip.scrollWidth - strip.clientWidth;
        var left = strip.scrollLeft + dir * step();
        if (dir > 0 && strip.scrollLeft >= end - 2) left = 0;
        if (dir < 0 && strip.scrollLeft <= 2) left = end;
        strip.scrollTo({ left: left, behavior: 'smooth' });
      });
    });
    strip.addEventListener('scroll', update, { passive: true });
    update();
  });

  var calm = window.matchMedia && window.matchMedia('(prefers-reduced-motion: reduce)').matches;
  var videos = document.querySelectorAll('video[data-auto]');
  videos.forEach(function (v) {
    v.addEventListener('click', function () { if (v.paused) v.play().catch(function () {}); else v.pause(); });
  });
  if (calm || !window.IntersectionObserver) { videos.forEach(function (v) { v.controls = true; }); return; }
  var watch = new IntersectionObserver(function (entries) {
    entries.forEach(function (e) {
      if (e.intersectionRatio >= 0.6) e.target.play().catch(function () {});
      else e.target.pause();
    });
  }, { threshold: [0, 0.6] });
  videos.forEach(function (v) { watch.observe(v); });
})();

/* Job cards: slide through the photos inside one card. */
(function () {
  document.querySelectorAll('.job-pic').forEach(function (card) {
    var strip = card.querySelector('.job-strip'), n = strip.children.length;
    var badge = card.querySelector('.badge');
    if (n < 2) return;
    function index() { return Math.round(strip.scrollLeft / strip.clientWidth); }
    strip.addEventListener('scroll', function () { badge.textContent = (index() + 1) + ' of ' + n; }, { passive: true });
    card.querySelectorAll('[data-card]').forEach(function (b) {
      b.addEventListener('click', function () {
        strip.scrollTo({ left: ((index() + Number(b.dataset.card) + n) % n) * strip.clientWidth, behavior: 'smooth' });
      });
    });
  });
})();
