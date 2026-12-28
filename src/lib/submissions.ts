import { submitContact, type ContactSubmission } from "@/lib/supabase";

/** Message shown when a form submission reached none of its destinations. */
export const SUBMIT_ERROR_MESSAGE =
  "We couldn't send your request right now. Please try again, or email us directly.";

async function postToWebhook(payload: Record<string, unknown>) {
  const webhook = process.env.NEXT_PUBLIC_N8N_WEBHOOK_URL;
  if (!webhook) throw new Error("NEXT_PUBLIC_N8N_WEBHOOK_URL is not set.");
  const res = await fetch(webhook, {
    method: "POST",
    headers: { "Content-Type": "application/json" },
    body: JSON.stringify(payload),
  });
  if (!res.ok) throw new Error(`Webhook responded with ${res.status}.`);
}

/**
 * Save a form submission to Supabase and forward it to the n8n webhook.
 * Succeeds when at least one destination accepted it; throws when both
 * failed (or neither is configured), so the form can show an error instead
 * of a false success. Individual failures are logged for debugging.
 */
export async function deliverSubmission(
  submission: ContactSubmission,
  webhookPayload: Record<string, unknown>,
) {
  const results = await Promise.allSettled([
    submitContact(submission),
    postToWebhook({
      source: submission.source,
      submitted_at: new Date().toISOString(),
      ...webhookPayload,
    }),
  ]);

  const failures = results.filter(
    (r): r is PromiseRejectedResult => r.status === "rejected",
  );
  failures.forEach((f) => console.error(`[${submission.source}] submission failed:`, f.reason));

  if (failures.length === results.length) {
    throw new Error(SUBMIT_ERROR_MESSAGE);
  }
}
