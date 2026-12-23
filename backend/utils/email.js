const nodemailer = require('nodemailer');
const { env } = require('../config/env');

const isEmailConfigured = () => Boolean(env.email.service && env.email.user && env.email.password);

const escapeHtml = (value) =>
  String(value).replace(/[&<>"']/g, (c) => `&#${c.charCodeAt(0)};`);

/** Sends the password reset link. */
async function sendPasswordResetEmail(email, resetUrl, username) {
  if (!isEmailConfigured()) {
    if (env.isProduction) throw new Error('Email is not configured (EMAIL_SERVICE, EMAIL_USER, EMAIL_PASSWORD)');
    // Without a mail account the flow can still be used while developing.
    if (!env.isTest) console.log(`\nPassword reset link for ${email}:\n${resetUrl}\n`);
    return;
  }

  const transporter = nodemailer.createTransport({
    service: env.email.service,
    auth: { user: env.email.user, pass: env.email.password }
  });

  await transporter.sendMail({
    from: `"MovieSphere" <${env.email.user}>`,
    to: email,
    subject: 'Reset your MovieSphere password',
    text: `Hi ${username},\n\nSet a new password here:\n${resetUrl}\n\nThe link works for one hour. If you didn't ask for this, ignore this email and nothing changes.`,
    html: `
      <div style="font-family:Arial,sans-serif;max-width:480px;margin:0 auto;padding:32px 20px;color:#0b1220;line-height:1.6">
        <p style="font-size:20px;font-weight:700;color:#0a7ea4;margin:0 0 24px">MovieSphere</p>
        <p>Hi ${escapeHtml(username)},</p>
        <p>Use this button to set a new password. It works for one hour.</p>
        <p style="margin:28px 0">
          <a href="${resetUrl}" style="background:#22b8e6;color:#04121a;text-decoration:none;font-weight:700;padding:12px 24px;border-radius:10px">Set a new password</a>
        </p>
        <p style="color:#5b6779;font-size:14px">If you didn't ask for this, ignore this email and nothing changes.</p>
      </div>`
  });
}

module.exports = { sendPasswordResetEmail, isEmailConfigured };
