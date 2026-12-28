"use client";

import { useEffect, useState } from "react";
import { ArrowUpRight, CalendarDays, Clock, Video, X } from "lucide-react";
import { cn } from "@/lib/cn";

/**
 * The upcoming program advertised in the homepage popup. Update this object
 * when the next program is announced; the popup hides itself once `endsAt`
 * has passed, so a stale event is never promoted.
 */
const program = {
  id: "parents-webinar-2027-01",
  badge: "Free parents webinar",
  eyebrow: "Parents Workshop Webinar",
  title: "Securing the Future",
  subtitle:
    "Understanding your child's pathways to Sixth Form, University and careers beyond GCSEs.",
  audience: "For parents of Year 10 & 11 students",
  date: "Sun, 10th Jan 2027",
  time: "5:00 PM (UK time)",
  venue: "Online via Google Meet",
  speakers: "With Carmen Dare & Kaima Ikeotuonye",
  cta: "Register for free",
  href: "https://luma.com/p39ctzdt",
  // 5:00 PM UK (GMT) plus an hour for the session itself.
  endsAt: "2027-01-10T18:00:00Z",
};

const DISMISS_KEY = `delphi-promo-dismissed:${program.id}`;

/**
 * Bottom-left promo for the next program. Sits opposite the "Book a call"
 * popover (bottom-right) so the two can never collide, and stays dismissed
 * for the rest of the browsing session once closed.
 */
export function ProgramPromo() {
  const [mounted, setMounted] = useState(false);
  const [visible, setVisible] = useState(false);

  useEffect(() => {
    if (Date.now() > Date.parse(program.endsAt)) return;
    try {
      if (sessionStorage.getItem(DISMISS_KEY)) return;
    } catch {
      /* storage may be unavailable; showing the promo is the safe fallback */
    }
    // Held back briefly so it arrives after the page has settled rather than
    // competing with the hero on load.
    const show = setTimeout(() => {
      setMounted(true);
      setTimeout(() => setVisible(true), 30);
    }, 2500);
    return () => clearTimeout(show);
  }, []);

  const dismiss = () => {
    setVisible(false);
    try {
      sessionStorage.setItem(DISMISS_KEY, "1");
    } catch {
      /* non-blocking */
    }
    setTimeout(() => setMounted(false), 400);
  };

  if (!mounted) return null;

  return (
    <div
      role="complementary"
      aria-label={program.eyebrow}
      className={cn(
        "fixed bottom-6 left-6 z-[90] max-h-[calc(100vh_-_3rem)] w-[calc(100vw_-_3rem)] max-w-[380px] overflow-y-auto rounded-[24px] bg-brand p-6 shadow-[0_8px_30px_rgba(0,0,0,0.24)] transition-all duration-500 ease-[cubic-bezier(0.16,1,0.3,1)]",
        visible
          ? "translate-y-0 scale-100 opacity-100"
          : "pointer-events-none translate-y-8 scale-95 opacity-0",
      )}
    >
      <button
        type="button"
        onClick={dismiss}
        aria-label="Dismiss"
        className="absolute right-4 top-4 rounded-full p-1.5 text-white/60 transition-colors hover:bg-white/10 hover:text-white"
      >
        <X className="h-4 w-4" />
      </button>

      <span className="inline-flex items-center rounded-full bg-accent px-3 py-1 text-[11px] font-semibold uppercase tracking-wide text-brand">
        {program.badge}
      </span>

      <p className="mt-4 pr-6 text-[11px] font-semibold uppercase tracking-[0.14em] text-white/60">
        {program.eyebrow}
      </p>
      <p className="mt-1.5 text-xl font-bold leading-tight text-accent">
        {program.title}:
      </p>
      <p className="mt-1 text-[15px] font-semibold leading-snug text-white">
        {program.subtitle}
      </p>
      <p className="mt-2 text-sm text-white/70">{program.audience}</p>

      <ul className="mt-4 space-y-2 text-sm text-white">
        <li className="flex items-center gap-2.5">
          <CalendarDays className="h-4 w-4 shrink-0 text-accent" />
          <span className="font-semibold">{program.date}</span>
        </li>
        <li className="flex items-center gap-2.5">
          <Clock className="h-4 w-4 shrink-0 text-accent" />
          {program.time}
        </li>
        <li className="flex items-center gap-2.5">
          <Video className="h-4 w-4 shrink-0 text-accent" />
          {program.venue}
        </li>
      </ul>

      <p className="mt-4 text-[13px] text-white/60">{program.speakers}</p>

      <a
        href={program.href}
        target="_blank"
        rel="noopener noreferrer"
        onClick={dismiss}
        className="mt-5 inline-flex items-center gap-2 rounded-full bg-accent px-5 py-2.5 text-sm font-semibold text-brand"
      >
        {program.cta}
        <ArrowUpRight className="h-4 w-4" />
      </a>
    </div>
  );
}
