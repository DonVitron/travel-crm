import { BadRequestException } from '@nestjs/common';

export type FlightLocationType = 'city' | 'airport';

export type LeadFlightSegment = {
  originType: FlightLocationType;
  originCode: string;
  originName: string;
  destinationType: FlightLocationType;
  destinationCode: string;
  destinationName: string;
  departureDate: string;
};

export type LeadFlightDetails = {
  adults: number;
  children: number;
  infants: number;
  cabinClass: 'economy' | 'premium_economy' | 'business' | 'first_class';
  segments: LeadFlightSegment[];
};

export type LeadFieldsBody = {
  customerName?: unknown;
  customerEmail?: unknown;
  customerPhone?: unknown;
  notes?: unknown;
  assignedAgentId?: unknown;
  flightDetails?: unknown;
};

export type LeadFields = {
  customerName: string;
  customerEmail: string | null;
  customerPhone: string | null;
  notes: string | null;
  flightDetails?: LeadFlightDetails;
};

const EMAIL_PATTERN = /^[^\s@]+@[^\s@]+\.[^\s@]+$/;

const CABIN_CLASSES = [
  'economy',
  'premium_economy',
  'business',
  'first_class',
] as const;

function optionalString(value: unknown): string | null | undefined {
  if (value === undefined || value === null || value === '') {
    return null;
  }

  return typeof value === 'string' ? value.trim() : undefined;
}

function parsePassengerCount(
  value: unknown,
  field: string,
  defaultValue: number,
): number {
  const count = value === undefined ? defaultValue : value;

  if (
    typeof count !== 'number' ||
    !Number.isSafeInteger(count) ||
    count < 0 ||
    count > 999
  ) {
    throw new BadRequestException(
      `${field} must be a whole number between 0 and 999.`,
    );
  }

  return count;
}

function isValidDate(value: string): boolean {
  if (!/^\d{4}-\d{2}-\d{2}$/.test(value)) {
    return false;
  }

  const date = new Date(`${value}T00:00:00.000Z`);

  return (
    !Number.isNaN(date.getTime()) &&
    date.toISOString().slice(0, 10) === value
  );
}

function parseFlightLocation(
  value: unknown,
  field: string,
): {
  type: FlightLocationType;
  code: string;
  name: string;
} {
  if (!value || typeof value !== 'object' || Array.isArray(value)) {
    throw new BadRequestException(`${field} is invalid.`);
  }

  const input = value as Record<string, unknown>;

  if (input.type !== 'city' && input.type !== 'airport') {
    throw new BadRequestException(
      `${field} must be a city or airport.`,
    );
  }

  const code =
    typeof input.code === 'string' ? input.code.trim().toUpperCase() : '';

  const name =
    typeof input.name === 'string' ? input.name.trim() : '';

  if (!/^[A-Z]{3}$/.test(code)) {
    throw new BadRequestException(
      `${field} must have a valid three-letter IATA code.`,
    );
  }

  if (!name || name.length > 160) {
    throw new BadRequestException(
      `${field} name is required and must be at most 160 characters.`,
    );
  }

  return {
    type: input.type,
    code,
    name,
  };
}

function parseFlightDetails(value: unknown): LeadFlightDetails | undefined {
  if (value === undefined || value === null) {
    return undefined;
  }

  if (typeof value !== 'object' || Array.isArray(value)) {
    throw new BadRequestException('Flight details are invalid.');
  }

  const input = value as Record<string, unknown>;

  const adults = parsePassengerCount(input.adults, 'Adults', 1);
  const children = parsePassengerCount(input.children, 'Children', 0);
  const infants = parsePassengerCount(input.infants, 'Infants', 0);

  if (adults < 1) {
    throw new BadRequestException(
      'At least one adult passenger is required.',
    );
  }

  if (
    typeof input.cabinClass !== 'string' ||
    !CABIN_CLASSES.includes(
      input.cabinClass as (typeof CABIN_CLASSES)[number],
    )
  ) {
    throw new BadRequestException('Please select a valid cabin class.');
  }

  if (!Array.isArray(input.segments) || input.segments.length < 1) {
    throw new BadRequestException(
      'At least one flight segment is required.',
    );
  }

  const segments = input.segments.map((segment, index) => {
    if (
      !segment ||
      typeof segment !== 'object' ||
      Array.isArray(segment)
    ) {
      throw new BadRequestException(
        `Flight segment ${index + 1} is invalid.`,
      );
    }

    const item = segment as Record<string, unknown>;

    const origin = parseFlightLocation(
      {
        type: item.originType,
        code: item.originCode,
        name: item.originName,
      },
      `Segment ${index + 1} departure`,
    );

    const destination = parseFlightLocation(
      {
        type: item.destinationType,
        code: item.destinationCode,
        name: item.destinationName,
      },
      `Segment ${index + 1} destination`,
    );

    if (
      origin.type === destination.type &&
      origin.code === destination.code
    ) {
      throw new BadRequestException(
        `Segment ${index + 1} cannot have the same departure and destination.`,
      );
    }

    const departureDate =
      typeof item.departureDate === 'string'
        ? item.departureDate.trim()
        : '';

    if (!isValidDate(departureDate)) {
      throw new BadRequestException(
        `Segment ${index + 1} must have a valid departure date.`,
      );
    }

    return {
      originType: origin.type,
      originCode: origin.code,
      originName: origin.name,
      destinationType: destination.type,
      destinationCode: destination.code,
      destinationName: destination.name,
      departureDate,
    };
  });

  return {
    adults,
    children,
    infants,
    cabinClass: input.cabinClass as LeadFlightDetails['cabinClass'],
    segments,
  };
}

/**
 * Validates customer fields and optional flight details shared by
 * Lead creation and Lead detail updates.
 */
export function parseLeadFields(body: LeadFieldsBody | undefined): LeadFields {
  const input = body ?? {};

  const customerName =
    typeof input.customerName === 'string'
      ? input.customerName.trim()
      : '';

  if (!customerName || customerName.length > 160) {
    throw new BadRequestException(
      'Customer name is required and must be at most 160 characters.',
    );
  }

  const rawEmail = optionalString(input.customerEmail);

  const customerEmail =
    typeof rawEmail === 'string' ? rawEmail.toLowerCase() : rawEmail;

  if (
    customerEmail === undefined ||
    (customerEmail !== null &&
      (customerEmail.length > 254 || !EMAIL_PATTERN.test(customerEmail)))
  ) {
    throw new BadRequestException('Please provide a valid email address.');
  }

  const customerPhone = optionalString(input.customerPhone);

  if (
    customerPhone === undefined ||
    (customerPhone !== null && customerPhone.length > 40)
  ) {
    throw new BadRequestException(
      'Phone number must be at most 40 characters.',
    );
  }

  const notes = optionalString(input.notes);

  if (notes === undefined || (notes !== null && notes.length > 5000)) {
    throw new BadRequestException(
      'Notes must be text no longer than 5000 characters.',
    );
  }

  const flightDetails = parseFlightDetails(input.flightDetails);

  return {
    customerName,
    customerEmail,
    customerPhone,
    notes,
    ...(flightDetails ? { flightDetails } : {}),
  };
}

export function parseLeadFlightDetails(
  value: unknown,
): LeadFlightDetails | null {
  if (value === null) {
    return null;
  }

  if (
    value !== null &&
    typeof value === 'object' &&
    !Array.isArray(value)
  ) {
    const input = value as Record<string, unknown>;

    if (Array.isArray(input.segments) && input.segments.length === 0) {
      return null;
    }
  }

  const parsed = parseLeadFields({
    customerName: 'Flight details update',
    flightDetails: value,
  });

  return parsed.flightDetails ?? null;
}