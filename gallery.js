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
