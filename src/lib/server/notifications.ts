/**
 * Server-only notification helpers: team + client emails via Resend's REST
 * API, and the n8n webhook (which fans out to WhatsApp). Every helper throws
 * on failure and on missing config so the caller can decide what counts as
 * delivered. Never import this from a client component: it reads secrets.
 */
import type { ContactSubmission } from "@/lib/supabase";
import { contact } from "@/lib/site";

export type Notification = {
  submission: ContactSubmission;
  details: Record<string, string>;
  submittedAt: string;
};

const SOURCE_LABELS: Record<ContactSubmission["source"], string> = {
  "contact-form": "Contact form message",
  "book-call": "Free call request",
  bootcamp: "Bootcamp registration",
};

const FIELD_LABELS: Partial<Record<keyof ContactSubmission, string>> = {
  name: "Name",
  first_name: "First name",
  last_name: "Last name",
  email: "Email",
  country_code: "Country code", // shown with Phone
  phone: "Phone",
  program: "Program / plan",
  call_mode: "Preferred call mode",
  message: "Message",
};

export function fullName(s: ContactSubmission) {
  return s.name || [s.first_name, s.last_name].filter(Boolean).join(" ") || s.email;
}

function firstName(s: ContactSubmission) {
  return s.first_name || s.name?.split(" ")[0] || "there";
}

/** Label/value pairs for every filled-in field, in a stable order. */
export function notificationRows(n: Notification): [string, string][] {
  const rows: [string, string][] = [];
  for (const [key, label] of Object.entries(FIELD_LABELS)) {
    if (key === "country_code") continue; // folded into Phone below
    let value = n.submission[key as keyof ContactSubmission];
    if (key === "phone" && value && n.submission.country_code) {
      value = `${n.submission.country_code} ${value}`;
    }
    if (value) rows.push([label, String(value)]);
  }
  for (const [key, value] of Object.entries(n.details)) {
    if (value) rows.push([key, value]);
  }
  return rows;
}

function escapeHtml(value: string) {
  return value
    .replace(/&/g, "&amp;")
    .replace(/</g, "&lt;")
    .replace(/>/g, "&gt;")
    .replace(/"/g, "&quot;")
    .replace(/'/g, "&#39;");
}

/** Shared branded wrapper so both emails look like Delphi. */
function layout(title: string, body: string) {
  return `<!doctype html>
<html><body style="margin:0;background:#f2f7f6;font-family:Arial,Helvetica,sans-serif;color:#111">
  <table role="presentation" width="100%" cellpadding="0" cellspacing="0" style="padding:24px 12px">
    <tr><td align="center">
      <table role="presentation" width="100%" cellpadding="0" cellspacing="0" style="max-width:560px;background:#fff;border-radius:16px;overflow:hidden">
        <tr><td style="background:#013d21;padding:20px 28px">
          <span style="color:#9cf747;font-size:18px;font-weight:bold">Delphi Education Hub</span>
        </td></tr>
        <tr><td style="padding:28px">
          <h1 style="margin:0 0 16px;font-size:20px;color:#013d21">${escapeHtml(title)}</h1>
          ${body}
        </td></tr>
      </table>
    </td></tr>
  </table>
</body></html>`;
}

// ---------------------------------------------------------------------------
// Email (Resend)
// ---------------------------------------------------------------------------

type Email = {
  to: string[];
  subject: string;
  html: string;
  text: string;
  replyTo?: string;
};

async function sendEmail(email: Email) {
  const apiKey = process.env.RESEND_API_KEY;
  const from = process.env.NOTIFY_FROM_EMAIL;
  if (!apiKey || !from) {
    throw new Error("Email not configured: set RESEND_API_KEY and NOTIFY_FROM_EMAIL.");
  }
  const res = await fetch("https://api.resend.com/emails", {
    method: "POST",
    headers: {
      Authorization: `Bearer ${apiKey}`,
      "Content-Type": "application/json",
    },
    body: JSON.stringify({
      from,
      to: email.to,
      subject: email.subject,
      html: email.html,
      text: email.text,
      reply_to: email.replyTo,
    }),
    signal: AbortSignal.timeout(10_000),
  });
  if (!res.ok) {
    throw new Error(`Resend responded ${res.status}: ${await res.text()}`);
  }
}

function teamRecipients() {
  const list = (process.env.NOTIFY_TEAM_EMAILS ?? contact.email)
    .split(",")
    .map((e) => e.trim())
    .filter(Boolean);
  return list.length ? list : [contact.email];
}

/** Alert the team. Reply-To is the client, so hitting Reply answers them. */
export async function sendTeamEmail(n: Notification) {
  const label = SOURCE_LABELS[n.submission.source];
  const name = fullName(n.submission);
  const rows = notificationRows(n);
  const when = new Date(n.submittedAt).toLocaleString("en-GB", {
    timeZone: "Africa/Lagos",
    dateStyle: "medium",
    timeStyle: "short",
  });

  const table = rows
    .map(
      ([k, v]) => `<tr>
        <td style="padding:8px 12px 8px 0;color:#4b4b4b;font-size:13px;vertical-align:top;white-space:nowrap">${escapeHtml(k)}</td>
        <td style="padding:8px 0;font-size:14px;white-space:pre-wrap">${escapeHtml(v)}</td>
      </tr>`,
    )
    .join("");

  const html = layout(
    `${label} from ${name}`,
    `<p style="margin:0 0 16px;font-size:13px;color:#4b4b4b">Received ${escapeHtml(when)} (Lagos time). Reply to this email to answer ${escapeHtml(name)} directly.</p>
     <table role="presentation" cellpadding="0" cellspacing="0" style="border-top:1px solid #eee;width:100%">${table}</table>`,
  );
  const text = [
    `${label} from ${name}`,
    `Received ${when} (Lagos time)`,
    "",
    ...rows.map(([k, v]) => `${k}: ${v}`),
  ].join("\n");

  await sendEmail({
    to: teamRecipients(),
    subject: `New ${label.toLowerCase()}: ${name}`,
    html,
    text,
    replyTo: n.submission.email,
  });
}

const CONFIRMATION_COPY: Record<ContactSubmission["source"], { subject: string; body: string }> = {
  "contact-form": {
    subject: "We've received your message",
    body: "Thanks for reaching out to Delphi Education Hub. Our team has your message and will get back to you within one business day.",
  },
  "book-call": {
    subject: "Your free call request is in",
    body: "Thanks for booking a free call with Delphi Education Hub. A member of our team will contact you shortly to agree a time that works for you.",
  },
  bootcamp: {
    subject: "Your bootcamp registration is in",
    body: "Thanks for registering for the Delphi Employment Aptitude Test Bootcamp. Our team will contact you shortly with payment details and your cohort start date.",
  },
};

/** Confirm receipt to the client. Reply-To is the team inbox. */
export async function sendClientConfirmation(n: Notification) {
  const copy = CONFIRMATION_COPY[n.submission.source];
  const hi = `Hi ${firstName(n.submission)},`;
  const html = layout(
    copy.subject,
    `<p style="margin:0 0 12px;font-size:15px">${escapeHtml(hi)}</p>
     <p style="margin:0 0 12px;font-size:15px;line-height:1.5">${escapeHtml(copy.body)}</p>
     <p style="margin:0 0 20px;font-size:15px;line-height:1.5">Need us sooner? Reply to this email, or message us on WhatsApp.</p>
     <a href="${contact.whatsapp}" style="display:inline-block;background:#9cf747;color:#013d21;font-weight:bold;text-decoration:none;padding:12px 22px;border-radius:999px">Chat on WhatsApp</a>
     <p style="margin:24px 0 0;font-size:13px;color:#4b4b4b">Delphi Education Hub · ${escapeHtml(contact.email)} · ${escapeHtml(contact.phone)}</p>`,
  );
  const text = [
    hi,
    "",
    copy.body,
    "",
    `Need us sooner? Reply to this email or message us on WhatsApp: ${contact.whatsapp}`,
    "",
    `Delphi Education Hub · ${contact.email} · ${contact.phone}`,
  ].join("\n");

  await sendEmail({
    to: [n.submission.email],
    subject: copy.subject,
    html,
    text,
    replyTo: teamRecipients()[0],
  });
}

// ---------------------------------------------------------------------------
// n8n (fans out to WhatsApp)
// ---------------------------------------------------------------------------

/**
 * Forward the submission to n8n. The URL and secret stay on the server; n8n
 * should check the `x-webhook-secret` header before acting on the request.
 */
export async function sendToN8n(n: Notification) {
  const url = process.env.N8N_WEBHOOK_URL;
  if (!url) throw new Error("n8n not configured: set N8N_WEBHOOK_URL.");

  const name = fullName(n.submission);
  const label = SOURCE_LABELS[n.submission.source];
  // A ready-made message so the n8n workflow can send it straight to WhatsApp.
  const summary = [
    `🔔 ${label}`,
    `👤 ${name}`,
    ...notificationRows(n)
      .filter(([k]) => !["Name", "First name", "Last name"].includes(k))
      .map(([k, v]) => `• ${k}: ${v}`),
  ].join("\n");

  const res = await fetch(url, {
    method: "POST",
    headers: {
      "Content-Type": "application/json",
      ...(process.env.N8N_WEBHOOK_SECRET
        ? { "x-webhook-secret": process.env.N8N_WEBHOOK_SECRET }
        : {}),
    },
    body: JSON.stringify({
      event: "submission.created",
      source: n.submission.source,
      label,
      name,
      submitted_at: n.submittedAt,
      submission: n.submission,
      details: n.details,
      summary,
    }),
    signal: AbortSignal.timeout(10_000),
  });
  if (!res.ok) throw new Error(`n8n responded ${res.status}.`);
}
