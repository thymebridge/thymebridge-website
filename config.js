/*
  Thymebridge site settings — edit these and every page updates.

  IMPORTANT: browsers keep this file for a year. After any change here (or in styles.css,
  site.js or gallery.js), raise the ?v= number on every page, e.g. ?v=20 to ?v=21,
  or returning visitors keep seeing the old version.

  Leave a setting empty ('') and the site hides it:
  no phone number = no "Call us" buttons anywhere, no WhatsApp number = no WhatsApp buttons.

  web3formsKey: free key from web3forms.com (enter contact@thymebridge.com, they email you the key).
                Every form submission is then emailed to you.
  HighLevel is connected in Vercel: Settings > Environment Variables > HIGHLEVEL_WEBHOOK.
*/
window.SITE = {
  phone: '0161 399 0623',
  whatsapp: '', // TBC — add 447... to enable WhatsApp CTAs site-wide (no + or spaces)
  openingHours: '24/7 for emergencies',
  companyNumber: '16919255',    // from Companies House, e.g. '12345678'
  web3formsKey: '837cdff7-d4b9-4952-a7bf-6fbca7d8649a',     // paste your Web3Forms access key here
  email: 'contact@thymebridge.com',

  // Meta Pixel: paste the Pixel ID (numbers only) to switch on PageView and Lead tracking.
  metaPixelId: '',

  // Guide prices: fill in all four, e.g. '£150', then set showGuidePrices to true.
  // Any price still set to £TBC stays hidden.
  showGuidePrices: false,
  callOutFrom: '£TBC',
  eicrDomesticFrom: '£TBC',
  consumerUnitFrom: '£TBC',
  // CONFLICT to settle: the site says EV chargers from £400, but past ads said £550 and £780.
  // If the answer isn't £400, also change it on the home, services, ev-charger and battery-storage pages.
  evChargerFrom: '£TBC'
};

// Shows the guide prices. Called by the pages right after each price block. No need to edit.
window.showPriceGuide = function () {
  if (window.SITE.showGuidePrices !== true) return;
  document.querySelectorAll('[data-price-guide]').forEach(function (block) {
    var any = false;
    block.querySelectorAll('[data-price-item]').forEach(function (item) {
      var el = item.querySelector('[data-price]');
      var value = window.SITE[el.getAttribute('data-price')];
      var ok = !!value && !/TBC/i.test(value);
      if (ok) { el.textContent = value; any = true; }
      item.hidden = !ok;
    });
    block.hidden = !any;
  });
};
