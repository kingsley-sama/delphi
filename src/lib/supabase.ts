import { createClient, type SupabaseClient } from "@supabase/supabase-js";

const url = process.env.NEXT_PUBLIC_SUPABASE_URL;
const anonKey = process.env.NEXT_PUBLIC_SUPABASE_ANON_KEY;

/** True when both Supabase env vars are set. */
export const isSupabaseConfigured = Boolean(url && anonKey);

/** Thrown by `submitContact` when the Supabase env vars are missing. */
export class SupabaseNotConfiguredError extends Error {
  constructor() {
    super(
      "Supabase is not configured: set NEXT_PUBLIC_SUPABASE_URL and NEXT_PUBLIC_SUPABASE_ANON_KEY in .env.local.",
    );
    this.name = "SupabaseNotConfiguredError";
  }
}

let client: SupabaseClient | null = null;
let warned = false;

/**
 * Browser Supabase client (anon key), created on first use. Returns null when
 * the env vars are missing so the site still renders without Supabase; only
 * form submissions are affected.
 */
export function getSupabase(): SupabaseClient | null {
  if (!isSupabaseConfigured) {
    if (!warned) {
      warned = true;
      console.warn(new SupabaseNotConfiguredError().message);
    }
    return null;
  }
  client ??= createClient(url!, anonKey!);
  return client;
}

/** Shape of a row in `public.contact_submissions`. */
export type ContactSubmission = {
  source: "contact-form" | "book-call" | "bootcamp";
  email: string;
  name?: string | null;
  first_name?: string | null;
  last_name?: string | null;
  country_code?: string | null;
  phone?: string | null;
  program?: string | null;
  call_mode?: string | null;
  message?: string | null;
};

/**
 * Insert a contact submission. Throws `SupabaseNotConfiguredError` when
 * Supabase isn't set up, or the Supabase error on failure, so callers can
 * surface it.
 */
export async function submitContact(submission: ContactSubmission) {
  const supabase = getSupabase();
  if (!supabase) throw new SupabaseNotConfiguredError();
  const { error } = await supabase.from("contact_submissions").insert(submission);
  if (error) throw error;
}
