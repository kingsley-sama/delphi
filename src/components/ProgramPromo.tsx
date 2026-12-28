"use client";

import { useEffect, useState } from "react";
import Image from "next/image";
import { ArrowUpRight, CalendarDays, Clock, Video, X } from "lucide-react";
import { cn } from "@/lib/cn";

/**
 * The upcoming program advertised in the homepage popup, styled after its
 * social banner. Update this object when the next program is announced; the
 * popup hides itself once `endsAt` has passed, so a stale event is never
 * promoted.
 */
const program = {
  id: "parents-webinar-2027-01",
  eyebrow: "Parents Workshop Webinar",
  title: "Securing the Future:",
  subtitle:
    "Understanding your child's pathways to Sixth Form, University and careers beyond GCSEs",
  audience: "For parents of Year 10 & 11 students",
  date: "Sun, 10th Jan 2027",
  time: "5:00 PM (UK time)",
  venue: "Online via Google Meet",
  speakers: [
    {
      firstName: "Carmen",
      lastName: "Dare",
      role: "Independent Educational Consultant | Former Principal",
      photo: "/webinar/carmen-dare.webp",
    },
    {
      firstName: "Kaima",
      lastName: "Ikeotuonye",
      role: "Cambridge Law",
      photo: "/webinar/kaima-ikeotuonye.webp",
    },
  ],
  cta: "Register for free on Luma",
  href: "https://luma.com/p39ctzdt",
  // 5:00 PM UK (GMT) plus an hour for the session itself.
  endsAt: "2027-01-10T18:00:00Z",
};

const DISMISS_KEY = `delphi-promo-dismissed:${program.id}`;

/**
 * Bottom-left promo banner for the next program. Sits opposite the "Book a
 * call" popover (bottom-right) so the two can never collide, and stays
 * dismissed for the rest of the browsing session once closed.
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
        "fixed bottom-4 left-4 z-[90] max-h-[calc(100dvh_-_2rem)] w-[calc(100vw_-_2rem)] max-w-[400px] overflow-y-auto overflow-x-hidden overscroll-contain rounded-[24px] bg-[#001810] shadow-[0_12px_40px_rgba(0,0,0,0.35)] ring-1 ring-white/10 transition-all duration-500 ease-[cubic-bezier(0.16,1,0.3,1)] sm:bottom-6 sm:left-6",
        visible
          ? "translate-y-0 scale-100 opacity-100"
          : "pointer-events-none translate-y-8 scale-95 opacity-0",
      )}
    >
      {/* Concentric rings echo the banner's background motif. */}
      <div aria-hidden className="pointer-events-none absolute -right-24 -top-24 h-64 w-64">
        {[0, 1, 2, 3].map((i) => (
          <span
            key={i}
            className="absolute rounded-full border border-accent/15"
            style={{ inset: `${i * 20}px` }}
          />
        ))}
      </div>

      <button
        type="button"
        onClick={dismiss}
        aria-label="Dismiss"
        className="absolute right-3 top-3 z-10 rounded-full bg-white/10 p-1.5 text-white/80 backdrop-blur transition-colors hover:bg-white/20 hover:text-white"
      >
        <X className="h-4 w-4" />
      </button>

      <div className="relative p-5 sm:p-6">
        <div className="flex items-center gap-2 pr-8">
          <p className="bg-gradient-to-b from-white to-accent bg-clip-text text-[13px] font-semibold uppercase leading-tight tracking-[0.12em] text-transparent">
            {program.eyebrow}
          </p>
          <span className="shrink-0 rounded-full bg-accent px-2 py-0.5 text-[10px] font-bold uppercase tracking-wide text-brand">
            Free
          </span>
        </div>

        <span className="mt-4 inline-block rounded-full bg-[#006545] px-3 py-1 text-[10px] font-medium uppercase tracking-[0.14em] text-white">
          Topic
        </span>
        <p className="mt-2 text-[22px] font-bold leading-[1.1] text-accent">
          {program.title}
        </p>
        <p className="mt-1 text-[17px] font-semibold leading-snug text-white">
          {program.subtitle}
        </p>
        <p className="mt-2 text-[13px] text-white/65">{program.audience}</p>

        <div className="mt-4 grid grid-cols-2 gap-3">
          {program.speakers.map((s) => (
            <figure key={s.lastName} className="overflow-hidden rounded-xl bg-[#002800]">
              <div className="relative aspect-[4/4.4] bg-white">
                <Image
                  src={s.photo}
                  alt={`${s.firstName} ${s.lastName}`}
                  fill
                  sizes="180px"
                  className="object-cover object-top"
                />
              </div>
              <figcaption className="px-3 pb-3 pt-2.5">
                <p className="text-[15px] font-black leading-[1.05] text-accent">
                  {s.firstName}
                  <br />
                  <span className="uppercase">{s.lastName}</span>
                </p>
                <p className="mt-1.5 text-[11px] font-semibold leading-snug text-white/85">
                  {s.role}
                </p>
              </figcaption>
            </figure>
          ))}
        </div>

        <div className="mt-4 flex flex-wrap items-stretch gap-2 text-[13px]">
          <span className="inline-flex items-center gap-1.5 rounded-lg bg-accent px-3 py-2 font-bold text-brand">
            <CalendarDays className="h-4 w-4" />
            {program.date}
          </span>
          <span className="inline-flex items-center gap-1.5 rounded-lg bg-accent px-3 py-2 font-bold text-brand">
            <Clock className="h-4 w-4" />
            {program.time}
          </span>
        </div>
        <p className="mt-2.5 flex items-center gap-2 text-[13px] text-white/80">
          <Video className="h-4 w-4 text-accent" />
          {program.venue}
        </p>

        <a
          href={program.href}
          target="_blank"
          rel="noopener noreferrer"
          onClick={dismiss}
          className="mt-5 flex h-12 w-full items-center justify-center gap-2 rounded-full bg-accent text-[15px] font-bold text-brand transition-transform hover:scale-[1.02] active:scale-[0.99]"
        >
          {program.cta}
          <ArrowUpRight className="h-4 w-4" />
        </a>
      </div>
    </div>
  );
}
