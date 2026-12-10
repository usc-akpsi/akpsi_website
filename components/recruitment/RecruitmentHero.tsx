"use client";

import { useMemo, useSyncExternalStore } from "react";
import dynamic from "next/dynamic";
import Button from "@/components/ui/Button";

// Dynamically import FaultyTerminal to reduce initial bundle size
const FaultyTerminal = dynamic(() => import("../ui/FaultyTerminal"), {
  ssr: false,
  loading: () => (
    <div className="absolute inset-0 w-full h-full bg-[#0a1628]" />
  ),
});

interface TimeLeft {
  days: number;
  hours: number;
  minutes: number;
  seconds: number;
}

function calculateTimeLeft(deadline: Date, now: number): TimeLeft {
  const difference = deadline.getTime() - now;

  if (difference <= 0) {
    return { days: 0, hours: 0, minutes: 0, seconds: 0 };
  }

  return {
    days: Math.floor(difference / (1000 * 60 * 60 * 24)),
    hours: Math.floor((difference / (1000 * 60 * 60)) % 24),
    minutes: Math.floor((difference / (1000 * 60)) % 60),
    seconds: Math.floor((difference / 1000) % 60),
  };
}

function subscribeEverySecond(onTick: () => void) {
  const timer = setInterval(onTick, 1000);
  return () => clearInterval(timer);
}

/** Whole seconds, so the value stays the same between ticks. */
function currentSecond() {
  return Math.floor(Date.now() / 1000);
}

// Fixed time zone so the server and browser render the same label.
function formatDeadline(deadline: Date): string {
  const date = deadline.toLocaleDateString("en-US", {
    timeZone: "America/Los_Angeles",
    month: "long",
    day: "numeric",
    year: "numeric",
  });
  const time = deadline.toLocaleTimeString("en-US", {
    timeZone: "America/Los_Angeles",
    hour: "numeric",
    minute: "2-digit",
    timeZoneName: "short",
  });
  return `${date} at ${time}`;
}

function CountdownTimer({
  deadline,
}: Readonly<{ deadline: Date }>) {
  // Null while prerendering, so the server and first client render match.
  const now = useSyncExternalStore(subscribeEverySecond, currentSecond, () => null);
  const timeLeft = now === null ? null : calculateTimeLeft(deadline, now * 1000);

  const formatNumber = (num: number | undefined) =>
    num === undefined ? "--" : num.toString().padStart(2, "0");

  return (
    <div
      className={`
        flex items-center justify-center gap-2 sm:gap-4 md:gap-6
        hero-in [--hero-delay:200ms]
      `}
    >
      {/* Days */}
      <div className="flex flex-col items-center">
        <span className="font-display text-2xl sm:text-3xl md:text-4xl font-light text-white tracking-tight">
          {formatNumber(timeLeft?.days)}
        </span>
        <span className="text-[10px] sm:text-xs text-white/70 mt-1 tracking-wide">
          Days
        </span>
      </div>

      <span className="font-display text-2xl sm:text-3xl md:text-4xl font-light text-white/30 -mt-4">
        :
      </span>

      {/* Hours */}
      <div className="flex flex-col items-center">
        <span className="font-display text-2xl sm:text-3xl md:text-4xl font-light text-white tracking-tight">
          {formatNumber(timeLeft?.hours)}
        </span>
        <span className="text-[10px] sm:text-xs text-white/70 mt-1 tracking-wide">
          Hours
        </span>
      </div>

      <span className="font-display text-2xl sm:text-3xl md:text-4xl font-light text-white/30 -mt-4">
        :
      </span>

      {/* Minutes */}
      <div className="flex flex-col items-center">
        <span className="font-display text-2xl sm:text-3xl md:text-4xl font-light text-white tracking-tight">
          {formatNumber(timeLeft?.minutes)}
        </span>
        <span className="text-[10px] sm:text-xs text-white/70 mt-1 tracking-wide">
          Minutes
        </span>
      </div>

      <span className="font-display text-2xl sm:text-3xl md:text-4xl font-light text-white/30 -mt-4">
        :
      </span>

      {/* Seconds */}
      <div className="flex flex-col items-center">
        <span className="font-display text-2xl sm:text-3xl md:text-4xl font-light text-white tracking-tight">
          {formatNumber(timeLeft?.seconds)}
        </span>
        <span className="text-[10px] sm:text-xs text-white/70 mt-1 tracking-wide">
          Seconds
        </span>
      </div>
    </div>
  );
}

export default function RecruitmentHero({
  applicationFormUrl,
  applicationDeadline,
}: Readonly<{
  applicationFormUrl: string | null;
  /** ISO timestamp; the deadline label and countdown show only when set. */
  applicationDeadline: string | null;
}>) {
  const deadline = useMemo(
    () => (applicationDeadline ? new Date(applicationDeadline) : null),
    [applicationDeadline],
  );
  const applicationsOpen = applicationFormUrl !== null;


  return (
    <section className="relative min-h-screen flex items-center justify-center overflow-hidden">
      {/* FaultyTerminal Background */}
      <div className="absolute inset-0 w-full h-full z-0">
        <FaultyTerminal
          scale={3}
          gridMul={[2, 1]}
          digitSize={2}
          timeScale={2}
          pause={false}
          scanlineIntensity={0.5}
          glitchAmount={1}
          flickerAmount={1}
          noiseAmp={0.8}
          chromaticAberration={0}
          dither={0}
          curvature={0.25}
          tint="#86b4fd"
          mouseReact
          mouseStrength={0.8}
          pageLoadAnimation
          brightness={0.6}
        />
      </div>

      <div className="relative z-10 max-w-4xl mx-auto px-6 text-center">
        {/* Application status badge */}
        {applicationsOpen && (
          <div
            className={`
            inline-flex items-center gap-2 px-4 py-2 
            bg-white/10 backdrop-blur-md border border-white/30 rounded-full 
            text-white text-sm font-medium mb-8 shadow-lg
            hero-in
          `}
          >
            <span className="w-2 h-2 bg-white rounded-full animate-pulse shadow-sm" />{" "}
            Applications Open
          </div>
        )}

        {/* Main heading */}
        <h1
          className={`
            font-display text-[2rem] sm:text-[2.75rem] md:text-[3.5rem] lg:text-[4.5rem]
            tracking-wide text-white leading-[1.1] mb-6 whitespace-nowrap
            hero-in [--hero-delay:100ms]
          `}
        >
          JOIN ALPHA KAPPA PSI
        </h1>

        {/* Deadline label */}
        {deadline && (
          <p
            className={`
            text-xl md:text-2xl text-white mb-8
            flex flex-col md:block items-center md:items-start
            hero-in [--hero-delay:150ms]
          `}
          >
            <span>Application Deadline:</span>
            <span className="md:inline"> {formatDeadline(deadline)}</span>
          </p>
        )}

        {/* Countdown Timer */}
        {deadline && (
          <div className="mb-12">
            <CountdownTimer deadline={deadline} />
          </div>
        )}

        {/* CTA */}
        {applicationFormUrl && (
          <div
            className={`
            hero-in [--hero-delay:300ms]
          `}
          >
            <Button href={applicationFormUrl} variant="primary" size="lg">
              Apply Now
            </Button>
          </div>
        )}
      </div>
      {/* Scroll indicator */}
      <div
        className={`
          absolute bottom-10 left-1/2 -translate-x-1/2 flex flex-col items-center gap-3
          hero-in [--hero-delay:500ms]
        `}
      >
        <span className="text-xs uppercase tracking-[0.2em] text-white/70">
          Learn more
        </span>
        <div className="w-px h-10 bg-linear-to-b from-white/30 to-transparent" />
      </div>
    </section>
  );
}
