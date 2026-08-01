const { FESTIVAL } = require('../config/festival');

const CONTACT_INFO = {
  email: 'info@cliffawards.in',
  phone: '+91 9819161221',
  phoneTel: '+919819161221',
  website: 'https://www.cliffawards.in',
  websiteLabel: 'www.cliffawards.in',
  address: {
    line1: 'B-602 Shiv Gauri Apartment',
    line2: 'Chincholi Bunder Road, Malad (West)',
    line3: 'Mumbai – 400 064, Maharashtra, India',
    full: 'B-602 Shiv Gauri Apartment, Chincholi Bunder Road, Malad (West), Mumbai – 400 064, Maharashtra, India',
  },
  social: {
    facebook: {
      label: 'Creative Life International Film Festival',
      url: 'https://www.facebook.com/CreativeLifeInternationalFilmFestival',
    },
    youtube: {
      label: 'Cliff Awards',
      url: 'https://www.youtube.com/@cliffawards',
    },
    instagram: {
      label: '@cliffawards',
      url: 'https://www.instagram.com/cliffawards',
    },
    linkedin: {
      label: 'Creative Life International Film Festival',
      url: 'https://www.linkedin.com/company/creative-life-international-film-festival',
    },
    x: {
      label: '@cliffawards',
      url: 'https://x.com/cliffawards',
    },
  },
};

function getEmailFooterHtml() {
  return `
    <p style="color:#666;font-size:12px;margin-top:16px;">
      ${FESTIVAL.shortName} — ${FESTIVAL.name}<br>
      Phone: <a href="tel:${CONTACT_INFO.phoneTel}" style="color:#666;">${CONTACT_INFO.phone}</a><br>
      Email: <a href="mailto:${CONTACT_INFO.email}" style="color:#666;">${CONTACT_INFO.email}</a><br>
      Website: <a href="${CONTACT_INFO.website}" style="color:#666;">${CONTACT_INFO.websiteLabel}</a>
    </p>
  `;
}

module.exports = { CONTACT_INFO, getEmailFooterHtml };
