import { after, type NextRequest } from "next/server";
import { submitContact, type ContactSubmission } from "@/lib/supabase";
import { HONEYPOT_FIELD, SUBMIT_ERROR_MESSAGE } from "@/lib/submissions";
import {
  sendClientConfirmation,
  sendTeamEmail,
  sendToN8n,
  type Notification,
} from "@/lib/server/notifications";

const SOURCES: ContactSubmission["source"][] = ["contact-form", "book-call", "bootcamp"];
const OPTIONAL_FIELDS = [
  "name",
  "first_name",
  "last_name",
  "country_code",
  "phone",
  "program",
  "call_mode",
  "message",
] as const;
const EMAIL_RE = /^[^\s@]+@[^\s@]+\.[^\s@]+$/;

// Best-effort per-IP limit. It lives in memory, so on serverless it only
// holds within one warm instance — enough to blunt a burst from one client.
const WINDOW_MS = 60_000;
const MAX_PER_WINDOW = 5;
const hits = new Map<string, number[]>();

function rateLimited(ip: string) {
  const now = Date.now();
  const recent = (hits.get(ip) ?? []).filter((t) => now - t < WINDOW_MS);
  recent.push(now);
  hits.set(ip, recent);
  if (hits.size > 5_000) hits.clear();
  return recent.length > MAX_PER_WINDOW;
}

function clean(value: unknown, max: number) {
  if (typeof value !== "string") return null;
  const trimmed = value.trim().slice(0, max);
  return trimmed || null;
}

/** Validate and normalise the request body; returns an error string if invalid. */
function parse(body: unknown): Notification | string {
  if (!body || typeof body !== "object") return "Invalid request.";
  const { submission, details } = body as Record<string, unknown>;
  if (!submission || typeof submission !== "object") return "Invalid request.";
  const s = submission as Record<string, unknown>;

  const source = s.source as ContactSubmission["source"];
  if (!SOURCES.includes(source)) return "Invalid request.";

  const email = clean(s.email, 254);
  if (!email || !EMAIL_RE.test(email)) return "Please enter a valid email address.";

  const normalised: ContactSubmission = { source, email };
  for (const field of OPTIONAL_FIELDS) {
    normalised[field] = clean(s[field], field === "message" ? 4000 : 200);
  }

  const extra: Record<string, string> = {};
  if (details && typeof details === "object") {
    for (const [k, v] of Object.entries(details).slice(0, 10)) {
      const value = clean(v, 500);
      if (value) extra[k.slice(0, 50)] = value;
    }
  }

  return { submission: normalised, details: extra, submittedAt: new Date().toISOString() };
}

/**
 * Receives every website form. Stores the submission in Supabase and alerts
 * the team by email and through n8n (WhatsApp) in parallel. Succeeds when at
 * least one of those worked, then emails the client a confirmation after the
 * response is sent.
 */
export async function POST(request: NextRequest) {
  const body = await request.json().catch(() => null);

  // Bots fill every field; pretend it worked so they don't retry.
  if (body && typeof body === "object" && (body as Record<string, unknown>)[HONEYPOT_FIELD]) {
    return Response.json({ ok: true });
  }

  const ip = request.headers.get("x-forwarded-for")?.split(",")[0]?.trim() || "unknown";
  if (rateLimited(ip)) {
    return Response.json(
      { error: "Too many requests. Please wait a minute and try again." },
      { status: 429 },
    );
  }

  const parsed = parse(body);
  if (typeof parsed === "string") {
    return Response.json({ error: parsed }, { status: 400 });
  }

  const channels = ["supabase", "team-email", "n8n"] as const;
  const results = await Promise.allSettled([
    submitContact(parsed.submission),
    sendTeamEmail(parsed),
    sendToN8n(parsed),
  ]);

  results.forEach((r, i) => {
    if (r.status === "rejected") {
      console.error(`[submissions] ${channels[i]} failed (${parsed.submission.source}):`, r.reason);
    }
  });

  if (results.every((r) => r.status === "rejected")) {
    return Response.json({ error: SUBMIT_ERROR_MESSAGE }, { status: 502 });
  }

  after(async () => {
    try {
      await sendClientConfirmation(parsed);
    } catch (err) {
      console.error("[submissions] client confirmation failed:", err);
    }
  });

  return Response.json({ ok: true });
}
