/**
 * Vercel Serverless Lead Handler for Marketify AI Meta Ads Landing Page
 * Endpoint: POST /api/submit-lead
 * Delivers verified enquiries to marketifyai1@gmail.com via SMTP (Nodemailer),
 * Resend API, or Web3Forms API using Vercel Environment Variables.
 */

const crypto = require('crypto');
const nodemailer = require('nodemailer');

const rateLimitStore = new Map();
const dedupeStore = new Map();

const ALLOWED_PLATFORMS = new Set([
  'Facebook Ads',
  'Instagram Ads',
  'Facebook & Instagram Ads',
  'Not Sure Yet',
]);

const ALLOWED_OBJECTIVES = new Set([
  'Lead Generation',
  'Website Traffic',
  'Brand Awareness',
  'Sales and Conversions',
  'Retargeting',
  'Other',
]);

const ALLOWED_BUDGETS = new Set([
  '',
  'Below ₹5,000',
  '₹5,000–₹10,000',
  '₹10,000–₹25,000',
  '₹25,000–₹50,000',
  'Above ₹50,000',
  'Not Decided',
]);

function normalizeText(value) {
  return String(value ?? '').replace(/\s+/g, ' ').trim();
}

function sanitizeHeaderValue(value) {
  return String(value ?? '').replace(/[\r\n\0]/g, '').trim();
}

function escapeHtml(value) {
  return String(value ?? '')
    .replace(/&/g, '&amp;')
    .replace(/</g, '&lt;')
    .replace(/>/g, '&gt;')
    .replace(/"/g, '&quot;')
    .replace(/'/g, '&#39;');
}

function isOriginAllowed(req) {
  const origin = String(req.headers.origin || '').trim().toLowerCase();
  if (!origin) return true;

  const host = String(req.headers.host || '').trim().toLowerCase();
  if (host && (origin === `https://${host}` || origin === `http://${host}`)) {
    return true;
  }

  if (/^https:\/\/[a-z0-9-]+\.vercel\.app$/i.test(origin)) {
    return true;
  }

  if (/^http:\/\/(localhost|127\.0\.0\.1)(:\d+)?$/i.test(origin)) {
    return true;
  }

  const configured = String(
    process.env.ALLOWED_ORIGINS || 'https://marketifyai.in,https://www.marketifyai.in'
  )
    .split(',')
    .map((s) => s.trim().toLowerCase())
    .filter(Boolean);

  return configured.includes(origin);
}

function checkRateLimit(ipHash, nowSec) {
  const windowSec = 900; // 15 minutes
  for (const [k, timestamps] of rateLimitStore.entries()) {
    const active = timestamps.filter((ts) => nowSec - ts < windowSec);
    if (active.length === 0) {
      rateLimitStore.delete(k);
    } else {
      rateLimitStore.set(k, active);
    }
  }

  const current = rateLimitStore.get(ipHash) || [];
  if (current.length >= 5) {
    return true;
  }
  current.push(nowSec);
  rateLimitStore.set(ipHash, current);
  return false;
}

function isDuplicateLead(dedupeKey, nowSec) {
  const ttlSec = 600; // 10 minutes
  for (const [k, ts] of dedupeStore.entries()) {
    if (nowSec - ts >= ttlSec) {
      dedupeStore.delete(k);
    }
  }
  return dedupeStore.has(dedupeKey);
}

function buildEmailBodies(lead, attribution, submittedAt) {
  const websiteDisplay = lead.website_url || 'Not provided';
  const budgetDisplay = lead.monthly_budget || 'Not specified';
  const messageDisplay = lead.message || 'No additional notes provided.';

  const textBody = [
    'NEW META ADS CONSULTATION ENQUIRY — MARKETIFY AI',
    '=====================================================',
    `Submitted At:       ${submittedAt}`,
    `Full Name:          ${lead.full_name}`,
    `Business Name:      ${lead.business_name}`,
    `Work Email:         ${lead.work_email}`,
    `Phone Number:       ${lead.phone_number}`,
    `Website URL:        ${websiteDisplay}`,
    `Business Location:  ${lead.business_location}`,
    `Platform:           ${lead.advertising_platform}`,
    `Campaign Objective: ${lead.campaign_objective}`,
    `Monthly Budget:     ${budgetDisplay}`,
    'Privacy Consent:    Accepted',
    '',
    'Message:',
    messageDisplay,
    '',
    'Campaign Attribution:',
    `Landing Page: ${attribution.page_url || 'Not captured'}`,
    `UTM Source:   ${attribution.utm_source || '-'}`,
    `UTM Medium:   ${attribution.utm_medium || '-'}`,
    `UTM Campaign: ${attribution.utm_campaign || '-'}`,
    `UTM Term:     ${attribution.utm_term || '-'}`,
    `GCLID:        ${attribution.gclid || '-'}`,
  ].join('\n');

  const rows = [
    ['Submitted At', submittedAt],
    ['Full Name', lead.full_name],
    ['Business Name', lead.business_name],
    ['Work Email', lead.work_email],
    ['Phone Number', lead.phone_number],
    ['Website URL', websiteDisplay],
    ['Business Location', lead.business_location],
    ['Advertising Platform', lead.advertising_platform],
    ['Campaign Objective', lead.campaign_objective],
    ['Monthly Ad Budget', budgetDisplay],
    ['Message', messageDisplay],
  ];

  const rowsHtml = rows
    .map(([label, val]) => {
      const valueHtml =
        label === 'Message'
          ? escapeHtml(val).replace(/\n/g, '<br>')
          : escapeHtml(val);
      return `<tr>
        <td style="padding:10px 14px;border-bottom:1px solid #262626;color:#AEAEAE;font-size:13px;width:36%;vertical-align:top;">${escapeHtml(label)}</td>
        <td style="padding:10px 14px;border-bottom:1px solid #262626;color:#FCFCFC;font-size:14px;font-weight:500;">${valueHtml}</td>
      </tr>`;
    })
    .join('');

  const attrParts = Object.entries(attribution)
    .filter(([, v]) => Boolean(v))
    .map(([k, v]) => `${escapeHtml(k)}: ${escapeHtml(v)}`);
  const attrHtml = attrParts.length > 0 ? attrParts.join(' &nbsp;|&nbsp; ') : 'Direct / Organic visit';

  const htmlBody = `<!DOCTYPE html>
<html>
<body style="margin:0;padding:24px;background:#121212;font-family:Arial,Helvetica,sans-serif;color:#DAFAE4;">
  <div style="max-width:640px;margin:0 auto;background:#181818;border:1px solid #313131;border-radius:16px;overflow:hidden;">
    <div style="padding:22px 24px;border-bottom:1px solid #313131;background:#141414;">
      <div style="font-size:20px;font-weight:700;color:#FCFCFC;">Marketify <span style="color:#11E44F;">AI</span></div>
      <div style="margin-top:6px;font-size:15px;color:#DAFAE4;">New Meta Ads Consultation Enquiry (Delhi NCR)</div>
    </div>
    <table role="presentation" width="100%" cellspacing="0" cellpadding="0" style="border-collapse:collapse;">
      ${rowsHtml}
    </table>
    <div style="padding:14px 24px;background:#141414;color:#AEAEAE;font-size:12px;">
      <strong style="color:#11E44F;">Attribution:</strong> ${attrHtml}
    </div>
  </div>
</body>
</html>`;

  return { textBody, htmlBody };
}

async function sendViaSmtp({ toEmail, toName, subject, textBody, htmlBody, lead }) {
  const smtpUser = sanitizeHeaderValue(process.env.SMTP_USER || '');
  const smtpPass = String(process.env.SMTP_PASS || '').trim();
  const isGmail = smtpUser.toLowerCase().endsWith('@gmail.com');
  const smtpHost = sanitizeHeaderValue(
    process.env.SMTP_HOST || (isGmail ? 'smtp.gmail.com' : 'smtp.hostinger.com')
  );
  const smtpPort = Number(process.env.SMTP_PORT || 465);
  const smtpSecure =
    String(process.env.SMTP_SECURE ?? (smtpPort === 465 ? 'true' : 'false')).toLowerCase() === 'true';
  const fromEmail = sanitizeHeaderValue(process.env.SMTP_FROM_EMAIL || smtpUser);
  const fromName = sanitizeHeaderValue(process.env.SMTP_FROM_NAME || 'Marketify AI Website');

  const transporter = nodemailer.createTransport({
    host: smtpHost,
    port: smtpPort,
    secure: smtpSecure,
    auth: {
      user: smtpUser,
      pass: smtpPass,
    },
  });

  await transporter.sendMail({
    from: `"${fromName}" <${fromEmail}>`,
    to: `"${toName}" <${toEmail}>`,
    replyTo: `"${sanitizeHeaderValue(lead.full_name)}" <${sanitizeHeaderValue(lead.work_email)}>`,
    subject: sanitizeHeaderValue(subject),
    text: textBody,
    html: htmlBody,
  });
}

async function sendViaResend({ toEmail, subject, textBody, htmlBody, lead }) {
  const apiKey = String(process.env.RESEND_API_KEY || '').trim();
  const fromEmail = String(
    process.env.RESEND_FROM_EMAIL || 'Marketify AI <onboarding@resend.dev>'
  ).trim();

  const resp = await fetch('https://api.resend.com/emails', {
    method: 'POST',
    headers: {
      Authorization: `Bearer ${apiKey}`,
      'Content-Type': 'application/json',
    },
    body: JSON.stringify({
      from: fromEmail,
      to: [toEmail],
      reply_to: lead.work_email,
      subject,
      text: textBody,
      html: htmlBody,
    }),
  });

  if (!resp.ok) {
    const errText = await resp.text();
    throw new Error(`Resend API error (${resp.status}): ${errText}`);
  }
}

async function sendViaWeb3Forms({ subject, lead, attribution }) {
  const accessKey = String(process.env.WEB3FORMS_ACCESS_KEY || '').trim();
  const resp = await fetch('https://api.web3forms.com/submit', {
    method: 'POST',
    headers: {
      'Content-Type': 'application/json',
      Accept: 'application/json',
    },
    body: JSON.stringify({
      access_key: accessKey,
      subject,
      from_name: 'Marketify AI Website',
      replyto: lead.work_email,
      name: lead.full_name,
      email: lead.work_email,
      business_name: lead.business_name,
      phone_number: lead.phone_number,
      website_url: lead.website_url || 'Not provided',
      business_location: lead.business_location,
      advertising_platform: lead.advertising_platform,
      campaign_objective: lead.campaign_objective,
      monthly_budget: lead.monthly_budget || 'Not specified',
      message: lead.message || 'No additional notes provided.',
      page_url: attribution.page_url || '',
      utm_source: attribution.utm_source || '',
      utm_campaign: attribution.utm_campaign || '',
      gclid: attribution.gclid || '',
    }),
  });

  const data = await resp.json().catch(() => null);
  if (!resp.ok || !data || data.success !== true) {
    throw new Error(`Web3Forms error (${resp.status}): ${data?.message || 'Unknown error'}`);
  }
}

module.exports = async function handler(req, res) {
  res.setHeader('Content-Type', 'application/json; charset=UTF-8');
  res.setHeader('X-Robots-Tag', 'noindex, nofollow');
  res.setHeader('Cache-Control', 'no-store, no-cache, must-revalidate, max-age=0');

  if (req.method === 'OPTIONS') {
    return res.status(204).end();
  }

  if (req.method !== 'POST') {
    return res.status(405).json({
      ok: false,
      code: 'METHOD_NOT_ALLOWED',
      message: 'Only POST requests are accepted.',
    });
  }

  if (!isOriginAllowed(req)) {
    return res.status(403).json({
      ok: false,
      code: 'ORIGIN_FORBIDDEN',
      message: 'Request origin is not permitted.',
    });
  }

  let input = req.body;
  if (typeof input === 'string') {
    try {
      input = JSON.parse(input);
    } catch {
      input = null;
    }
  }

  if (!input || typeof input !== 'object') {
    return res.status(400).json({
      ok: false,
      code: 'INVALID_PAYLOAD',
      message: 'Invalid request payload.',
    });
  }

  // Honeypot spam check
  if (normalizeText(input.company_website_hp) !== '') {
    return res.status(400).json({
      ok: false,
      code: 'SPAM_REJECTED',
      message: 'Your enquiry could not be processed. Please refresh the page and try again.',
    });
  }

  // Minimum dwell-time check (2 seconds)
  const nowSec = Math.floor(Date.now() / 1000);
  const loadedAt = Number(input._form_loaded_at || 0);
  if (loadedAt > 0 && nowSec - loadedAt < 2) {
    return res.status(400).json({
      ok: false,
      code: 'SUBMISSION_TOO_FAST',
      message: 'Please review your details for a moment before submitting.',
    });
  }

  // Rate limit by client IP
  const forwarded = String(req.headers['x-forwarded-for'] || '').split(',')[0].trim();
  const clientIp = forwarded || req.socket?.remoteAddress || 'unknown';
  const ipHash = crypto.createHash('sha256').update(clientIp).digest('hex');

  if (checkRateLimit(ipHash, nowSec)) {
    return res.status(429).json({
      ok: false,
      code: 'RATE_LIMITED',
      message: 'Too many enquiries submitted in a short period. Please wait a few minutes or call +91 9899592588.',
    });
  }

  const fullName = normalizeText(input.full_name);
  const businessName = normalizeText(input.business_name);
  const workEmail = normalizeText(input.work_email).toLowerCase();
  const phoneRaw = normalizeText(input.phone_number);
  const websiteRaw = normalizeText(input.website_url);
  const businessLocation = normalizeText(input.business_location);
  const platform = normalizeText(input.advertising_platform);
  const objective = normalizeText(input.campaign_objective);
  const budget = normalizeText(input.monthly_budget);
  const message = String(input.message ?? '').trim();
  const privacyConsent = String(input.privacy_consent ?? '').toLowerCase();

  const errors = {};

  if (fullName.length < 2 || fullName.length > 100) {
    errors.full_name = 'Please enter your full name (2–100 characters).';
  }
  if (businessName.length < 2 || businessName.length > 120) {
    errors.business_name = 'Please enter your business name.';
  }
  const emailRegex = /^[^\s@]+@[^\s@]+\.[^\s@]{2,}$/;
  if (!emailRegex.test(workEmail) || workEmail.length > 160 || /[\r\n]/.test(workEmail)) {
    errors.work_email = 'Please enter a valid work email address.';
  }
  const phoneDigits = phoneRaw.replace(/\D+/g, '');
  if (phoneDigits.length < 10 || phoneDigits.length > 15) {
    errors.phone_number = 'Please enter a valid 10-to-15 digit phone number.';
  }

  let websiteNormalized = '';
  if (websiteRaw !== '') {
    const candidate = /^https?:\/\//i.test(websiteRaw) ? websiteRaw : `https://${websiteRaw}`;
    try {
      const parsed = new URL(candidate);
      if (!['http:', 'https:'].includes(parsed.protocol) || !parsed.hostname.includes('.')) {
        errors.website_url = 'Please enter a valid website URL (for example, https://example.com).';
      } else {
        websiteNormalized = parsed.toString();
      }
    } catch {
      errors.website_url = 'Please enter a valid website URL (for example, https://example.com).';
    }
  }

  if (businessLocation.length < 2 || businessLocation.length > 120) {
    errors.business_location = 'Please enter your business location.';
  }
  if (!ALLOWED_PLATFORMS.has(platform)) {
    errors.advertising_platform = 'Please select an advertising platform.';
  }
  if (!ALLOWED_OBJECTIVES.has(objective)) {
    errors.campaign_objective = 'Please select a campaign objective.';
  }
  if (!ALLOWED_BUDGETS.has(budget)) {
    errors.monthly_budget = 'Please choose a valid monthly budget option.';
  }
  if (message.length > 2000) {
    errors.message = 'Message must be 2000 characters or fewer.';
  }
  if (!['1', 'true', 'on', 'yes'].includes(privacyConsent)) {
    errors.privacy_consent = 'Please accept the Privacy Policy and Terms & Conditions to submit your enquiry.';
  }

  if (Object.keys(errors).length > 0) {
    return res.status(422).json({
      ok: false,
      code: 'VALIDATION_ERROR',
      message: 'Please review the highlighted fields and try again.',
      errors,
    });
  }

  const dedupeKey = crypto
    .createHash('sha256')
    .update(`${workEmail}|${phoneDigits}|${platform}|${objective}`)
    .digest('hex');

  if (isDuplicateLead(dedupeKey, nowSec)) {
    return res.status(409).json({
      ok: false,
      code: 'DUPLICATE_SUBMISSION',
      message: 'We have already received your enquiry just now. Our team will reach out to you shortly.',
    });
  }

  const hasSmtp = Boolean(process.env.SMTP_USER && process.env.SMTP_PASS);
  const hasResend = Boolean(process.env.RESEND_API_KEY);
  const hasWeb3Forms = Boolean(process.env.WEB3FORMS_ACCESS_KEY);

  if (!hasSmtp && !hasResend && !hasWeb3Forms) {
    return res.status(503).json({
      ok: false,
      code: 'MAIL_NOT_CONFIGURED',
      message:
        'Email delivery environment variables are not configured on Vercel yet. Please add SMTP_USER/SMTP_PASS (or RESEND_API_KEY / WEB3FORMS_ACCESS_KEY) in Vercel Project Settings, or call +91 9899592588.',
    });
  }

  const lead = {
    full_name: fullName,
    business_name: businessName,
    work_email: workEmail,
    phone_number: phoneRaw,
    website_url: websiteNormalized,
    business_location: businessLocation,
    advertising_platform: platform,
    campaign_objective: objective,
    monthly_budget: budget,
    message,
  };

  const attribution = {
    page_url: normalizeText(input.page_url).slice(0, 500),
    utm_source: normalizeText(input.utm_source).slice(0, 120),
    utm_medium: normalizeText(input.utm_medium).slice(0, 120),
    utm_campaign: normalizeText(input.utm_campaign).slice(0, 150),
    utm_term: normalizeText(input.utm_term).slice(0, 150),
    utm_content: normalizeText(input.utm_content).slice(0, 150),
    gclid: normalizeText(input.gclid).slice(0, 150),
  };

  const submittedAt = new Intl.DateTimeFormat('en-IN', {
    dateStyle: 'medium',
    timeStyle: 'short',
    timeZone: 'Asia/Kolkata',
  }).format(new Date()) + ' IST';

  const toEmail = sanitizeHeaderValue(process.env.LEAD_TO_EMAIL || 'marketifyai1@gmail.com');
  const toName = sanitizeHeaderValue(process.env.LEAD_TO_NAME || 'Marketify AI');
  const subject = `New Meta Ads Enquiry: ${businessName} (${businessLocation}) — ${objective}`;
  const { textBody, htmlBody } = buildEmailBodies(lead, attribution, submittedAt);

  try {
    if (hasSmtp) {
      await sendViaSmtp({ toEmail, toName, subject, textBody, htmlBody, lead });
    } else if (hasResend) {
      await sendViaResend({ toEmail, subject, textBody, htmlBody, lead });
    } else {
      await sendViaWeb3Forms({ subject, lead, attribution });
    }

    dedupeStore.set(dedupeKey, nowSec);

    return res.status(200).json({
      ok: true,
      message:
        'Thank you for contacting Marketify AI. Your enquiry has been submitted successfully. Our team will get in touch with you.',
    });
  } catch (err) {
    console.error('[Marketify AI Lead Form Error]', err);
    return res.status(502).json({
      ok: false,
      code: 'MAIL_DELIVERY_FAILED',
      message:
        'We could not deliver your enquiry at this moment due to a mail server error. Please call +91 9899592588 or message us on WhatsApp.',
    });
  }
};
