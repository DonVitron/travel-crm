/**
 * API client for CRM backend public intake endpoint
 */

const API_BASE = process.env.NEXT_PUBLIC_CRM_API_URL || "http://localhost:3001";
const INTAKE_ENDPOINT = "/leads/public";

export interface ApiError extends Error {
  status?: number;
  code?: string;
  details?: unknown;
}

/**
 * Generate a unique idempotency key for duplicate prevention
 * Format: web-{timestamp}-{random}
 */
export function generateIdempotencyKey(): string {
  const timestamp = Date.now().toString(36);
  const random = Math.random().toString(36).substring(2, 10);
  return `web-${timestamp}-${random}`;
}

/**
 * Submit flight request to CRM backend
 * Schema matches backend LeadFieldsBody exactly
 */
export async function submitFlightRequest(
  data: {
    customerName: string;
    customerEmail: string;
    customerPhone?: string | null;
    flightDetails: {
      cabinClass: "economy" | "premium_economy" | "business" | "first_class";
      segments: Array<{
        originType: "city" | "airport";
        originCode: string;
        originName: string;
        destinationType: "city" | "airport";
        destinationCode: string;
        destinationName: string;
        departureDate: string;
      }>;
      adults: number;
      children: number;
      infants: number;
      notes?: string | null;
    };
    notes?: string | null;
  },
  idempotencyKey?: string
): Promise<{
  success: boolean;
  leadId?: number;
  leadReference?: string;
  message?: string;
  error?: string;
}> {
  const key = idempotencyKey || generateIdempotencyKey();

  const payload = {
    ...data,
    source: "website" as const,
    idempotencyKey: key,
  };

  try {
    const apiKey = process.env.NEXT_PUBLIC_INTAKE_API_KEY || "";
    console.log('[submitFlightRequest] API_BASE:', API_BASE);
    console.log('[submitFlightRequest] INTAKE_ENDPOINT:', INTAKE_ENDPOINT);
    console.log('[submitFlightRequest] Sending X-Api-Key:', apiKey.substring(0, 10) + '...');

    const response = await fetch(`${API_BASE}${INTAKE_ENDPOINT}`, {
      method: "POST",
      headers: {
        "Content-Type": "application/json",
        "X-Api-Key": apiKey,
        "Idempotency-Key": key,
      },
      body: JSON.stringify(payload),
    });

    const result = await response.json();

    if (!response.ok) {
      return {
        success: false,
        error: result.error || `Request failed with status ${response.status}`,
      };
    }

    return result;
  } catch (error) {
    console.error("Flight request submission error:", error);
    return {
      success: false,
      error: error instanceof Error ? error.message : "Network error. Please try again.",
    };
  }
}

/**
 * Check if the CRM backend is reachable
 */
export async function checkApiHealth(): Promise<boolean> {
  try {
    const response = await fetch(`${API_BASE}/health`, {
      method: "GET",
      signal: AbortSignal.timeout(5000),
    });
    return response.ok;
  } catch {
    return false;
  }
}