import nodemailer from 'nodemailer';

const BRAND_NAME = 'SeekhSetu';
const PUBLIC_SENDER_EMAIL = process.env.EMAIL_USER || 'seekhsetuteam@gmail.com';

let cachedTransporter = null;
let cachedPass = null;
let cachedAuthUser = null;

function escapeHtml(str) {
  return String(str || '')
    .replace(/&/g, '&amp;')
    .replace(/</g, '&lt;')
    .replace(/>/g, '&gt;')
    .replace(/"/g, '&quot;')
    .replace(/'/g, '&#39;');
}

export function getTransporter() {
  const authUser = process.env.EMAIL_AUTH_USER || process.env.EMAIL_USER || 'seekhsetuteam@gmail.com';
  const rawPass = process.env.EMAIL_PASS || '';
  const cleanPass = rawPass.replace(/\s+/g, '');

  if (!cleanPass) {
    return null;
  }

  if (!cachedTransporter || cachedPass !== cleanPass || cachedAuthUser !== authUser) {
    cachedPass = cleanPass;
    cachedAuthUser = authUser;
    cachedTransporter = nodemailer.createTransport({
      service: 'gmail',
      auth: {
        user: authUser,
        pass: cleanPass
      },
      connectionTimeout: 8000,
      greetingTimeout: 5000,
      socketTimeout: 10000
    });
  }

  return cachedTransporter;
}

/**
 * Send contact or feedback submission notification to support team (HTML-escaped).
 */
export async function sendContactNotificationEmail({ name, email, subject, message, category, pageUrl }) {
  const supportEmail = process.env.SUPPORT_EMAIL || process.env.EMAIL_USER || 'seekhsetuteam@gmail.com';
  const safeName = escapeHtml(name);
  const safeEmail = escapeHtml(email);
  const safeSubject = escapeHtml(subject);
  const safeMessage = escapeHtml(message);
  const safeCategory = escapeHtml(category);
  const safePageUrl = pageUrl ? escapeHtml(pageUrl) : '';

  const emailSubject = `[SeekhSetu ${String(category).toUpperCase()}] ${String(subject).replace(/[\r\n]/g, ' ')}`;

  const htmlContent = `
    <div style="font-family: -apple-system, BlinkMacSystemFont, 'Segoe UI', Roboto, sans-serif; max-width: 600px; margin: 0 auto; padding: 24px; background: #FFFFFF; border: 1px solid #E5E7EB; border-radius: 12px;">
      <div style="border-bottom: 2px solid #FA4616; padding-bottom: 12px; margin-bottom: 20px;">
        <h2 style="color: #111827; margin: 0; font-size: 20px;">SeekhSetu New ${safeCategory.replace('_', ' ').toUpperCase()}</h2>
        <p style="color: #FA4616; margin: 4px 0 0 0; font-size: 13px; font-weight: 600;">Learn Today Lead Tomorrow</p>
      </div>

      <div style="margin-bottom: 16px;">
        <p style="margin: 4px 0; font-size: 14px; color: #374151;"><strong>From:</strong> ${safeName} &lt;${safeEmail}&gt;</p>
        <p style="margin: 4px 0; font-size: 14px; color: #374151;"><strong>Category:</strong> ${safeCategory}</p>
        ${safePageUrl ? `<p style="margin: 4px 0; font-size: 14px; color: #374151;"><strong>Page URL:</strong> ${safePageUrl}</p>` : ''}
        <p style="margin: 4px 0; font-size: 14px; color: #374151;"><strong>Subject:</strong> ${safeSubject}</p>
      </div>

      <div style="background: #F9FAFB; padding: 16px; border-radius: 8px; border: 1px solid #E5E7EB; margin-bottom: 20px;">
        <h4 style="margin: 0 0 8px 0; color: #111827; font-size: 13px; text-transform: uppercase;">Message:</h4>
        <p style="margin: 0; color: #1F2937; font-size: 14px; white-space: pre-wrap; line-height: 1.6;">${safeMessage}</p>
      </div>

      <div style="font-size: 12px; color: #6B7280; border-top: 1px solid #E5E7EB; padding-top: 12px;">
        Sent via SeekhSetu Contact & Feedback API • ${new Date().toUTCString()}
      </div>
    </div>
  `;

  const transporter = getTransporter();
  if (transporter) {
    try {
      const sendPromise = transporter.sendMail({
        from: `"${BRAND_NAME} Contact Desk" <${PUBLIC_SENDER_EMAIL}>`,
        replyTo: email,
        to: supportEmail,
        subject: emailSubject,
        html: htmlContent
      });

      const timeoutPromise = new Promise((_, reject) =>
        setTimeout(() => reject(new Error('Email notification timed out')), 6000)
      );

      await Promise.race([sendPromise, timeoutPromise]);
      return { success: true, mode: 'smtp' };
    } catch {
      return { success: false };
    }
  }

  return { success: true, mode: 'db_only' };
}
