/*
  Thymebridge site settings — edit these and every page updates.

  Leave a setting empty ('') and the site hides it:
  no phone number = no "Call us" buttons anywhere, no WhatsApp number = no WhatsApp buttons.

  web3formsKey: free key from web3forms.com (enter contact@thymebridge.com, they email you the key).
                Every form submission is then emailed to you.
  HighLevel is connected in Vercel: Settings > Environment Variables > HIGHLEVEL_WEBHOOK.
*/
window.SITE = {
  phone: '0161 399 0623',
  whatsapp: '',         // international format, no + or spaces, e.g. '447700900000'
  openingHours: '',     // e.g. 'Mon–Sat, 8am–8pm'
  companyNumber: '16919255',    // from Companies House, e.g. '12345678'
  web3formsKey: '837cdff7-d4b9-4952-a7bf-6fbca7d8649a',     // paste your Web3Forms access key here
  email: 'contact@thymebridge.com'
};
