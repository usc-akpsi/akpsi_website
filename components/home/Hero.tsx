import Button from "@/components/ui/Button";
import CloudBackground from "@/components/ui/CloudBackground";

export default function Hero({
  tagline,
  subtitle,
  semester,
  applicationFormUrl,
}: Readonly<{
  tagline: string;
  subtitle: string;
  semester: string;
  applicationFormUrl: string | null;
}>) {
  return (
    <section className="relative min-h-screen flex items-center justify-center overflow-hidden bg-gradient-to-b from-cloud-50 via-white to-white">
      <CloudBackground />
      {/* Content */}
      <div className="relative z-10 max-w-7xl mx-auto px-6 text-center">
        {/* Subtitle - ABOVE main heading for better hierarchy */}
        <p
          className={`
            text-sm md:text-base font-medium tracking-[0.2em] uppercase text-accent mb-6
            hero-in
          `}
        >
          {tagline}
        </p>

        {/* Main heading */}
        <h1
          className={`
            font-display text-[clamp(2.5rem,11vw,10rem)]
            tracking-wide text-secondary-light leading-[0.9] mb-8 whitespace-nowrap
            hero-in [--hero-delay:100ms]
          `}
        >
          ALPHA KAPPA PSI
        </h1>

        {/* Supporting text */}
        <p
          className={`
            text-lg md:text-xl text-secondary-dark max-w-xl mx-auto mb-12 leading-relaxed
            hero-in [--hero-delay:200ms]
          `}
        >
          {subtitle}
        </p>

        {/* CTA */}
        <div
          className={`
            flex flex-col sm:flex-row items-center justify-center gap-4
            hero-in [--hero-delay:300ms]
          `}
        >
          {applicationFormUrl && (
            <Button href={applicationFormUrl} variant="primary" size="lg">
              Apply for {semester}
            </Button>
          )}
          <Button href="/careers" variant="outline" size="lg">
            Explore Careers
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
        <span className="text-xs uppercase tracking-[0.2em] text-secondary-dark/60">
          Scroll to explore
        </span>
        <div className="w-px h-10 bg-gradient-to-b from-secondary-dark/30 to-transparent" />
      </div>
    </section>
  );
}
