"use client";

import { useEffect, useState } from "react";
import Button from "@/components/ui/Button";

export default function CareersHero() {
  const [isMobile, setIsMobile] = useState(false);

  useEffect(() => {
    // Check if mobile on mount and window resize
    const checkMobile = () => setIsMobile(window.innerWidth < 768);
    checkMobile();
    window.addEventListener("resize", checkMobile);
    return () => window.removeEventListener("resize", checkMobile);
  }, []);

  return (
    <section className="relative h-screen flex items-center justify-center overflow-hidden">
      {/* Background video/image with subtle parallax effect */}
      <div className="absolute inset-0">
        {/* Optimized video background with poster and responsive sources */}
        <video
          autoPlay
          loop
          muted
          playsInline
          poster="/misc/optimized/careers-bg-poster.jpg"
          className="w-full h-full object-cover scale-105"
        >
          {/* WebM sources first (better compression, modern browsers) */}
          <source
            src={isMobile ? "/misc/optimized/careers-bg-720p.webm" : "/misc/optimized/careers-bg-1080p.webm"}
            type="video/webm"
          />
          {/* MP4 fallback (wider compatibility) */}
          <source
            src={isMobile ? "/misc/optimized/careers-bg-720p.mp4" : "/misc/optimized/careers-bg-1080p.mp4"}
            type="video/mp4"
          />
        </video>

        {/* Gradient overlay for depth and legibility */}
        <div className="absolute inset-0 bg-gradient-to-b from-black/50 via-black/40 to-black/70" />
        <div className="absolute inset-0 bg-accent/10 mix-blend-overlay" />
      </div>

      {/* Content */}
      <div className="relative z-10 max-w-5xl mx-auto px-6 text-center">
        {/* Eyebrow */}
        <p
          className={`
            text-sm md:text-base font-medium tracking-[0.2em] uppercase text-white/70 mb-6
            hero-in
          `}
        >
          Your Path to Excellence
        </p>

        {/* Main heading */}
        <h1
          className={`
            font-display text-[2.5rem] sm:text-[3.5rem] md:text-[4.5rem] lg:text-[5.5rem]
            tracking-wide text-white leading-[1.1] mb-8
            hero-in [--hero-delay:100ms]
          `}
        >
          CAREER DEVELOPMENT
        </h1>

        {/* Learn More Button */}
        <div
          className={`
            hero-in [--hero-delay:200ms]
          `}
        >
          <Button
            onClick={() => {
              const element = document.getElementById("what-are-az-groups");
              if (element) {
                element.scrollIntoView({ behavior: "smooth", block: "start" });
              }
            }}
            variant="primary"
            size="lg"
            className="!bg-white !text-secondary-light hover:!bg-accent hover:!text-white cursor-pointer"
          >
            Learn More
          </Button>
        </div>
      </div>

      {/* Scroll indicator */}
      <div
        className={`
          absolute bottom-10 left-1/2 -translate-x-1/2 flex flex-col items-center gap-3
          hero-in [--hero-delay:500ms]
        `}
      >
        <span className="text-xs uppercase tracking-[0.2em] text-white/50">
          Explore programs
        </span>
        <div className="w-px h-10 bg-gradient-to-b from-white/40 to-transparent" />
      </div>
    </section>
  );
}
