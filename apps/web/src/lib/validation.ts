/**
 * Zod validation schemas matching CRM backend LeadFieldsBody exactly
 * Source: apps/crm-backend/src/leads/lead-fields.ts
 */
import { z } from "zod";

/**
 * Flight location schema (matches backend FlightLocationType with code and name)
 */
export const flightLocationSchema = z.object({
  type: z.enum(["city", "airport"]),
  code: z.string().min(3, "Code must be 3 characters").max(3, "Code must be 3 characters").toUpperCase(),
  name: z.string().min(1, "Name is required").max(160, "Name too long"),
});

export type FlightLocation = z.infer<typeof flightLocationSchema>;

/**
 * Flight segment schema (matches LeadFlightSegment from backend exactly)
 * Backend expects: originType, originCode, originName, destinationType, destinationCode, destinationName, departureDate
 */
export const flightSegmentSchema = z.object({
  originType: z.enum(["city", "airport"]),
  originCode: z.string().min(3, "Origin code must be 3 characters").max(3, "Origin code must be 3 characters").toUpperCase(),
  originName: z.string().min(1, "Origin name is required").max(160, "Origin name too long"),
  destinationType: z.enum(["city", "airport"]),
  destinationCode: z.string().min(3, "Destination code must be 3 characters").max(3, "Destination code must be 3 characters").toUpperCase(),
  destinationName: z.string().min(1, "Destination name is required").max(160, "Destination name too long"),
  departureDate: z.string().regex(/^\d{4}-\d{2}-\d{2}$/, "Departure date must be YYYY-MM-DD"),
});

export type FlightSegment = z.infer<typeof flightSegmentSchema>;

/**
 * Flight details schema (matches LeadFlightDetails from backend exactly)
 * Backend expects: adults, children, infants, cabinClass, segments
 * No travelType (inferred from segment count), no preferredAirlines, avoidAirlines, maxStops, flexibleDates, dateFlexibilityDays
 */
export const flightDetailsSchema = z.object({
  cabinClass: z.enum(["economy", "premium_economy", "business", "first_class"]),
  segments: z.array(flightSegmentSchema).min(1, "At least one flight segment is required").max(6, "Maximum 6 segments allowed"),
  adults: z.number().int().min(1, "At least 1 adult required").max(9, "Maximum 9 adults"),
  children: z.number().int().min(0).max(8).default(0),
  infants: z.number().int().min(0).max(8).default(0),
  notes: z.string().max(2000).optional().nullable(),
});

export type FlightDetails = z.infer<typeof flightDetailsSchema>;

/**
 * Lead fields body schema (matches LeadFieldsBody from backend exactly)
 * Backend expects: customerName, customerEmail, customerPhone, notes, flightDetails
 * Source is fixed to "website" in the public intake endpoint
 */
export const leadFieldsBodySchema = z.object({
  // Contact info (required for website leads) - field names match backend exactly
  customerName: z.string().min(1, "Name is required").max(120, "Name too long"),
  customerEmail: z.string().email("Invalid email address").max(255),
  customerPhone: z.string().min(7, "Phone number too short").max(30, "Phone number too long").optional().nullable(),

  // Flight details
  flightDetails: flightDetailsSchema,

  // Optional fields
  notes: z.string().max(5000).optional().nullable(),
});

export type LeadFieldsBody = z.infer<typeof leadFieldsBodySchema>;

/**
 * Public intake request schema (what the website sends to CRM backend)
 * Includes idempotency key for duplicate prevention
 * Also includes source="website" as required by backend
 */
export const publicIntakeRequestSchema = leadFieldsBodySchema.extend({
  idempotencyKey: z.string().min(1, "Idempotency key is required").max(64),
  source: z.literal("website"),
});

export type PublicIntakeRequest = z.infer<typeof publicIntakeRequestSchema>;

/**
 * Response schema from public intake endpoint
 */
export const publicIntakeResponseSchema = z.object({
  success: z.boolean(),
  leadId: z.number().optional(),
  leadReference: z.string().optional(),
  message: z.string().optional(),
  error: z.string().optional(),
});

export type PublicIntakeResponse = z.infer<typeof publicIntakeResponseSchema>;

/**
 * Contact method options for UI
 */
export const contactMethodOptions = [
  { value: "email", label: "Email" },
  { value: "phone", label: "Phone" },
  { value: "whatsapp", label: "WhatsApp" },
  { value: "any", label: "Any" },
] as const;

/**
 * Cabin class options for UI
 */
export const cabinClassOptions = [
  { value: "economy", label: "Economy" },
  { value: "premium_economy", label: "Premium Economy" },
  { value: "business", label: "Business" },
  { value: "first_class", label: "First Class" },
] as const;

/**
 * Travel type options for UI
 */
export const travelTypeOptions = [
  { value: "round_trip", label: "Round Trip" },
  { value: "one_way", label: "One Way" },
  { value: "multi_city", label: "Multi-City" },
] as const;