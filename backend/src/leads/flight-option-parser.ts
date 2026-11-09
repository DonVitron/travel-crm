
import { BadRequestException } from '@nestjs/common';

export type FlightOptionAirport = {
  code: string;
  name: string | null;
  city: string | null;
};

export type FlightOptionBookingInfo = {
  cabin: string | null;
  bookingCode: string | null;
};

export type FlightOptionLeg = {
  origin: FlightOptionAirport;
  destination: FlightOptionAirport;
  departureAt: string;
  arrivalAt: string;
  durationMinutes: number;
  aircraft: string | null;
  layoverAfterMinutes: number | null;
  layoverAirport: string | null;
  nextDepartureAirport: string | null;
};

export type FlightOptionSegment = {
  marketingCarrier: {
    code: string;
    sourceName: string;
  };
  marketingFlightNumber: string;
  operatingCarrier: {
    code: string;
    sourceName: string;
  } | null;
  operatingFlightNumber: string | null;
  isCodeshare: boolean;
  operationalDisclosure: string | null;
  bookingInfos: FlightOptionBookingInfo[];
  legs: FlightOptionLeg[];
};

export type FlightOptionSlice = {
  origin: FlightOptionAirport;
  destination: FlightOptionAirport;
  warnings: string[];
  segments: FlightOptionSegment[];
};

export type ParsedFlightOption = {
  slices: FlightOptionSlice[];
};

type JsonRecord = Record<string, unknown>;

function isRecord(value: unknown): value is JsonRecord {
  return (
    typeof value === 'object' &&
    value !== null &&
    !Array.isArray(value)
  );
}

function getRecord(
  value: unknown,
  label: string,
): JsonRecord {
  if (!isRecord(value)) {
    throw new BadRequestException(`${label} must be an object.`);
  }

  return value;
}

function getArray(
  value: unknown,
  label: string,
): unknown[] {
  if (!Array.isArray(value)) {
    throw new BadRequestException(`${label} must be an array.`);
  }

  return value;
}

function optionalRecord(value: unknown): JsonRecord | null {
  return isRecord(value) ? value : null;
}

function optionalString(value: unknown): string | null {
  if (typeof value === 'string' && value.trim()) {
    return value.trim();
  }

  if (typeof value === 'number' && Number.isFinite(value)) {
    return String(value);
  }

  return null;
}

function requiredString(
  value: unknown,
  label: string,
): string {
  const result = optionalString(value);

  if (!result) {
    throw new BadRequestException(`${label} is required.`);
  }

  return result;
}

function parseAirport(
  value: unknown,
  label: string,
): FlightOptionAirport {
  const airport = getRecord(value, label);
  const cityObject = optionalRecord(airport.city);

  const code = requiredString(
    airport.code ?? airport.iataCode ?? airport.airportCode,
    `${label} code`,
  ).toUpperCase();

  if (!/^[A-Z0-9]{3}$/.test(code)) {
    throw new BadRequestException(
      `${label} code "${code}" is invalid. Expected a three-character airport code.`,
    );
  }

  return {
    code,
    name:
      optionalString(airport.name) ??
      optionalString(airport.shortName),
    city:
      optionalString(cityObject?.name) ??
      optionalString(airport.cityName),
  };
}

function parseCarrier(
  value: unknown,
  label: string,
): { code: string; sourceName: string } {
  const carrier = getRecord(value, label);

  const code = requiredString(
    carrier.code,
    `${label} code`,
  ).toUpperCase();

  if (!/^[A-Z0-9]{2,3}$/.test(code)) {
    throw new BadRequestException(
      `${label} code "${code}" is invalid.`,
    );
  }

  return {
    code,
    sourceName:
      optionalString(carrier.shortName) ??
      optionalString(carrier.name) ??
      code,
  };
}

function parseFlightNumber(
  value: unknown,
  label: string,
): string {
  return requiredString(value, label);
}

function parseTimestamp(
  value: unknown,
  label: string,
): string {
  const timestamp = requiredString(value, label);

  // Require an explicit timezone so elapsed-time calculations
  // are not affected by the server's local timezone.
  if (
    !/^\d{4}-\d{2}-\d{2}T\d{2}:\d{2}(?::\d{2}(?:\.\d+)?)?(?:Z|[+-]\d{2}:\d{2})$/i.test(
      timestamp,
    ) ||
    !Number.isFinite(Date.parse(timestamp))
  ) {
    throw new BadRequestException(
      `${label} must be a valid ISO date/time with a timezone, such as 2027-01-13T18:30:00-05:00.`,
    );
  }

  return timestamp;
}

function parseDuration(
  value: unknown,
  departureAt: string,
  arrivalAt: string,
  label: string,
): number {
  if (value !== undefined && value !== null && value !== '') {
    const duration =
      typeof value === 'number'
        ? value
        : Number(value);

    if (!Number.isFinite(duration) || duration < 0) {
      throw new BadRequestException(
        `${label} must be a non-negative number of minutes.`,
      );
    }

    return Math.round(duration);
  }

  const calculated =
    (Date.parse(arrivalAt) - Date.parse(departureAt)) / 60000;

  if (!Number.isFinite(calculated) || calculated < 0) {
    throw new BadRequestException(
      `${label} could not be calculated from the departure and arrival times.`,
    );
  }

  return Math.round(calculated);
}

function parseBookingInfos(
  value: unknown,
  label: string,
): FlightOptionBookingInfo[] {
  if (value === undefined || value === null) {
    return [];
  }

  const items = getArray(value, label);

  return items.map((item, index) => {
    const booking = getRecord(
      item,
      `${label}[${index}]`,
    );

    const cabinValue =
      optionalString(booking.cabin) ??
      optionalString(booking.cabinClass);

    return {
      cabin: cabinValue?.toUpperCase() ?? null,
      bookingCode:
        optionalString(booking.bookingCode) ??
        optionalString(booking.bookingClass) ??
        optionalString(booking.code),
    };
  });
}

function parseWarnings(value: unknown): string[] {
  if (value === undefined || value === null) {
    return [];
  }

  const values = Array.isArray(value) ? value : [value];

  return values
    .map((item) => optionalString(item))
    .filter((item): item is string => item !== null);
}

function parseLeg(
  value: unknown,
  label: string,
): FlightOptionLeg {
  const leg = getRecord(value, label);

  const origin = parseAirport(
    leg.origin,
    `${label} origin`,
  );

  const destination = parseAirport(
    leg.destination,
    `${label} destination`,
  );

  const departureAt = parseTimestamp(
    leg.departure,
    `${label} departure`,
  );

  const arrivalAt = parseTimestamp(
    leg.arrival,
    `${label} arrival`,
  );

  const aircraftObject = optionalRecord(leg.aircraft);

  return {
    origin,
    destination,
    departureAt,
    arrivalAt,
    durationMinutes: parseDuration(
      leg.duration,
      departureAt,
      arrivalAt,
      `${label} duration`,
    ),
    aircraft:
      optionalString(aircraftObject?.shortName) ??
      optionalString(aircraftObject?.name) ??
      optionalString(leg.aircraft),
    layoverAfterMinutes: null,
    layoverAirport: null,
    nextDepartureAirport: null,
  };
}

function parseSegment(
  value: unknown,
  label: string,
): FlightOptionSegment {
  const segment = getRecord(value, label);

  const carrier = parseCarrier(
    segment.carrier,
    `${label} marketing carrier`,
  );

  const flight = getRecord(
    segment.flight,
    `${label} flight`,
  );

  const operationalFlight = optionalRecord(
    segment.operationalFlight,
  );

  const operatingCarrier = operationalFlight?.carrier
    ? parseCarrier(
        operationalFlight.carrier,
        `${label} operating carrier`,
      )
    : null;

  const operatingFlightObject = optionalRecord(
    operationalFlight?.flight,
  );

  const operatingFlightNumber =
    optionalString(operationalFlight?.number) ??
    optionalString(operatingFlightObject?.number);

  const legs = getArray(
    segment.legs,
    `${label} legs`,
  );

  if (legs.length === 0) {
    throw new BadRequestException(
      `${label} must contain at least one flight leg.`,
    );
  }

  return {
    marketingCarrier: carrier,
    marketingFlightNumber: parseFlightNumber(
      flight.number,
      `${label} flight number`,
    ),
    operatingCarrier,
    operatingFlightNumber,
    isCodeshare:
      segment.codeshare === true ||
      operatingCarrier !== null ||
      operatingFlightNumber !== null,
    operationalDisclosure: optionalString(
      segment.ext &&
        isRecord(segment.ext)
        ? segment.ext.operationalDisclosure
        : null,
    ),
    bookingInfos: parseBookingInfos(
      segment.bookingInfos,
      `${label} bookingInfos`,
    ),
    legs: legs.map((leg, index) =>
      parseLeg(leg, `${label} leg ${index + 1}`),
    ),
  };
}

function calculateLayovers(
  segments: FlightOptionSegment[],
): void {
  const allLegs = segments.flatMap(
    (segment) => segment.legs,
  );

  for (let index = 0; index < allLegs.length - 1; index += 1) {
    const current = allLegs[index];
    const next = allLegs[index + 1];

    const layoverMinutes =
      (Date.parse(next.departureAt) -
        Date.parse(current.arrivalAt)) /
      60000;

    if (!Number.isFinite(layoverMinutes) || layoverMinutes < 0) {
      throw new BadRequestException(
        `The departure of the next flight must not be earlier than the arrival of the previous flight. Check the connection after ${current.destination.code}.`,
      );
    }

    current.layoverAfterMinutes = Math.round(layoverMinutes);
    current.layoverAirport = current.destination.code;
    current.nextDepartureAirport = next.origin.code;
  }
}

export function parseFlightOptionJson(
  jsonText: unknown,
): ParsedFlightOption {
  if (typeof jsonText !== 'string' || !jsonText.trim()) {
    throw new BadRequestException(
      'Flight itinerary JSON is required.',
    );
  }

  if (jsonText.length > 1_000_000) {
    throw new BadRequestException(
      'Flight itinerary JSON is too large. The maximum size is 1 MB.',
    );
  }

  let parsed: unknown;

  try {
    parsed = JSON.parse(jsonText);
  } catch {
    throw new BadRequestException(
      'The JSON is invalid. Check for missing commas, quotation marks, or brackets.',
    );
  }

  const root = getRecord(parsed, 'JSON root');
  const itinerary = getRecord(
    root.itinerary,
    'itinerary',
  );

  const slices = getArray(
    itinerary.slices,
    'itinerary.slices',
  );

  if (slices.length === 0) {
    throw new BadRequestException(
      'The itinerary must contain at least one slice.',
    );
  }

  const normalizedSlices = slices.map(
    (sliceValue, sliceIndex): FlightOptionSlice => {
      const label = `Slice ${sliceIndex + 1}`;
      const slice = getRecord(sliceValue, label);

      const segmentValues = getArray(
        slice.segments,
        `${label} segments`,
      );

      if (segmentValues.length === 0) {
        throw new BadRequestException(
          `${label} must contain at least one flight segment.`,
        );
      }

      const segments = segmentValues.map(
        (segment, segmentIndex) =>
          parseSegment(
            segment,
            `${label}, segment ${segmentIndex + 1}`,
          ),
      );

      const firstSegment = getRecord(
        segmentValues[0],
        `${label}, first segment`,
      );

      const lastSegment = getRecord(
        segmentValues[segmentValues.length - 1],
        `${label}, last segment`,
      );

      const origin = parseAirport(
        slice.origin ?? firstSegment.origin,
        `${label} origin`,
      );

      const destination = parseAirport(
        slice.destination ?? lastSegment.destination,
        `${label} destination`,
      );

      const ext = optionalRecord(slice.ext);

      const warnings = parseWarnings(
        ext?.warnings ?? slice.warnings,
      );

      calculateLayovers(segments);

      return {
        origin,
        destination,
        warnings,
        segments,
      };
    },
  );

  return {
    slices: normalizedSlices,
  };
}
