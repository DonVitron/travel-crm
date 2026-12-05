"use client";
import { useEffect, useRef, useState, type ReactNode, type MouseEvent } from "react";

// ==========================================
// 1. AURORA BACKGROUND
// ==========================================
export function Aurora() {
  return (
    <div className="absolute inset-0 overflow-hidden pointer-events-none">
      <div className="aurora-blob absolute top-[-10%] left-[-10%] w-[500px] h-[500px] rounded-full bg-[var(--color-gold-500)]/30" />
      <div className="aurora-blob absolute top-[20%] right-[-10%] w-[600px] h-[600px] rounded-full bg-[var(--color-gold-400)]/20" />
      <div className="aurora-blob absolute bottom-[-10%] left-[20%] w-[400px] h-[400px] rounded-full bg-[var(--color-gold-600)]/20" />
    </div>
  );
}

// ==========================================
// 2. DECRYPTED TEXT (Scramble effect)
// ==========================================
const CHARS = "ABCDEFGHIJKLMNOPQRSTUVWXYZ0123456789!@#$%^&*";
export function DecryptedText({ text, className = "" }: { text: string; className?: string }) {
  const [displayText, setDisplayText] = useState(text);
  const intervalRef = useRef<NodeJS.Timeout | null>(null);

  useEffect(() => {
    let iteration = 0;
    const originalText = text;
    
    intervalRef.current = setInterval(() => {
      setDisplayText(
        originalText
          .split("")
          .map((char, index) => {
            if (index < iteration) return originalText[index];
            if (char === " ") return " ";
            return CHARS[Math.floor(Math.random() * CHARS.length)];
          })
          .join("")
      );
      iteration += 1 / 2;
      if (iteration >= originalText.length) {
        setDisplayText(originalText);
        if (intervalRef.current) clearInterval(intervalRef.current);
      }
    }, 30);

    return () => { if (intervalRef.current) clearInterval(intervalRef.current); };
  }, [text]);

  return <span className={className}>{displayText}</span>;
}

// ==========================================
// 3. SPOTLIGHT CARD (Mouse follow glow)
// ==========================================
export function SpotlightCard({ children, className = "" }: { children: ReactNode; className?: string }) {
  const handleMouseMove = (e: MouseEvent<HTMLDivElement>) => {
    const rect = e.currentTarget.getBoundingClientRect();
    e.currentTarget.style.setProperty("--mouse-x", `${e.clientX - rect.left}px`);
    e.currentTarget.style.setProperty("--mouse-y", `${e.clientY - rect.top}px`);
  };

  return (
    <div onMouseMove={handleMouseMove} className={`spotlight-card ${className}`}>
      {children}
    </div>
  );
}

// ==========================================
// 4. MARQUEE (Infinite scroll)
// ==========================================
export function Marquee({ children, className = "" }: { children: ReactNode; className?: string }) {
  return (
    <div className={`flex overflow-hidden ${className}`}>
      <div className="animate-marquee flex shrink-0 gap-8 pr-8">
        {children}
        {children} {/* Duplicate for seamless loop */}
      </div>
    </div>
  );
}

// ==========================================
// 5. COUNTER (Animated numbers)
// ==========================================
export function Counter({ target, suffix = "", duration = 2000 }: { target: number; suffix?: string; duration?: number }) {
  const [count, setCount] = useState(0);
  const ref = useRef<HTMLSpanElement>(null);
  const hasAnimated = useRef(false);

  useEffect(() => {
    const observer = new IntersectionObserver(
      (entries) => {
        const entry = entries[0];
        if (entry?.isIntersecting && !hasAnimated.current) {
          hasAnimated.current = true;
          let start = 0;
          const startTime = performance.now();
          
          const animate = (currentTime: number) => {
            const elapsed = currentTime - startTime;
            const progress = Math.min(elapsed / duration, 1);
            // Ease out cubic
            const easeProgress = 1 - Math.pow(1 - progress, 3);
            const currentCount = Math.floor(easeProgress * target);
            
            setCount(currentCount);
            if (progress < 1) requestAnimationFrame(animate);
            else setCount(target);
          };
          requestAnimationFrame(animate);
        }
      },
      { threshold: 0.5 }
    );

    if (ref.current) observer.observe(ref.current);
    return () => observer.disconnect();
  }, [target, duration]);

  return <span ref={ref}>{count}{suffix}</span>;
}

// ==========================================
// 6. SCROLL REVEAL (Fade in on scroll)
// ==========================================
export function ScrollReveal({ children, className = "", delay = 0 }: { children: ReactNode; className?: string; delay?: number }) {
  const ref = useRef<HTMLDivElement>(null);

  useEffect(() => {
    const observer = new IntersectionObserver(
      (entries) => {
        entries.forEach((entry) => {
          if (entry.isIntersecting) {
            setTimeout(() => {
              entry.target.classList.add("visible");
            }, delay);
            observer.unobserve(entry.target);
          }
        });
      },
      { threshold: 0.1 }
    );

    if (ref.current) observer.observe(ref.current);
    return () => observer.disconnect();
  }, [delay]);

  return (
    <div ref={ref} className={`scroll-reveal ${className}`}>
      {children}
    </div>
  );
}