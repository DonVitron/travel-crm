"use client";
import { useState, useCallback } from "react";
import {
  ArrowRight,
  ArrowLeft,
  Check,
  Loader2,
  AlertCircle,
  CheckCircle,
  Plane,
  User,
  Calendar,
  Users,
  Sparkles,
  Zap,
  Shield,
} from "lucide-react";
import { FlightLocationPicker } from "@/components/FlightLocationPicker";
import { Button } from "@/components/ui/Button";
import { Input } from "@/components/ui/Input";
import { Select } from "@/components/ui/Select";
import { Textarea } from "@/components/ui/Textarea";
import { Card, CardHeader, CardTitle, CardDescription, CardContent } from "@/components/ui/Card";
import {
  flightSegmentSchema,
  flightDetailsSchema,
  leadFieldsBodySchema,
  type FlightSegment,
  type FlightDetails,
  type LeadFieldsBody,
  type FlightLocation,
  cabinClassOptions,
  type PublicIntakeRequest,
} from "@/lib/validation";
import { submitFlightRequest, generateIdempotencyKey } from "@/lib/api";
import {
  Aurora,
  DecryptedText,
  SpotlightCard,
  ScrollReveal,
} from "@/components/bits";

type FormStep = 1 | 2;

interface FormFlightSegment {
  origin: FlightLocation | null;
  destination: FlightLocation | null;
  departureDate: string;
}

interface FormState {
  customerName: string;
  customerEmail: string;
  customerPhone: string;
  segments: FormFlightSegment[];
  adults: number;
  children: number;
  infants: number;
  cabinClass: FlightDetails["cabinClass"];
  flightNotes: string;
}

const initialState: FormState = {
  customerName: "",
  customerEmail: "",
  customerPhone: "",
  segments: [{ origin: null, destination: null, departureDate: "" }],
  adults: 1,
  children: 0,
  infants: 0,
  cabinClass: "economy",
  flightNotes: "",
};

// Logo component matching the uploaded design
function BusinessSkyLogo({ className = "" }: { className?: string }) {
  return (
    <div className={`flex items-center gap-2.5 ${className}`}>
      <div className="relative">
        <svg
          width="32"
          height="32"
          viewBox="0 0 40 40"
          fill="none"
          xmlns="http://www.w3.org/2000/svg"
          className="text-[var(--color-gold-400)]"
        >
          <path
            d="M8 22L20 12L32 18L22 22L20 32L18 22L8 22Z"
            stroke="currentColor"
            strokeWidth="1.5"
            strokeLinejoin="round"
          />
          <path
            d="M20 12L28 8L32 18"
            stroke="currentColor"
            strokeWidth="1.5"
            strokeLinejoin="round"
          />
          <path
            d="M18 22L12 28L8 22"
            stroke="currentColor"
            strokeWidth="1.5"
            strokeLinejoin="round"
          />
        </svg>
      </div>
      <span className="text-xl font-bold tracking-tight text-white">
        BUSINESS
        <span className="text-gold-gradient">-SKY</span>
      </span>
    </div>
  );
}

export default function FlightRequestPage() {
  const [step, setStep] = useState<FormStep>(1);
  const [formData, setFormData] = useState<FormState>(initialState);
  const [errors, setErrors] = useState<Record<string, string>>({});
  const [isSubmitting, setIsSubmitting] = useState(false);
  const [submitResult, setSubmitResult] = useState<{
    success: boolean;
    message?: string;
    leadReference?: string;
  } | null>(null);

  const updateField = useCallback(
    (field: string, value: string | number | boolean | string[]) => {
      setFormData((prev) => ({ ...prev, [field]: value }));
      if (errors[field]) {
        setErrors((prev) => {
          const { [field]: _, ...rest } = prev;
          return rest;
        });
      }
    },
    [errors]
  );

  const updateSegment = useCallback((
    index: number,
    field: keyof FormFlightSegment,
    value: FlightLocation | string | null
  ) => {
    setFormData((prev) => {
      const newSegments = [...prev.segments];
      newSegments[index] = {
        ...newSegments[index],
        [field]: value,
      } as FormFlightSegment;
      return { ...prev, segments: newSegments };
    });
    setErrors((prev) => {
      const key = `segments.${index}.${field}`;
      const { [key]: _, ...rest } = prev;
      return rest;
    });
  }, []);

  const addSegment = useCallback(() => {
    if (formData.segments.length >= 6) return;
    setFormData((prev) => ({
      ...prev,
      segments: [
        ...prev.segments,
        { origin: null, destination: null, departureDate: "" },
      ],
    }));
  }, [formData.segments.length]);

  const removeSegment = useCallback((index: number) => {
    if (formData.segments.length <= 1) return;
    setFormData((prev) => ({
      ...prev,
      segments: prev.segments.filter((_, i) => i !== index),
    }));
  }, [formData.segments.length]);

  const validateStep = useCallback(
    (currentStep: FormStep): boolean => {
      const newErrors: Partial<Record<keyof FormState, string>> = {};
      if (currentStep === 1) {
        if (!formData.customerName.trim()) newErrors.customerName = "Full name is required";
        if (!formData.customerEmail.trim()) {
          newErrors.customerEmail = "Email is required";
        } else if (!/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(formData.customerEmail)) {
          newErrors.customerEmail = "Please enter a valid email address";
        }
        if (formData.customerPhone && formData.customerPhone.length < 7) {
          newErrors.customerPhone = "Phone number too short";
        }
      }
      if (currentStep === 2) {
        formData.segments.forEach((segment, index) => {
          if (!segment.origin) {
            newErrors[`segments.${index}.origin` as keyof FormState] =
              `Segment ${index + 1}: Origin is required`;
          }
          if (!segment.destination) {
            newErrors[`segments.${index}.destination` as keyof FormState] =
              `Segment ${index + 1}: Destination is required`;
          }
          if (
            segment.origin &&
            segment.destination &&
            segment.origin.code === segment.destination.code
          ) {
            newErrors[`segments.${index}.destination` as keyof FormState] =
              `Segment ${index + 1}: Origin and destination cannot be the same`;
          }
          if (!segment.departureDate) {
            newErrors[`segments.${index}.departureDate` as keyof FormState] =
              `Segment ${index + 1}: Departure date is required`;
          }
        });
        if (formData.adults < 1) newErrors.adults = "At least 1 adult required";
        if (formData.adults + formData.children + formData.infants > 9) {
          newErrors.adults = "Maximum 9 passengers total";
        }
      }
      setErrors(newErrors);
      return Object.keys(newErrors).length === 0;
    },
    [formData]
  );

  const nextStep = useCallback(() => {
    if (validateStep(step)) {
      setStep((prev) => Math.min(prev + 1, 2) as FormStep);
    }
  }, [step, validateStep]);

  const prevStep = useCallback(() => {
    setStep((prev) => Math.max(prev - 1, 1) as FormStep);
    setSubmitResult(null);
  }, []);

  const handleSubmit = useCallback(
    async (event: React.FormEvent) => {
      event.preventDefault();
      let allValid = true;
      for (let s = 1; s <= 2; s++) {
        if (!validateStep(s as FormStep)) {
          allValid = false;
          setStep(s as FormStep);
          break;
        }
      }
      if (!allValid) return;
      setIsSubmitting(true);
      setSubmitResult(null);
      try {
        const payload = {
          customerName: formData.customerName.trim(),
          customerEmail: formData.customerEmail.trim(),
          customerPhone: formData.customerPhone.trim() || null,
          flightDetails: {
            cabinClass: formData.cabinClass,
            segments: formData.segments.map((s) => ({
              originType: s.origin?.type || "airport",
              originCode: s.origin?.code || "",
              originName: s.origin?.name || "",
              destinationType: s.destination?.type || "airport",
              destinationCode: s.destination?.code || "",
              destinationName: s.destination?.name || "",
              departureDate: s.departureDate,
            })),
            adults: formData.adults,
            children: formData.children,
            infants: formData.infants,
          },
          notes: formData.flightNotes.trim() || null,
        };
        const result = await submitFlightRequest(payload);
        if (result.success) {
          setSubmitResult({
            success: true,
            message: result.message || "Your flight request has been submitted successfully!",
            leadReference: result.leadReference,
          });
          setFormData(initialState);
          setStep(1);
        } else {
          setSubmitResult({
            success: false,
            message: result.error || "Something went wrong. Please try again.",
          });
        }
      } catch (error) {
        setSubmitResult({
          success: false,
          message: error instanceof Error ? error.message : "Network error. Please try again.",
        });
      } finally {
        setIsSubmitting(false);
      }
    },
    [formData, validateStep]
  );

  const getFieldError = useCallback(
    (field: string) => errors[field],
    [errors]
  );

  const getSegmentError = useCallback(
    (index: number, field: string) => errors[`segments.${index}.${field}`],
    [errors]
  );

  const minDate = new Date().toISOString().split("T")[0];

  return (
    <div className="theme-premium min-h-screen bg-[var(--color-background)] flex flex-col overflow-x-hidden">
      {/* JSON-LD Structured Data */}
      <script
        type="application/ld+json"
        dangerouslySetInnerHTML={{
          __html: JSON.stringify({
            "@context": "https://schema.org",
            "@type": "Service",
            name: "Business Sky Flight Request",
            description:
              "Submit your flight request and get personalized quotes from certified travel agents across 500+ airlines.",
            provider: {
              "@type": "Organization",
              name: "Business Sky",
              url: "https://business-sky.com",
            },
            serviceType: "Flight booking and travel agent service",
            areaServed: "Worldwide",
          }),
        }}
      />

      {/* ===== DARK TOP NAVIGATION ===== */}
      <header className="sticky top-0 z-50 border-b border-[var(--color-border)] bg-[#0D0D0D]/95 backdrop-blur-xl">
        <nav className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8" aria-label="Main navigation">
          <div className="flex h-16 items-center justify-between">
            <BusinessSkyLogo />

            <div className="hidden md:flex items-center gap-8">
              <a
                href="/"
                className="text-sm font-medium text-[var(--color-muted)] hover:text-white transition-colors"
              >
                Home
              </a>
              <a
                href="/flights/request"
                className="text-sm font-medium text-[var(--color-gold-400)] transition-colors"
              >
                Request Flights
              </a>
              <a
                href="/about"
                className="text-sm font-medium text-[var(--color-muted)] hover:text-white transition-colors"
              >
                About
              </a>
              <a
                href="/contact"
                className="text-sm font-medium text-[var(--color-muted)] hover:text-white transition-colors"
              >
                Contact
              </a>
            </div>

            <div className="flex items-center gap-3">
              <a
                href="/flights/request"
                className="hidden sm:inline-flex items-center gap-2 px-4 py-2 text-sm font-medium text-[var(--color-muted)] border border-[var(--color-border)] rounded-xl hover:border-[var(--color-gold-500)] hover:text-[var(--color-gold-400)] transition-all"
              >
                <Plane className="h-4 w-4" />
                Get a Quote
              </a>
              <a
                href="/flights/request"
                className="btn-gold inline-flex items-center gap-2 px-5 py-2.5 text-sm font-semibold rounded-xl"
              >
                Start Request
                <ArrowRight className="h-4 w-4" />
              </a>
            </div>
          </div>
        </nav>
      </header>

      {/* ===== PROGRESS INDICATOR WITH SPOTLIGHT ===== */}
      <div className="border-b border-[var(--color-border)] bg-[var(--color-surface)]">
        <div className="max-w-3xl mx-auto px-4 py-4">
          <ScrollReveal>
            <div className="flex items-center justify-between">
              {[1, 2].map((s) => (
                <div key={s} className="flex items-center flex-1">
                  <div
                    className={`flex h-9 w-9 items-center justify-center rounded-full text-sm font-semibold transition-all duration-300 ${
                      step >= s
                        ? "step-active"
                        : "bg-[var(--color-surface-elevated)] text-[var(--color-muted)] border border-[var(--color-border)]"
                    }`}
                    aria-current={step === s ? "step" : undefined}
                  >
                    {step > s ? <Check className="h-4 w-4" /> : s}
                  </div>
                  {s < 2 && (
                    <div
                      className={`flex-1 h-0.5 mx-4 transition-all duration-500 ${
                        step > s
                          ? "bg-gradient-to-r from-[#D4AF37] to-[#C9A96E]"
                          : "bg-[var(--color-border)]"
                      }`}
                      aria-hidden="true"
                    />
                  )}
                </div>
              ))}
            </div>
            <div className="mt-3 flex justify-between text-xs">
              <span
                className={`font-medium transition-colors flex items-center gap-1 ${
                  step >= 1 ? "text-[var(--color-gold-400)]" : "text-[var(--color-muted)]"
                }`}
              >
                <User className="h-3 w-3" />
                Passenger
              </span>
              <span
                className={`font-medium transition-colors flex items-center gap-1 ${
                  step >= 2 ? "text-[var(--color-gold-400)]" : "text-[var(--color-muted)]"
                }`}
              >
                <Plane className="h-3 w-3" />
                Flight Details
              </span>
            </div>
          </ScrollReveal>
        </div>
      </div>

      {/* ===== MAIN CONTENT ===== */}
      <main className="flex-1 max-w-3xl mx-auto px-4 py-10 w-full">
        {submitResult?.success ? (
          // Success state
          <ScrollReveal>
            <div className="text-center py-16">
              <div className="mx-auto mb-8 flex h-20 w-20 items-center justify-center rounded-full bg-gradient-to-br from-[#D4AF37]/20 to-[#C9A96E]/10 glow-gold">
                <CheckCircle className="h-10 w-10 text-[var(--color-gold-400)]" />
              </div>
              <h1 className="mb-3 text-3xl font-bold text-white">
                <DecryptedText text="Request Submitted" />
              </h1>
              <p className="mb-2 text-[var(--color-muted)] max-w-md mx-auto">
                {submitResult.message}
              </p>
              {submitResult.leadReference && (
                <p className="mb-8 font-mono text-sm text-[var(--color-gold-400)] bg-[var(--color-surface)] border border-[var(--color-gold-500)]/30 rounded-lg px-4 py-2 inline-block">
                  Reference: {submitResult.leadReference}
                </p>
              )}
              <div className="mt-8">
                <button
                  onClick={() => setSubmitResult(null)}
                  className="btn-gold px-8 py-3 rounded-xl text-sm font-semibold"
                >
                  Submit Another Request
                </button>
              </div>
            </div>
          </ScrollReveal>
        ) : (
          <form onSubmit={handleSubmit}>
            {/* ===== STEP 1: PASSENGER INFORMATION ===== */}
            {step === 1 && (
              <div className="space-y-8" data-step="1">
                {/* Header with Aurora */}
                <ScrollReveal>
                  <div className="text-center mb-10 relative">
                    <Aurora />
                    <div className="relative">
                      <div className="inline-flex items-center gap-2 px-4 py-1.5 rounded-full bg-[var(--color-gold-500)]/10 border border-[var(--color-gold-500)]/20 mb-4">
                        <Sparkles className="h-3.5 w-3.5 text-[var(--color-gold-400)]" />
                        <span className="text-xs font-medium text-[var(--color-gold-400)]">
                          Step 1 of 2
                        </span>
                      </div>
                      <h1 className="text-4xl font-bold text-white tracking-tight">
                        <DecryptedText text="Passenger Information" />
                      </h1>
                      <p className="mt-3 text-[var(--color-muted)] max-w-md mx-auto">
                        Tell us who's traveling so we can find the best options.
                      </p>
                    </div>
                  </div>
                </ScrollReveal>

                {/* Form Card with Spotlight */}
                <ScrollReveal delay={100}>
                  <SpotlightCard className="card-premium p-8">
                    <div className="space-y-6">
                      <div className="grid gap-5 md:grid-cols-2">
                        <div className="space-y-2">
                          <label className="block text-sm font-medium text-[var(--color-foreground)]">
                            Full Name <span className="text-[var(--color-gold-400)]">*</span>
                          </label>
                          <input
                            type="text"
                            placeholder="John Smith"
                            value={formData.customerName}
                            onChange={(e) => updateField("customerName", e.target.value)}
                            className="input-premium w-full px-4 py-3 text-sm"
                            autoComplete="name"
                            required
                          />
                          {getFieldError("customerName") && (
                            <p className="text-xs text-[var(--color-error)] flex items-center gap-1">
                              <AlertCircle className="h-3 w-3" />
                              {getFieldError("customerName")}
                            </p>
                          )}
                        </div>

                        <div className="space-y-2">
                          <label className="block text-sm font-medium text-[var(--color-foreground)]">
                            Email Address <span className="text-[var(--color-gold-400)]">*</span>
                          </label>
                          <input
                            type="email"
                            placeholder="john@example.com"
                            value={formData.customerEmail}
                            onChange={(e) => updateField("customerEmail", e.target.value)}
                            className="input-premium w-full px-4 py-3 text-sm"
                            autoComplete="email"
                            required
                          />
                          {getFieldError("customerEmail") && (
                            <p className="text-xs text-[var(--color-error)] flex items-center gap-1">
                              <AlertCircle className="h-3 w-3" />
                              {getFieldError("customerEmail")}
                            </p>
                          )}
                        </div>
                      </div>

                      <div className="space-y-2">
                        <label className="block text-sm font-medium text-[var(--color-foreground)]">
                          Phone Number
                        </label>
                        <input
                          type="tel"
                          placeholder="+1 (555) 123-4567"
                          value={formData.customerPhone}
                          onChange={(e) => updateField("customerPhone", e.target.value)}
                          className="input-premium w-full px-4 py-3 text-sm"
                          autoComplete="tel"
                        />
                        {getFieldError("customerPhone") && (
                          <p className="text-xs text-[var(--color-error)] flex items-center gap-1">
                            <AlertCircle className="h-3 w-3" />
                            {getFieldError("customerPhone")}
                          </p>
                        )}
                        <p className="text-xs text-[var(--color-muted-light)]">
                          We'll only call if email fails
                        </p>
                      </div>
                    </div>
                  </SpotlightCard>
                </ScrollReveal>

                {/* Navigation */}
                <ScrollReveal delay={200}>
                  <div className="flex justify-end">
                    <button
                      type="button"
                      onClick={nextStep}
                      className="btn-gold inline-flex items-center gap-2 px-8 py-3 rounded-xl text-sm font-semibold"
                    >
                      Continue to Flight Details
                      <ArrowRight className="h-4 w-4" />
                    </button>
                  </div>
                </ScrollReveal>
              </div>
            )}

            {/* ===== STEP 2: FLIGHT DETAILS ===== */}
            {step === 2 && (
              <div className="space-y-8" data-step="2">
                {/* Header with Aurora */}
                <ScrollReveal>
                  <div className="text-center mb-10 relative">
                    <Aurora />
                    <div className="relative">
                      <div className="inline-flex items-center gap-2 px-4 py-1.5 rounded-full bg-[var(--color-gold-500)]/10 border border-[var(--color-gold-500)]/20 mb-4">
                        <Plane className="h-3.5 w-3.5 text-[var(--color-gold-400)]" />
                        <span className="text-xs font-medium text-[var(--color-gold-400)]">
                          Step 2 of 2
                        </span>
                      </div>
                      <h1 className="text-4xl font-bold text-white tracking-tight">
                        <DecryptedText text="Flight Details" />
                      </h1>
                      <p className="mt-3 text-[var(--color-muted)] max-w-md mx-auto">
                        Describe your trip so our agents can find the best options.
                      </p>
                    </div>
                  </div>
                </ScrollReveal>

                {/* Passengers & Cabin Class with Spotlight */}
                <ScrollReveal delay={100}>
                  <SpotlightCard className="card-premium p-8">
                    <h3 className="text-lg font-semibold text-white mb-6 flex items-center gap-2">
                      <Users className="h-5 w-5 text-[var(--color-gold-400)]" />
                      Passengers & Cabin
                    </h3>
                    <div className="space-y-6">
                      <div className="grid gap-5 md:grid-cols-3">
                        <div className="space-y-2">
                          <label className="block text-sm font-medium text-[var(--color-foreground)]">
                            Adults <span className="text-[var(--color-gold-400)]">*</span>
                          </label>
                          <select
                            value={formData.adults.toString()}
                            onChange={(e) => updateField("adults", parseInt(e.target.value))}
                            className="input-premium w-full px-4 py-3 text-sm"
                            required
                          >
                            {Array.from({ length: 9 }, (_, i) => (
                              <option key={i + 1} value={String(i + 1)}>
                                {i + 1}
                              </option>
                            ))}
                          </select>
                        </div>
                        <div className="space-y-2">
                          <label className="block text-sm font-medium text-[var(--color-foreground)]">
                            Children (2-11)
                          </label>
                          <select
                            value={formData.children.toString()}
                            onChange={(e) => updateField("children", parseInt(e.target.value))}
                            className="input-premium w-full px-4 py-3 text-sm"
                          >
                            {Array.from({ length: 9 }, (_, i) => (
                              <option key={i} value={String(i)}>
                                {i}
                              </option>
                            ))}
                          </select>
                        </div>
                        <div className="space-y-2">
                          <label className="block text-sm font-medium text-[var(--color-foreground)]">
                            Infants (under 2)
                          </label>
                          <select
                            value={formData.infants.toString()}
                            onChange={(e) => updateField("infants", parseInt(e.target.value))}
                            className="input-premium w-full px-4 py-3 text-sm"
                          >
                            {Array.from({ length: 9 }, (_, i) => (
                              <option key={i} value={String(i)}>
                                {i}
                              </option>
                            ))}
                          </select>
                        </div>
                      </div>

                      <div className="space-y-2">
                        <label className="block text-sm font-medium text-[var(--color-foreground)]">
                          Cabin Class <span className="text-[var(--color-gold-400)]">*</span>
                        </label>
                        <select
                          value={formData.cabinClass}
                          onChange={(e) => updateField("cabinClass", e.target.value)}
                          className="input-premium w-full px-4 py-3 text-sm"
                          required
                        >
                          {cabinClassOptions.map((o) => (
                            <option key={o.value} value={o.value}>
                              {o.label}
                            </option>
                          ))}
                        </select>
                      </div>
                    </div>
                  </SpotlightCard>
                </ScrollReveal>

                {/* Flight Segments with Spotlight */}
                <ScrollReveal delay={200}>
                  <div className="space-y-5">
                    <h3 className="text-lg font-semibold text-white flex items-center gap-2">
                      <Calendar className="h-5 w-5 text-[var(--color-gold-400)]" />
                      Flight Segments
                    </h3>

                    {formData.segments.map((segment, index) => (
                      <SpotlightCard key={index} className="card-premium p-6 relative">
                        <div className="flex items-center justify-between mb-5">
                          <div className="flex items-center gap-3">
                            <span className="flex h-8 w-8 items-center justify-center rounded-lg bg-[var(--color-gold-500)]/10 text-[var(--color-gold-400)] text-sm font-bold">
                              {index + 1}
                            </span>
                            <span className="text-sm font-medium text-[var(--color-foreground)]">
                              Segment {index + 1}
                            </span>
                          </div>
                          {index > 0 && (
                            <button
                              type="button"
                              onClick={() => removeSegment(index)}
                              className="text-xs text-[var(--color-error)] hover:text-[var(--color-error-hover)] transition-colors"
                            >
                              Remove
                            </button>
                          )}
                        </div>

                        <div className="space-y-4">
                          <div className="grid gap-4 md:grid-cols-2">
                            <FlightLocationPicker
                              label="From"
                              value={segment.origin}
                              onChange={(loc) => updateSegment(index, "origin", loc)}
                              error={getSegmentError(index, "origin")}
                              required
                              placeholder="Search departure city/airport..."
                            />
                            <FlightLocationPicker
                              label="To"
                              value={segment.destination}
                              onChange={(loc) => updateSegment(index, "destination", loc)}
                              error={getSegmentError(index, "destination")}
                              required
                              placeholder="Search arrival city/airport..."
                            />
                          </div>
                          {/* Custom Styled Date Input */}
                          <div className="space-y-2">
                            <label className="block text-sm font-medium text-[var(--color-foreground)]">
                              Departure Date <span className="text-[var(--color-gold-400)]">*</span>
                            </label>
                            <input
                              type="date"
                              min={minDate}
                              value={segment.departureDate}
                              onChange={(e) => updateSegment(index, "departureDate", e.target.value)}
                              onClick={(e) => {
                                // Force the native calendar to open on any click
                                const target = e.currentTarget;
                                if (typeof target.showPicker === "function") {
                                  target.showPicker();
                                } else {
                                  target.focus(); // Fallback for older browsers
                                }
                              }}
                              required
                              className={`w-full px-4 py-3 text-sm rounded-xl transition-all cursor-pointer ${
                                getSegmentError(index, "departureDate")
                                  ? "border border-[var(--color-error)] focus:border-[var(--color-error)] focus:ring-[var(--color-error)]/20"
                                  : "border border-[var(--color-border)] focus:border-[#D4AF37] focus:ring-[#D4AF37]/20"
                              } bg-[var(--color-dark-surface)] text-[var(--color-dark-foreground)] focus:outline-none focus:ring-2`}
                            />
                            {getSegmentError(index, "departureDate") && (
                              <p className="text-xs text-[var(--color-error)] flex items-center gap-1">
                                <AlertCircle className="h-3 w-3" />
                                {getSegmentError(index, "departureDate")}
                              </p>
                            )}
                          </div>
                        </div>
                      </SpotlightCard>
                    ))}

                    {formData.segments.length < 6 && (
                      <button
                        type="button"
                        onClick={addSegment}
                        className="w-full py-4 rounded-xl border border-dashed border-[var(--color-border-strong)] text-[var(--color-muted)] hover:border-[var(--color-gold-500)] hover:text-[var(--color-gold-400)] transition-all text-sm font-medium flex items-center justify-center gap-2"
                      >
                        <Plane className="h-4 w-4" />
                        Add Another Segment
                      </button>
                    )}
                  </div>
                </ScrollReveal>

                {/* Flight Notes with Spotlight */}
                <ScrollReveal delay={300}>
                  <SpotlightCard className="card-premium p-8">
                    <h3 className="text-lg font-semibold text-white mb-2">
                      Special Requests / Notes
                    </h3>
                    <p className="text-sm text-[var(--color-muted)] mb-4">
                      Any special requirements, seat preferences, meal requests, etc.
                    </p>
                    <textarea
                      value={formData.flightNotes}
                      onChange={(e) => updateField("flightNotes", e.target.value)}
                      rows={3}
                      placeholder="E.g., Window seat, vegetarian meal, extra legroom..."
                      className="input-premium w-full px-4 py-3 text-sm resize-none"
                    />
                  </SpotlightCard>
                </ScrollReveal>

                {/* Navigation & Submit */}
                <ScrollReveal delay={400}>
                  <div className="space-y-4">
                    {submitResult && !submitResult.success && (
                      <div className="flex items-center gap-3 p-4 rounded-xl bg-[var(--color-error)]/10 border border-[var(--color-error)]/30">
                        <AlertCircle className="h-5 w-5 text-[var(--color-error)] flex-shrink-0" />
                        <p className="text-sm text-[var(--color-error)]">{submitResult.message}</p>
                      </div>
                    )}

                    <div className="flex gap-3">
                      <button
                        type="button"
                        onClick={prevStep}
                        className="inline-flex items-center gap-2 px-6 py-3 rounded-xl border border-[var(--color-border)] text-[var(--color-muted)] hover:border-[var(--color-gold-500)] hover:text-[var(--color-gold-400)] transition-all text-sm font-medium"
                      >
                        <ArrowLeft className="h-4 w-4" />
                        Back
                      </button>
                      <button
                        type="submit"
                        disabled={isSubmitting}
                        className="btn-gold flex-1 inline-flex items-center justify-center gap-2 px-8 py-3 rounded-xl text-sm font-semibold disabled:opacity-50 disabled:cursor-not-allowed"
                      >
                        {isSubmitting ? (
                          <>
                            <Loader2 className="h-4 w-4 animate-spin" />
                            Submitting...
                          </>
                        ) : (
                          <>
                            <Plane className="h-4 w-4" />
                            Submit Flight Request
                          </>
                        )}
                      </button>
                    </div>

                    <p className="text-center text-xs text-[var(--color-muted-light)]">
                      By submitting, you agree to our{" "}
                      <a href="/privacy" className="text-[var(--color-gold-400)] hover:underline">
                        Privacy Policy
                      </a>{" "}
                      and{" "}
                      <a href="/terms" className="text-[var(--color-gold-400)] hover:underline">
                        Terms of Service
                      </a>
                      . Your data is used only to fulfill your flight request.
                    </p>
                  </div>
                </ScrollReveal>
              </div>
            )}
          </form>
        )}
      </main>

      {/* ===== DARK FOOTER ===== */}
      <footer className="border-t border-[var(--color-border)] bg-[#0D0D0D] py-12">
        <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8">
          <div className="grid gap-8 md:grid-cols-4">
            <div className="md:col-span-2">
              <BusinessSkyLogo />
              <p className="mt-4 text-[var(--color-muted)] max-w-xs text-sm">
                Flight requests made simple. Certified travel agents. Best prices. No obligation.
              </p>
              <div className="mt-6 flex gap-4">
                <a
                  href="#"
                  className="flex h-9 w-9 items-center justify-center rounded-lg bg-[var(--color-surface)] border border-[var(--color-border)] text-[var(--color-muted)] hover:border-[var(--color-gold-500)] hover:text-[var(--color-gold-400)] transition-all"
                  aria-label="Twitter"
                >
                  <svg className="h-4 w-4" fill="currentColor" viewBox="0 0 24 24">
                    <path d="M23 3a10.9 10.9 0 01-3.14 1.53 4.48 4.48 0 00-7.86 3v1A10.66 10.66 0 013 4s-4 9 5 13a11.64 11.64 0 01-7 2c9 5 20 0 20-11.5a4.5 4.5 0 00-.08-.83A7.72 7.72 0 0023 3z" />
                  </svg>
                </a>
                <a
                  href="#"
                  className="flex h-9 w-9 items-center justify-center rounded-lg bg-[var(--color-surface)] border border-[var(--color-border)] text-[var(--color-muted)] hover:border-[var(--color-gold-500)] hover:text-[var(--color-gold-400)] transition-all"
                  aria-label="LinkedIn"
                >
                  <svg className="h-4 w-4" fill="currentColor" viewBox="0 0 24 24">
                    <path d="M16 8a6 6 0 016 6v7h-4v-7a2 2 0 00-2-2 2 2 0 00-2 2v7h-4v-7a6 6 0 016-6zM2 9h4v12H2zM4 6a2 2 0 100-4 2 2 0 000 4z" />
                  </svg>
                </a>
                <a
                  href="#"
                  className="flex h-9 w-9 items-center justify-center rounded-lg bg-[var(--color-surface)] border border-[var(--color-border)] text-[var(--color-muted)] hover:border-[var(--color-gold-500)] hover:text-[var(--color-gold-400)] transition-all"
                  aria-label="Instagram"
                >
                  <svg className="h-4 w-4" fill="none" stroke="currentColor" viewBox="0 0 24 24">
                    <rect width="20" height="20" x="2" y="2" rx="5" ry="5" strokeWidth="2" />
                    <path d="M16 11.37A4 4 0 1112.63 8 4 4 0 0116 11.37z" strokeWidth="2" />
                    <line x1="17.5" y1="6.5" x2="17.51" y2="6.5" strokeWidth="2" />
                  </svg>
                </a>
              </div>
            </div>

            <nav>
              <h3 className="font-semibold text-white mb-4 text-sm">Quick Links</h3>
              <ul className="space-y-2 text-sm">
                <li>
                  <a href="/flights/request" className="text-[var(--color-muted)] hover:text-[var(--color-gold-400)] transition-colors">
                    Request Flights
                  </a>
                </li>
                <li>
                  <a href="/about" className="text-[var(--color-muted)] hover:text-[var(--color-gold-400)] transition-colors">
                    About Us
                  </a>
                </li>
                <li>
                  <a href="/contact" className="text-[var(--color-muted)] hover:text-[var(--color-gold-400)] transition-colors">
                    Contact
                  </a>
                </li>
                <li>
                  <a href="/careers" className="text-[var(--color-muted)] hover:text-[var(--color-gold-400)] transition-colors">
                    Careers
                  </a>
                </li>
              </ul>
            </nav>

            <nav>
              <h3 className="font-semibold text-white mb-4 text-sm">Legal</h3>
              <ul className="space-y-2 text-sm">
                <li>
                  <a href="/privacy" className="text-[var(--color-muted)] hover:text-[var(--color-gold-400)] transition-colors">
                    Privacy Policy
                  </a>
                </li>
                <li>
                  <a href="/terms" className="text-[var(--color-muted)] hover:text-[var(--color-gold-400)] transition-colors">
                    Terms of Service
                  </a>
                </li>
                <li>
                  <a href="/cookies" className="text-[var(--color-muted)] hover:text-[var(--color-gold-400)] transition-colors">
                    Cookie Policy
                  </a>
                </li>
              </ul>
            </nav>
          </div>

          <div className="mt-12 pt-8 border-t border-[var(--color-border)] flex flex-col md:flex-row items-center justify-between gap-4">
            <p className="text-xs text-[var(--color-muted-light)]">
              © {new Date().getFullYear()} Business Sky. All rights reserved.
            </p>
            <p className="text-xs text-[var(--color-muted-light)]">
              Not an airline. We connect you with certified travel agents.
            </p>
          </div>
        </div>
      </footer>
    </div>
  );
}