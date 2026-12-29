import type { ContactSubmission } from "@/lib/supabase";

/** Message shown when a form submission could not be delivered. */
export const SUBMIT_ERROR_MESSAGE =
  "We couldn't send your request right now. Please try again, or email us directly.";

/** Name of the hidden anti-spam field every form renders. Humans leave it empty. */
export const HONEYPOT_FIELD = "website";

/** What a form posts to `/api/submissions`. */
export type SubmissionPayload = {
  /** The row stored in `contact_submissions`. */
  submission: ContactSubmission;
  /**
   * Extra answers that have no column of their own (bootcamp category,
   * referral code, ...). Included in notifications so the team sees them.
   */
  details?: Record<string, string>;
  /** Honeypot value; anything non-empty marks the request as a bot. */
  [HONEYPOT_FIELD]?: string;
};

/**
 * Send a form submission to the server, which stores it and notifies the
 * team (email + n8n) and the client (confirmation email). Throws when the
 * server couldn't deliver it anywhere, so the form can show an error.
 */
export async function sendSubmission(payload: SubmissionPayload) {
  const res = await fetch("/api/submissions", {
    method: "POST",
    headers: { "Content-Type": "application/json" },
    body: JSON.stringify(payload),
  });
  if (!res.ok) {
    const body = await res.json().catch(() => null);
    throw new Error(body?.error ?? SUBMIT_ERROR_MESSAGE);
  }
}
