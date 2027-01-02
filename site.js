/*
  Thymebridge site script.
  - Runs the one-question-per-screen quiz on any page that defines window.QUIZ
  - Sends the contact form on contact.html
  - Shows or hides phone / WhatsApp / opening hours / company number from config.js
  Forms post to /api/lead (sends to HighLevel) and to Web3Forms (emails the lead).
*/
(function () {
  'use strict';

  var SITE = window.SITE || {};

  /* ---------- helpers ---------- */

  function esc(s) {
    return String(s == null ? '' : s)
      .replace(/&/g, '&amp;').replace(/</g, '&lt;').replace(/>/g, '&gt;')
      .replace(/"/g, '&quot;').replace(/'/g, '&#39;');
  }

  function isPlaceholder(v) {
    return !v || /^\[.*\]$/.test(String(v).trim());
  }

  function tracking() {
    var out = { page: location.pathname.split('/').pop() || 'index.html' };
    var p = new URLSearchParams(location.search);
    ['utm_source', 'utm_medium', 'utm_campaign', 'utm_content', 'utm_term', 'fbclid'].forEach(function (k) {
      if (p.get(k)) out[k] = p.get(k);
    });
    return out;
  }

  function postJSON(url, body) {
    return fetch(url, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json', 'Accept': 'application/json' },
      body: JSON.stringify(body)
    }).then(function (r) {
      return r.json().catch(function () { return {}; }).then(function (data) {
        if (!r.ok || !(data.ok || data.success)) throw new Error(url + ': ' + ((data && (data.error || data.message)) || r.status));
        return true;
      });
    });
  }

  // Email copy of the lead via Web3Forms (set web3formsKey in config.js)
  function emailLead(payload) {
    var title = payload.service || (payload.form === 'contact' ? 'Contact form' : 'Website lead');
    var body = {
      access_key: SITE.web3formsKey,
      subject: 'New lead: ' + title + ' – ' + (payload.full_name || '') + (payload.postcode ? ' (' + payload.postcode + ')' : ''),
      from_name: 'Thymebridge Website',
      botcheck: payload.website || ''
    };
    if (payload.email) body.replyto = payload.email;
    Object.keys(payload).forEach(function (k) {
      if (['website', 'form', 'first_name', 'last_name', 'submitted_at'].indexOf(k) === -1 && payload[k] !== '') body[k] = payload[k];
    });
    return postJSON('https://api.web3forms.com/submit', body);
  }

  // Sends the lead every way that's set up. Succeeds if at least one gets through.
  function send(payload) {
    // Opened straight from your computer (not uploaded yet): pretend it sent so you can test the screens.
    if (location.protocol === 'file:') {
      console.warn('Thymebridge: preview mode — upload the site for forms to send.', payload);
      return Promise.resolve();
    }
    var jobs = [postJSON('/api/lead', payload)];
    if (!isPlaceholder(SITE.web3formsKey)) jobs.push(emailLead(payload));

    return new Promise(function (resolve, reject) {
      var pending = jobs.length, done = false, errors = [];
      jobs.forEach(function (job) {
        job.then(function () {
          if (!done) { done = true; resolve(); }
        }).catch(function (e) {
          errors.push(e);
          console.error(e);
          if (--pending === 0 && !done) reject(errors[0]);
        });
      });
    });
  }

  function hasPhone() { return !isPlaceholder(SITE.phone); }
  function hasWhatsapp() { return !isPlaceholder(SITE.whatsapp); }

  /* ---------- Meta Pixel: loads only once metaPixelId is set in config.js ---------- */

  function loadMetaPixel() {
    var id = String(SITE.metaPixelId || '').trim();
    if (!/^\d{6,20}$/.test(id) || window.fbq) return;
    var n = window.fbq = function () {
      n.callMethod ? n.callMethod.apply(n, arguments) : n.queue.push(arguments);
    };
    if (!window._fbq) window._fbq = n;
    n.push = n; n.loaded = true; n.version = '2.0'; n.queue = [];
    var t = document.createElement('script');
    t.async = true;
    t.src = 'https://connect.facebook.net/en_US/fbevents.js';
    document.head.appendChild(t);
    window.fbq('init', id);
    window.fbq('track', 'PageView');
  }

  // Called only after an enquiry has really sent
  function trackMetaLead(service) {
    if (typeof window.fbq === 'function') {
      window.fbq('track', 'Lead', { content_name: service });
    }
  }

  function trackLead(service) {
    trackMetaLead(service);
    // Google Ads conversion: only fires after a lead has really sent
    if (typeof window.gtag === 'function') {
      window.gtag('event', 'conversion', { 'send_to': 'AW-17965600952/IjL2CIGRsbodELih1fZC' });
    }
  }

  function fallbackContact() {
    if (hasPhone()) {
      return 'call <a href="tel:' + esc(SITE.phone.replace(/\s/g, '')) + '">' + esc(SITE.phone) + '</a>';
    }
    return 'email <a href="mailto:' + esc(SITE.email) + '">' + esc(SITE.email) + '</a>';
  }

  var HONEYPOT = '<label class="trap" aria-hidden="true">Website<input name="website" type="text" tabindex="-1" autocomplete="off"></label>';

  var UK_POSTCODE = /^[A-Z]{1,2}[0-9][A-Z0-9]?\s*[0-9][A-Z]{2}$/i;

  function validPhone(v) {
    var digits = v.replace(/[^\d]/g, '');
    return digits.length >= 10 && digits.length <= 13;
  }

  function validEmail(v) {
    return /^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(v);
  }

  /* ---------- quiz ---------- */

  function runQuiz(cfg) {
    var card = document.getElementById('quiz');
    if (!card) return;

    var steps = cfg.questions.concat([{ type: 'postcode' }, { type: 'contact' }]);
    var answers = {};
    var lead = { postcode: '', name: '', phone: '', email: '' };
    var i = 0;

    function progress() {
      var n = i + 1;
      var pct = Math.round((n / steps.length) * 100);
      return '' +
        '<div class="progress">' +
          '<div class="progress-row">' +
            '<button type="button" class="back' + (i === 0 ? ' is-hidden' : '') + '" data-back' + (i === 0 ? ' tabindex="-1" aria-hidden="true"' : '') + ' aria-label="Previous question">← Back</button>' +
            '<span>Question ' + n + ' of ' + steps.length + '</span>' +
          '</div>' +
          '<div class="bar" role="progressbar" aria-valuemin="0" aria-valuemax="100" aria-valuenow="' + pct + '"><span style="width:' + pct + '%"></span></div>' +
        '</div>';
    }

    function choiceStep(q) {
      var html = progress();
      if (i === 0 && cfg.eyebrow) html += '<p class="eyebrow">' + esc(cfg.eyebrow) + '</p>';
      html += '<h2 class="q-title" tabindex="-1">' + esc(q.title) + '</h2>';
      if (q.sub) html += '<p class="sub">' + esc(q.sub) + '</p>';
      html += '<div class="options">';
      q.options.forEach(function (opt, k) {
        var sel = answers[q.id] === opt ? ' selected' : '';
        html += '<button type="button" class="option' + sel + '" data-opt="' + k + '">' + esc(opt) + '</button>';
      });
      html += '</div>';
      if (q.hint) html += '<p class="hint">' + esc(q.hint) + '</p>';
      if (q.callNote && hasPhone()) {
        html += '<p class="hint call-note">' + esc(q.callNote) + ' <a href="tel:' + esc(SITE.phone.replace(/[^\d+]/g, '')) + '">' + esc(SITE.phone) + '</a></p>';
      }
      return html;
    }

    // Free-text step: { type: 'text', id, title, sub, placeholder, minLength }
    function textStep(q) {
      var html = progress();
      if (i === 0 && cfg.eyebrow) html += '<p class="eyebrow">' + esc(cfg.eyebrow) + '</p>';
      html += '<h2 class="q-title" tabindex="-1">' + esc(q.title) + '</h2>';
      if (q.sub) html += '<p class="sub">' + esc(q.sub) + '</p>';
      html += '<form class="fields" data-form="text" novalidate>' +
          '<label class="field"><span class="sr-only">' + esc(q.title) + '</span>' +
            '<textarea name="answer" rows="4" maxlength="2000" placeholder="' + esc(q.placeholder || '') + '" required>' + esc(answers[q.id] || '') + '</textarea>' +
          '</label>' +
          '<p class="error" role="alert"></p>' +
          '<button class="btn" type="submit">Continue</button>' +
        '</form>';
      return html;
    }

    function postcodeStep() {
      return progress() +
        '<h2 class="q-title" tabindex="-1">What\'s your postcode?</h2>' +
        '<form class="fields" data-form="postcode" novalidate>' +
          '<label class="field">So we can check we cover your area' +
            '<input class="upper" name="postcode" type="text" autocomplete="postal-code" inputmode="text" placeholder="e.g. B3 2BS" value="' + esc(lead.postcode) + '" required>' +
          '</label>' +
          '<p class="error" role="alert"></p>' +
          '<button class="btn" type="submit">Continue</button>' +
        '</form>';
    }

    function contactStep() {
      return progress() +
        '<h2 class="q-title" tabindex="-1">Where should we send your price?</h2>' +
        '<form class="fields" data-form="contact" novalidate>' +
          '<label class="field">Full name' +
            '<input name="fullname" type="text" autocomplete="name" value="' + esc(lead.name) + '" required>' +
          '</label>' +
          '<label class="field">Mobile number' +
            '<input name="phone" type="tel" autocomplete="tel" inputmode="tel" value="' + esc(lead.phone) + '" required>' +
          '</label>' +
          '<label class="field"><span>Email <span class="optional">(optional)</span></span>' +
            '<input name="email" type="email" autocomplete="email" inputmode="email" value="' + esc(lead.email) + '">' +
          '</label>' +
          HONEYPOT +
          '<p class="error" role="alert"></p>' +
          '<button class="btn" type="submit">' + esc(cfg.submitLabel || 'Get my fixed price') + '</button>' +
          '<p class="small">We\'ll call you shortly to confirm details. We only use your details to quote for this job. <a href="https://sites.google.com/thymebridge.com/thymebridgeprivacypolicy/home" target="_blank" rel="noopener">Privacy policy</a></p>' +
        '</form>';
    }

    function thanksStep() {
      var html = '<div class="tick" aria-hidden="true"><svg width="28" height="28" viewBox="0 0 24 24" fill="none" stroke="#0B2E21" stroke-width="2.8" stroke-linecap="round" stroke-linejoin="round"><path d="M20 6 9 17l-5-5"/></svg></div>' +
        '<h2 class="q-title" tabindex="-1">Thanks — we\'ll call you shortly</h2>' +
        '';
      if (hasWhatsapp()) {
        html += '<p class="sub">' + esc(cfg.thanksText || 'One of our team will be in touch to confirm your price.') + '</p>';
        html += '<a class="btn" href="https://wa.me/' + esc(SITE.whatsapp) + '?text=' + encodeURIComponent('Hi Thymebridge, here are my photos for the ' + cfg.service + ' quote') + '">Send photos on WhatsApp</a>';
      } else {
        html += '<p class="sub">One of our team will call you shortly to talk through the job and confirm your price.</p>';
      }
      html += '<button type="button" class="link-btn" data-restart>Start again</button>';
      return html;
    }

    function render(focus) {
      var step = steps[i];
      if (i >= steps.length) card.innerHTML = thanksStep();
      else if (step.type === 'postcode') card.innerHTML = postcodeStep();
      else if (step.type === 'contact') card.innerHTML = contactStep();
      else if (step.type === 'text') card.innerHTML = textStep(step);
      else card.innerHTML = choiceStep(step);

      if (focus) {
        var h = card.querySelector('.q-title');
        if (h) h.focus({ preventScroll: true });
        window.scrollTo(0, 0);
      }
    }

    function next() { i += 1; render(true); }

    card.addEventListener('click', function (e) {
      var t = e.target.closest('button');
      if (!t || !card.contains(t)) return;
      if (t.hasAttribute('data-back')) { i = Math.max(0, i - 1); render(true); return; }
      if (t.hasAttribute('data-restart')) {
        i = 0; answers = {}; lead = { postcode: '', name: '', phone: '', email: '' };
        render(true); return;
      }
      if (t.hasAttribute('data-opt')) {
        var q = steps[i];
        answers[q.id] = q.options[Number(t.getAttribute('data-opt'))];
        next();
      }
    });

    card.addEventListener('submit', function (e) {
      e.preventDefault();
      var form = e.target;
      var err = form.querySelector('.error');
      err.textContent = '';
      form.querySelectorAll('input, textarea').forEach(function (inp) { inp.removeAttribute('aria-invalid'); });

      if (form.getAttribute('data-form') === 'text') {
        var q = steps[i];
        var val = form.answer.value.trim();
        if (val.length < (q.minLength || 1)) {
          form.answer.setAttribute('aria-invalid', 'true');
          err.textContent = q.errorText || 'Please tell us a bit more about the job.';
          form.answer.focus();
          return;
        }
        answers[q.id] = val;
        next();
        return;
      }

      if (form.getAttribute('data-form') === 'postcode') {
        var pc = form.postcode.value.trim().toUpperCase();
        if (!UK_POSTCODE.test(pc)) {
          form.postcode.setAttribute('aria-invalid', 'true');
          err.textContent = 'Please enter a full UK postcode.';
          form.postcode.focus();
          return;
        }
        lead.postcode = pc;
        next();
        return;
      }

      // contact step
      lead.name = form.fullname.value.trim();
      lead.phone = form.phone.value.trim();
      lead.email = form.email.value.trim();

      if (!lead.name) {
        form.fullname.setAttribute('aria-invalid', 'true');
        err.textContent = 'Please enter your name.';
        form.fullname.focus();
        return;
      }
      if (!validPhone(lead.phone)) {
        form.phone.setAttribute('aria-invalid', 'true');
        err.textContent = 'Please enter a valid mobile number.';
        form.phone.focus();
        return;
      }
      if (lead.email && !validEmail(lead.email)) {
        form.email.setAttribute('aria-invalid', 'true');
        err.textContent = 'That email doesn\'t look right — check it or leave it blank.';
        form.email.focus();
        return;
      }

      var btn = form.querySelector('button[type="submit"]');
      btn.disabled = true;
      btn.textContent = 'Sending…';

      var parts = lead.name.split(/\s+/);
      var blanks = {};
      (cfg.blankFields || []).forEach(function (k) { blanks[k] = ''; });
      var payload = Object.assign({
        form: 'quiz',
        service: cfg.service,
        first_name: parts[0],
        last_name: parts.slice(1).join(' '),
        full_name: lead.name,
        phone: lead.phone,
        email: lead.email,
        postcode: lead.postcode,
        website: form.website ? form.website.value : '',
        submitted_at: new Date().toISOString()
      }, blanks, answers, tracking());

      send(payload).then(function () {
        trackLead(cfg.service);
        next();
      }).catch(function (ex) {
        console.error(ex);
        btn.disabled = false;
        btn.textContent = cfg.submitLabel || 'Get my fixed price';
        err.innerHTML = 'Sorry, that didn\'t send. Please try again or ' + fallbackContact() + '.';
      });
    });

    render(false);
  }

  /* ---------- contact form ---------- */

  function runContactForm() {
    var form = document.getElementById('contact-form');
    if (!form) return;
    var err = form.querySelector('.error');
    var done = document.getElementById('contact-done');

    form.addEventListener('submit', function (e) {
      e.preventDefault();
      err.textContent = '';
      var name = form.fullname.value.trim();
      var phone = form.phone.value.trim();
      var email = form.email.value.trim();
      var message = form.message.value.trim();

      if (!name) { err.textContent = 'Please enter your name.'; form.fullname.focus(); return; }
      if (!phone && !email) { err.textContent = 'Please give a phone number or email so we can reply.'; form.phone.focus(); return; }
      if (phone && !validPhone(phone)) { err.textContent = 'Please check your phone number.'; form.phone.focus(); return; }
      if (email && !validEmail(email)) { err.textContent = 'Please check your email address.'; form.email.focus(); return; }
      if (!message) { err.textContent = 'Please add a short message.'; form.message.focus(); return; }

      var btn = form.querySelector('button[type="submit"]');
      btn.disabled = true;
      btn.textContent = 'Sending…';

      var parts = name.split(/\s+/);
      send(Object.assign({
        form: 'contact',
        first_name: parts[0],
        last_name: parts.slice(1).join(' '),
        full_name: name,
        phone: phone,
        email: email,
        postcode: form.postcode ? form.postcode.value.trim().toUpperCase() : '',
        message: message,
        website: form.website ? form.website.value : '',
        submitted_at: new Date().toISOString()
      }, tracking())).then(function () {
        trackMetaLead('Contact form');
        form.hidden = true;
        done.hidden = false;
        done.focus();
      }).catch(function (ex) {
        console.error(ex);
        btn.disabled = false;
        btn.textContent = 'Send message';
        err.innerHTML = 'Sorry, that didn\'t send. Please email <a href="mailto:' + esc(SITE.email) + '">' + esc(SITE.email) + '</a>.';
      });
    });
  }

  /* ---------- phone, WhatsApp, hours, company number from config.js ---------- */

  function applySettings() {
    var tel = hasPhone() ? SITE.phone.replace(/[^\d+]/g, '') : '';
    document.querySelectorAll('[data-phone-link]').forEach(function (a) { if (tel) a.href = 'tel:' + tel; });
    document.querySelectorAll('[data-phone-text]').forEach(function (el) { if (tel) el.textContent = SITE.phone; });
    document.querySelectorAll('[data-needs-phone]').forEach(function (el) { el.hidden = !tel; });

    var wa = hasWhatsapp() ? String(SITE.whatsapp).replace(/[^\d]/g, '') : '';
    document.querySelectorAll('[data-whatsapp-link]').forEach(function (a) { if (wa) a.href = 'https://wa.me/' + wa; });
    document.querySelectorAll('[data-needs-whatsapp]').forEach(function (el) { el.hidden = !wa; });

    var hours = isPlaceholder(SITE.openingHours) ? '' : SITE.openingHours;
    document.querySelectorAll('[data-hours]').forEach(function (el) { el.textContent = hours; el.hidden = !hours; });

    var co = isPlaceholder(SITE.companyNumber) ? '' : SITE.companyNumber;
    document.querySelectorAll('[data-company-number]').forEach(function (el) { el.textContent = co; });
    document.querySelectorAll('[data-needs-company]').forEach(function (el) { el.hidden = !co; });
  }

  /* ---------- footer year ---------- */

  function setYear() {
    document.querySelectorAll('[data-year]').forEach(function (el) {
      el.textContent = new Date().getFullYear();
    });
  }

  loadMetaPixel();

  document.addEventListener('DOMContentLoaded', function () {
    applySettings();
    if (window.QUIZ) runQuiz(window.QUIZ);
    runContactForm();
    setYear();
  });
})();
