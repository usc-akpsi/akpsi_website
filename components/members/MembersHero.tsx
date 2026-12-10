export default function MembersHero() {
  return (
    <section className="relative min-h-screen flex items-center justify-center overflow-hidden bg-black">
      {/* Video background with poster and optimized sources */}
      <video
        autoPlay
        loop
        muted
        playsInline
        poster="/misc/optimized/members-poster.jpg"
        className="absolute inset-0 w-full h-full object-cover"
      >
        {/* The browser picks the first match before any JavaScript runs: the smaller
            720p file on phones, 1080p elsewhere. WebM first (smaller), MP4 as fallback. */}
        <source media="(max-width: 767px)" src="/misc/optimized/members-720p.webm" type="video/webm" />
        <source src="/misc/optimized/members-1080p.webm" type="video/webm" />
        <source media="(max-width: 767px)" src="/misc/optimized/members-720p.mp4" type="video/mp4" />
        <source src="/misc/optimized/members-1080p.mp4" type="video/mp4" />
      </video>

      {/* Dark overlay */}
      <div className="absolute inset-0 bg-black/80" />

      <div className="relative z-10 max-w-7xl mx-auto px-6 text-center">
        {/* Eyebrow */}
        <p
          className={`
            text-sm md:text-base font-medium tracking-[0.2em] uppercase text-white/80 mb-6
            hero-in
          `}
        >
          Our Community
        </p>

        {/* Main heading */}
        <h1
          className={`
            font-display text-[3rem] sm:text-[4rem] md:text-[5rem] lg:text-[6rem] xl:text-[7rem]
            tracking-wide text-white leading-[1.1] mb-6
            hero-in [--hero-delay:100ms]
          `}
        >
          OUR MEMBERS
        </h1>

        {/* Supporting text */}
        <p
          className={`
            text-lg md:text-xl text-white/70 max-w-2xl mx-auto leading-relaxed
            hero-in [--hero-delay:200ms]
          `}
        >
          Meet the talented individuals who make up Alpha Kappa Psi - a diverse
          community of future leaders in business, tech, and beyond.
        </p>
      </div>

      {/* Scroll indicator */}
      <div
        className={`
          absolute bottom-10 left-1/2 -translate-x-1/2 flex flex-col items-center gap-3
          hero-in [--hero-delay:500ms]
        `}
      >
        <span className="text-xs uppercase tracking-[0.2em] text-white/50">
          Meet the Chapter
        </span>
        <div className="w-px h-10 bg-gradient-to-b from-white/30 to-transparent" />
      </div>
    </section>
  );
}
