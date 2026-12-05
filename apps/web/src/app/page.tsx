import Link from "next/link";
import {
  Plane,
  Shield,
  Clock,
  Users,
  ArrowRight,
  Check,
  Star,
  Globe,
  Headphones,
  Zap,
  Sparkles,
  Award,
} from "lucide-react";
import {
  Aurora,
  DecryptedText,
  SpotlightCard,
  Marquee,
  Counter,
  ScrollReveal,
} from "@/components/bits";

// Logo component matching the uploaded design
function BusinessSkyLogo({ className = "" }: { className?: string }) {
  return (
    <div className={`flex items-center gap-2.5 ${className}`}>
      <div className="relative">
        <svg width="32" height="32" viewBox="0 0 40 40" fill="none" xmlns="http://www.w3.org/2000/svg" className="text-[var(--color-gold-400)]">
          <path d="M8 22L20 12L32 18L22 22L20 32L18 22L8 22Z" stroke="currentColor" strokeWidth="1.5" strokeLinejoin="round" />
          <path d="M20 12L28 8L32 18" stroke="currentColor" strokeWidth="1.5" strokeLinejoin="round" />
          <path d="M18 22L12 28L8 22" stroke="currentColor" strokeWidth="1.5" strokeLinejoin="round" />
        </svg>
      </div>
      <span className="text-xl font-bold tracking-tight text-white">
        BUSINESS<span className="text-gold-gradient">-SKY</span>
      </span>
    </div>
  );
}

export default function HomePage() {
  const features = [
    { icon: Plane, title: "Expert Flight Matching", description: "Our travel agents search across 500+ airlines to find the best routes, fares, and connections for your trip." },
    { icon: Shield, title: "Trusted Agents", description: "Every request is handled by certified travel professionals with years of industry experience." },
    { icon: Clock, title: "Fast Response", description: "Get personalized flight options within 2 hours during business hours. No bots, no generic quotes." },
    { icon: Users, title: "Dedicated Support", description: "From booking to boarding — your agent handles changes, upgrades, and support throughout your journey." },
    { icon: Globe, title: "Global Coverage", description: "Domestic and international flights to 3,000+ destinations worldwide. Complex multi-city itineraries welcome." },
    { icon: Headphones, title: "24/7 Emergency Line", description: "Travel disruptions happen. Our emergency hotline ensures you're never stranded without support." },
  ];

  const stats = [
    { value: 500, suffix: "+", label: "Airlines Searched" },
    { value: 2, suffix: "hr", label: "Avg Response Time" },
    { value: 98, suffix: "%", label: "Client Satisfaction" },
    { value: 50, suffix: "K+", label: "Flights Booked" },
  ];

  const testimonials = [
    { quote: "Business Sky saved me hours of searching. My agent found a business class route to Tokyo that was $2,000 cheaper than what I found online.", author: "Sarah Chen", role: "VP Engineering, TechStart", avatar: "SC" },
    { quote: "The multi-city booking for our team retreat was seamless. Our agent handled 12 people across 4 cities with zero issues.", author: "Marcus Johnson", role: "Operations Director, GrowthCo", avatar: "MJ" },
    { quote: "When my flight was cancelled, my agent rebooked me on a better route before I even reached the service desk. Incredible service.", author: "Emily Rodriguez", role: "Founder, CreativeStudio", avatar: "ER" },
    { quote: "I've used many travel services, but the personal touch here is unmatched. They remembered my seat preferences from my first trip!", author: "David Kim", role: "Frequent Flyer", avatar: "DK" },
  ];

  return (
    <div className="theme-premium min-h-screen bg-[var(--color-background)] flex flex-col overflow-x-hidden">
      {/* JSON-LD Structured Data */}
      <script type="application/ld+json" dangerouslySetInnerHTML={{ __html: JSON.stringify({ "@context": "https://schema.org", "@type": "Organization", name: "Business Sky", url: "https://business-sky.com" }) }} />

      {/* ===== DARK TOP NAVIGATION ===== */}
      <header className="sticky top-0 z-50 border-b border-[var(--color-border)] bg-[#0D0D0D]/95 backdrop-blur-xl">
        <nav className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8" aria-label="Main navigation">
          <div className="flex h-16 items-center justify-between">
            <BusinessSkyLogo />
            <div className="hidden md:flex items-center gap-8">
              <Link href="/flights/request" className="text-sm font-medium text-[var(--color-muted)] hover:text-white transition-colors">Request Flights</Link>
              <Link href="/about" className="text-sm font-medium text-[var(--color-muted)] hover:text-white transition-colors">About</Link>
              <Link href="/contact" className="text-sm font-medium text-[var(--color-muted)] hover:text-white transition-colors">Contact</Link>
            </div>
            <div className="flex items-center gap-3">
              <Link href="/flights/request" className="hidden sm:inline-flex items-center gap-2 px-4 py-2 text-sm font-medium text-[var(--color-muted)] border border-[var(--color-border)] rounded-xl hover:border-[var(--color-gold-500)] hover:text-[var(--color-gold-400)] transition-all">
                <Plane className="h-4 w-4" /> Get a Quote
              </Link>
              <Link href="/flights/request" className="btn-gold inline-flex items-center gap-2 px-5 py-2.5 text-sm font-semibold rounded-xl">
                Start Request <ArrowRight className="h-4 w-4" />
              </Link>
            </div>
          </div>
        </nav>
      </header>

      <main className="flex-1">
        {/* ===== HERO SECTION WITH AURORA & DECRYPTED TEXT ===== */}
        <section className="relative py-24 lg:py-36 overflow-hidden" aria-labelledby="hero-heading">
          <Aurora />
          <div className="relative max-w-7xl mx-auto px-4 sm:px-6 lg:px-8">
            <div className="text-center max-w-4xl mx-auto">
              <ScrollReveal>
                <div className="inline-flex items-center gap-2 px-4 py-1.5 rounded-full bg-[var(--color-gold-500)]/10 border border-[var(--color-gold-500)]/20 mb-8">
                  <Sparkles className="h-3.5 w-3.5 text-[var(--color-gold-400)]" />
                  <span className="text-xs font-medium text-[var(--color-gold-400)]">Premium Flight Booking Service</span>
                </div>
              </ScrollReveal>

              <ScrollReveal delay={100}>
                <h1 id="hero-heading" className="text-5xl sm:text-6xl lg:text-7xl font-bold text-white tracking-tight mb-6">
                  <DecryptedText text="Flight Requests" className="block" />
                  <span className="text-gold-gradient block mt-2">Made Simple</span>
                </h1>
              </ScrollReveal>

              <ScrollReveal delay={200}>
                <p className="text-lg sm:text-xl text-[var(--color-muted)] max-w-2xl mx-auto leading-relaxed mb-10">
                  Tell us where you want to go. Our certified travel agents find the best options across 500+ airlines and deliver personalized quotes within 2 hours. No bots. No obligation.
                </p>
              </ScrollReveal>

              <ScrollReveal delay={300}>
                <div className="flex flex-col sm:flex-row items-center justify-center gap-4">
                  <Link href="/flights/request">
                    <button className="btn-gold inline-flex items-center gap-2 px-8 py-4 rounded-xl text-base font-semibold">
                      Request Your Flights <ArrowRight className="h-5 w-5" />
                    </button>
                  </Link>
                  <Link href="#how-it-works">
                    <button className="inline-flex items-center gap-2 px-8 py-4 rounded-xl border border-[var(--color-border)] text-[var(--color-muted)] hover:border-[var(--color-gold-500)] hover:text-[var(--color-gold-400)] transition-all text-base font-medium">
                      How It Works
                    </button>
                  </Link>
                </div>
              </ScrollReveal>

              <ScrollReveal delay={400}>
                <div className="mt-16 flex flex-wrap items-center justify-center gap-8 text-sm text-[var(--color-muted)]">
                  {["Free quotes, no obligation", "Certified travel agents", "24/7 support included"].map((item) => (
                    <div key={item} className="flex items-center gap-2">
                      <Check className="h-4 w-4 text-[var(--color-gold-400)]" />
                      <span>{item}</span>
                    </div>
                  ))}
                </div>
              </ScrollReveal>
            </div>
          </div>
        </section>

        {/* ===== STATS BAR WITH COUNTER ===== */}
        <section className="py-16 border-y border-[var(--color-border)] bg-[var(--color-surface)]" aria-label="Statistics">
          <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8">
            <dl className="grid grid-cols-2 lg:grid-cols-4 gap-8 text-center">
              {stats.map((stat) => (
                <ScrollReveal key={stat.label}>
                  <div className="space-y-2">
                    <dt className="text-4xl sm:text-5xl font-bold text-gold-gradient">
                      <Counter target={stat.value} suffix={stat.suffix} />
                    </dt>
                    <dd className="text-sm text-[var(--color-muted)] font-medium">{stat.label}</dd>
                  </div>
                </ScrollReveal>
              ))}
            </dl>
          </div>
        </section>

        {/* ===== FEATURES WITH SPOTLIGHT CARDS ===== */}
        <section className="py-24 lg:py-32" aria-labelledby="features-heading">
          <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8">
            <ScrollReveal>
              <div className="text-center max-w-2xl mx-auto mb-16">
                <div className="inline-flex items-center gap-2 px-4 py-1.5 rounded-full bg-[var(--color-gold-500)]/10 border border-[var(--color-gold-500)]/20 mb-4">
                  <Award className="h-3.5 w-3.5 text-[var(--color-gold-400)]" />
                  <span className="text-xs font-medium text-[var(--color-gold-400)]">Why Choose Us</span>
                </div>
                <h2 id="features-heading" className="text-4xl sm:text-5xl font-bold text-white tracking-tight">
                  Why Choose Business Sky?
                </h2>
                <p className="mt-4 text-lg text-[var(--color-muted)]">
                  We combine technology with human expertise to deliver flight options you won't find on your own.
                </p>
              </div>
            </ScrollReveal>

            <div className="grid gap-6 sm:grid-cols-2 lg:grid-cols-3">
              {features.map((feature, index) => (
                <ScrollReveal key={feature.title} delay={index * 100}>
                  <SpotlightCard className="card-premium p-8 h-full group">
                    <div className="space-y-4">
                      <div className="flex h-14 w-14 items-center justify-center rounded-2xl bg-[var(--color-gold-500)]/10 text-[var(--color-gold-400)] group-hover:bg-[var(--color-gold-500)]/20 transition-colors">
                        <feature.icon className="h-7 w-7" aria-hidden="true" />
                      </div>
                      <h3 className="text-xl font-semibold text-white">{feature.title}</h3>
                      <p className="text-[var(--color-muted)] leading-relaxed">{feature.description}</p>
                    </div>
                  </SpotlightCard>
                </ScrollReveal>
              ))}
            </div>
          </div>
        </section>

        {/* ===== HOW IT WORKS ===== */}
        <section id="how-it-works" className="py-24 lg:py-32 bg-[var(--color-surface)] border-y border-[var(--color-border)]" aria-labelledby="how-it-works-heading">
          <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8">
            <ScrollReveal>
              <div className="text-center max-w-2xl mx-auto mb-16">
                <div className="inline-flex items-center gap-2 px-4 py-1.5 rounded-full bg-[var(--color-gold-500)]/10 border border-[var(--color-gold-500)]/20 mb-4">
                  <Zap className="h-3.5 w-3.5 text-[var(--color-gold-400)]" />
                  <span className="text-xs font-medium text-[var(--color-gold-400)]">Simple Process</span>
                </div>
                <h2 id="how-it-works-heading" className="text-4xl sm:text-5xl font-bold text-white tracking-tight">How It Works</h2>
                <p className="mt-4 text-lg text-[var(--color-muted)]">Three simple steps to your perfect flight.</p>
              </div>
            </ScrollReveal>

            <div className="grid gap-8 md:grid-cols-3">
              {[
                { step: "01", title: "Submit Your Request", description: "Fill out our quick form with your travel details — destinations, dates, passengers, and preferences.", icon: Plane },
                { step: "02", title: "Agent Finds Options", description: "A certified travel agent searches 500+ airlines, compares routes, and builds personalized options for you.", icon: Zap },
                { step: "03", title: "Book & Travel", description: "Review options, choose your favorite, and book. Your agent handles everything and supports you throughout.", icon: Shield },
              ].map((item, index) => (
                <ScrollReveal key={item.step} delay={index * 150}>
                  <div className="relative text-center group">
                    <div className="mb-6">
                      <span className="inline-flex h-20 w-20 items-center justify-center rounded-2xl bg-[var(--color-gold-500)]/10 text-gold-gradient text-3xl font-bold group-hover:bg-[var(--color-gold-500)]/20 transition-colors">
                        {item.step}
                      </span>
                      <div className="mt-6 flex h-14 w-14 items-center justify-center mx-auto rounded-xl bg-[var(--color-gold-500)]/10 text-[var(--color-gold-400)] group-hover:bg-[var(--color-gold-500)]/20 transition-colors">
                        <item.icon className="h-7 w-7" aria-hidden="true" />
                      </div>
                    </div>
                    <h3 className="text-xl font-semibold text-white mb-2">{item.title}</h3>
                    <p className="text-[var(--color-muted)] leading-relaxed">{item.description}</p>
                  </div>
                </ScrollReveal>
              ))}
            </div>

            <ScrollReveal delay={400}>
              <div className="mt-16 text-center">
                <Link href="/flights/request">
                  <button className="btn-gold inline-flex items-center gap-2 px-8 py-4 rounded-xl text-base font-semibold">
                    Start Your Flight Request <ArrowRight className="h-5 w-5" />
                  </button>
                </Link>
              </div>
            </ScrollReveal>
          </div>
        </section>

        {/* ===== TESTIMONIALS WITH MARQUEE ===== */}
        <section className="py-24 lg:py-32 overflow-hidden" aria-labelledby="testimonials-heading">
          <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 mb-16">
            <ScrollReveal>
              <div className="text-center max-w-2xl mx-auto">
                <div className="inline-flex items-center gap-2 px-4 py-1.5 rounded-full bg-[var(--color-gold-500)]/10 border border-[var(--color-gold-500)]/20 mb-4">
                  <Star className="h-3.5 w-3.5 text-[var(--color-gold-400)]" />
                  <span className="text-xs font-medium text-[var(--color-gold-400)]">Client Stories</span>
                </div>
                <h2 id="testimonials-heading" className="text-4xl sm:text-5xl font-bold text-white tracking-tight">
                  Trusted by Travelers Worldwide
                </h2>
                <p className="mt-4 text-lg text-[var(--color-muted)]">See what our clients say about their experience.</p>
              </div>
            </ScrollReveal>
          </div>

          {/* Marquee Row 1 (Left to Right) */}
          <div className="mb-6">
            <Marquee className="[--direction:1]">
              {testimonials.map((t, i) => (
                <SpotlightCard key={i} className="card-premium p-8 w-[350px] shrink-0">
                  <div className="space-y-4">
                    <div className="flex gap-1">
                      {[...Array(5)].map((_, i) => (
                        <Star key={i} className="h-5 w-5 fill-[var(--color-gold-400)] text-[var(--color-gold-400)]" />
                      ))}
                    </div>
                    <p className="text-white leading-relaxed text-sm">&ldquo;{t.quote}&rdquo;</p>
                    <div className="flex items-center gap-3 pt-4 border-t border-[var(--color-border)]">
                      <div className="flex h-10 w-10 items-center justify-center rounded-full bg-[var(--color-gold-500)]/10 text-[var(--color-gold-400)] font-semibold text-sm">
                        {t.avatar}
                      </div>
                      <div>
                        <p className="font-semibold text-white text-sm">{t.author}</p>
                        <p className="text-xs text-[var(--color-muted)]">{t.role}</p>
                      </div>
                    </div>
                  </div>
                </SpotlightCard>
              ))}
            </Marquee>
          </div>

          {/* Marquee Row 2 (Right to Left - reversed order for visual balance) */}
          <div>
            <Marquee className="[--direction:-1]">
              {[...testimonials].reverse().map((t, i) => (
                <SpotlightCard key={i} className="card-premium p-8 w-[350px] shrink-0">
                  <div className="space-y-4">
                    <div className="flex gap-1">
                      {[...Array(5)].map((_, i) => (
                        <Star key={i} className="h-5 w-5 fill-[var(--color-gold-400)] text-[var(--color-gold-400)]" />
                      ))}
                    </div>
                    <p className="text-white leading-relaxed text-sm">&ldquo;{t.quote}&rdquo;</p>
                    <div className="flex items-center gap-3 pt-4 border-t border-[var(--color-border)]">
                      <div className="flex h-10 w-10 items-center justify-center rounded-full bg-[var(--color-gold-500)]/10 text-[var(--color-gold-400)] font-semibold text-sm">
                        {t.avatar}
                      </div>
                      <div>
                        <p className="font-semibold text-white text-sm">{t.author}</p>
                        <p className="text-xs text-[var(--color-muted)]">{t.role}</p>
                      </div>
                    </div>
                  </div>
                </SpotlightCard>
              ))}
            </Marquee>
          </div>
        </section>

        {/* ===== CTA SECTION ===== */}
        <section className="py-24 lg:py-32 relative overflow-hidden" aria-labelledby="cta-heading">
          <div className="absolute inset-0 bg-gradient-to-br from-[#D4AF37]/20 via-[#C9A96E]/10 to-[#A8894F]/20" />
          <div className="absolute inset-0 bg-[radial-gradient(ellipse_at_center,_rgba(201,169,110,0.15),_transparent_70%)]" />
          <div className="relative max-w-4xl mx-auto px-4 text-center">
            <ScrollReveal>
              <h2 id="cta-heading" className="text-4xl sm:text-5xl lg:text-6xl font-bold text-white tracking-tight">
                Ready to Find Your <span className="text-gold-gradient">Perfect Flight?</span>
              </h2>
              <p className="mt-6 text-lg text-white/80 max-w-2xl mx-auto">
                Submit your request now and get personalized options from our certified agents within 2 hours.
              </p>
              <div className="mt-10 flex flex-col sm:flex-row items-center justify-center gap-4">
                <Link href="/flights/request">
                  <button className="bg-white text-[#0A0A0A] hover:bg-white/90 inline-flex items-center gap-2 px-8 py-4 rounded-xl text-base font-semibold transition-all shadow-lg hover:shadow-xl">
                    Get Started Free <ArrowRight className="h-5 w-5" />
                  </button>
                </Link>
                <Link href="/about">
                  <button className="inline-flex items-center gap-2 px-8 py-4 rounded-xl border border-white/30 text-white hover:bg-white/10 transition-all text-base font-medium">
                    Learn More
                  </button>
                </Link>
              </div>
            </ScrollReveal>
          </div>
        </section>
      </main>

      {/* ===== DARK FOOTER ===== */}
      <footer className="border-t border-[var(--color-border)] bg-[#0D0D0D] py-16" role="contentinfo">
        <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8">
          <div className="grid gap-12 md:grid-cols-4">
            <div className="md:col-span-2">
              <BusinessSkyLogo />
              <p className="mt-4 text-[var(--color-muted)] max-w-xs leading-relaxed">
                Flight requests made simple. Certified travel agents. Best prices. No obligation.
              </p>
              <div className="mt-6 flex gap-3">
                {["Twitter", "LinkedIn", "Instagram"].map((social) => (
                  <a key={social} href="#" className="flex h-10 w-10 items-center justify-center rounded-lg bg-[var(--color-surface)] border border-[var(--color-border)] text-[var(--color-muted)] hover:border-[var(--color-gold-500)] hover:text-[var(--color-gold-400)] transition-all" aria-label={social}>
                    <div className="h-5 w-5 bg-current rounded-sm" /> {/* Placeholder for social icons */}
                  </a>
                ))}
              </div>
            </div>
            <nav>
              <h3 className="font-semibold text-white mb-4">Quick Links</h3>
              <ul className="space-y-3">
                {["Request Flights", "About Us", "Contact", "Careers"].map((link) => (
                  <li key={link}><Link href={`/${link.toLowerCase().replace(" ", "-")}`} className="text-[var(--color-muted)] hover:text-[var(--color-gold-400)] transition-colors">{link}</Link></li>
                ))}
              </ul>
            </nav>
            <nav>
              <h3 className="font-semibold text-white mb-4">Legal</h3>
              <ul className="space-y-3">
                {["Privacy Policy", "Terms of Service", "Cookie Policy"].map((link) => (
                  <li key={link}><Link href={`/${link.toLowerCase().replace(" ", "-")}`} className="text-[var(--color-muted)] hover:text-[var(--color-gold-400)] transition-colors">{link}</Link></li>
                ))}
              </ul>
            </nav>
          </div>
          <div className="mt-12 pt-8 border-t border-[var(--color-border)] flex flex-col md:flex-row items-center justify-between gap-4">
            <p className="text-sm text-[var(--color-muted-light)]">© {new Date().getFullYear()} Business Sky. All rights reserved.</p>
            <p className="text-sm text-[var(--color-muted-light)]">Not an airline. We connect you with certified travel agents.</p>
          </div>
        </div>
      </footer>
    </div>
  );
}