# Form notifications

Every website form (contact page, **Book a Free Call**, bootcamp registration)
posts to one server route, `POST /api/submissions`
([route.ts](../src/app/api/submissions/route.ts)). For each submission it:

| Step | Channel | Who it reaches | Blocking? |
| --- | --- | --- | --- |
| 1 | Supabase `contact_submissions` | Permanent record | Yes, in parallel |
| 2 | Email via Resend | Team inbox(es); **Reply** answers the client | Yes, in parallel |
| 3 | n8n webhook → WhatsApp | Team WhatsApp | Yes, in parallel |
| 4 | Email via Resend | The client: "we've got your request" | No, sent after responding |

The form shows success when **at least one of steps 1–3 worked**. If all three
fail, the visitor sees an error and can retry, so a lead is never silently
lost. Each failure is logged as `[submissions] <channel> failed` in the server
logs (Vercel → Logs).

Spam protection: a hidden honeypot field (bots fill it and are silently
dropped), input validation and length limits, and a best-effort limit of 5
submissions per IP per minute.

---

## 1. Email (Resend)

1. Create an account at <https://resend.com> and **verify the domain**
   `delphieduhub.com` (add the DNS records it gives you).
2. Create an API key.
3. Set these env vars (`.env.local` locally, and in Vercel):

   ```
   RESEND_API_KEY=re_...
   NOTIFY_FROM_EMAIL="Delphi Education Hub <notifications@delphieduhub.com>"
   NOTIFY_TEAM_EMAILS=info@delphieduhub.com,someone@delphieduhub.com
   ```

The team email's Reply-To is the client, and the client email's Reply-To is
the first team address, so both sides can simply reply.

## 2. WhatsApp alerts (n8n)

1. In n8n, **Import from file** → [`n8n-whatsapp-alerts.workflow.json`](n8n-whatsapp-alerts.workflow.json).
2. On the **Website submission** node, create a *Header Auth* credential:
   - Name: `x-webhook-secret`
   - Value: a long random string (use the same value for `N8N_WEBHOOK_SECRET`).
3. On the **WhatsApp the team** node, select your WhatsApp Business Cloud
   credential, then fill in your *Phone number ID* and the team number in
   international format (e.g. `2349167542539`).
4. Activate the workflow and copy its **Production URL**.
5. Set the env vars:

   ```
   N8N_WEBHOOK_URL=https://<your-n8n>/webhook/delphi-submissions
   N8N_WEBHOOK_SECRET=<same value as the Header Auth credential>
   ```

The webhook body includes a ready-to-send `summary` (one line per field) plus
the raw `submission` and `details`, so you can add more branches in n8n
(Slack, Google Sheets, CRM) without touching the website.

> **WhatsApp rule to know:** the WhatsApp Cloud API only delivers free-form
> text to a number that has messaged your business number in the last 24
> hours. For alerts that always arrive, create an approved **message
> template** (e.g. `new_website_lead` with one body variable) in Meta Business
> Manager and switch the node to send that template with `{{ $json.body.summary }}`.

## 3. Deploy checklist

- [ ] All env vars from [`.env.example`](../.env.example) set in Vercel
      (Production *and* Preview), then redeploy.
- [ ] Remove the old `NEXT_PUBLIC_N8N_WEBHOOK_URL` from Vercel: it exposed
      the webhook URL to every visitor and is no longer used.
- [ ] Submit each form once on the live site and confirm: row in Supabase,
      team email, WhatsApp message, client confirmation.
