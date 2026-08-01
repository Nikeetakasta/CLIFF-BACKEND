const nodemailer = require('nodemailer');
const { getEmailCredentials } = require('../config/env');

const { user, password } = getEmailCredentials();

const transporter = nodemailer.createTransport({
  service: 'gmail',
  auth: {
    user,
    pass: password,
  },
});

transporter.verify((error) => {
  if (error) {
    console.error('❌ Email configuration error:', error.message);
  } else {
    console.log('✅ Email service ready');
  }
});

function getFromAddress() {
  return user || 'noreply@cliff-festival.com';
}

module.exports = { transporter, getFromAddress };
