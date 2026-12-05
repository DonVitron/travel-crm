/**
 * Airport data extracted from CRM's FlightLocationPicker
 * Source: OurAirports / OpenFlights dataset
 * This is a trimmed version for the website - full dataset in CRM
 */

export interface AirportRecord {
  iata?: string;
  name?: string;
  municipality?: string;
  served_city?: string;
  country?: string;
  city_code?: string;
}

/**
 * Major airports for the flight request form autocomplete
 * In production, this would be loaded from a JSON file or API
 */
export const majorAirports: AirportRecord[] = [
  // US Major Hubs
  { iata: "JFK", name: "John F. Kennedy International Airport", municipality: "New York", served_city: "New York", country: "United States", city_code: "NYC" },
  { iata: "LAX", name: "Los Angeles International Airport", municipality: "Los Angeles", served_city: "Los Angeles", country: "United States", city_code: "LAX" },
  { iata: "ORD", name: "O'Hare International Airport", municipality: "Chicago", served_city: "Chicago", country: "United States", city_code: "CHI" },
  { iata: "ATL", name: "Hartsfield-Jackson Atlanta International Airport", municipality: "Atlanta", served_city: "Atlanta", country: "United States", city_code: "ATL" },
  { iata: "DFW", name: "Dallas/Fort Worth International Airport", municipality: "Dallas-Fort Worth", served_city: "Dallas", country: "United States", city_code: "DFW" },
  { iata: "DEN", name: "Denver International Airport", municipality: "Denver", served_city: "Denver", country: "United States", city_code: "DEN" },
  { iata: "SFO", name: "San Francisco International Airport", municipality: "San Francisco", served_city: "San Francisco", country: "United States", city_code: "SFO" },
  { iata: "SEA", name: "Seattle-Tacoma International Airport", municipality: "Seattle", served_city: "Seattle", country: "United States", city_code: "SEA" },
  { iata: "LAS", name: "Harry Reid International Airport", municipality: "Las Vegas", served_city: "Las Vegas", country: "United States", city_code: "LAS" },
  { iata: "MCO", name: "Orlando International Airport", municipality: "Orlando", served_city: "Orlando", country: "United States", city_code: "MCO" },
  { iata: "MIA", name: "Miami International Airport", municipality: "Miami", served_city: "Miami", country: "United States", city_code: "MIA" },
  { iata: "PHX", name: "Phoenix Sky Harbor International Airport", municipality: "Phoenix", served_city: "Phoenix", country: "United States", city_code: "PHX" },
  { iata: "IAH", name: "George Bush Intercontinental Airport", municipality: "Houston", served_city: "Houston", country: "United States", city_code: "IAH" },
  { iata: "BOS", name: "Logan International Airport", municipality: "Boston", served_city: "Boston", country: "United States", city_code: "BOS" },
  { iata: "EWR", name: "Newark Liberty International Airport", municipality: "Newark", served_city: "New York", country: "United States", city_code: "NYC" },
  { iata: "FLL", name: "Fort Lauderdale-Hollywood International Airport", municipality: "Fort Lauderdale", served_city: "Fort Lauderdale", country: "United States", city_code: "FLL" },
  { iata: "SAN", name: "San Diego International Airport", municipality: "San Diego", served_city: "San Diego", country: "United States", city_code: "SAN" },
  { iata: "TPA", name: "Tampa International Airport", municipality: "Tampa", served_city: "Tampa", country: "United States", city_code: "TPA" },
  { iata: "PDX", name: "Portland International Airport", municipality: "Portland", served_city: "Portland", country: "United States", city_code: "PDX" },
  { iata: "HNL", name: "Daniel K. Inouye International Airport", municipality: "Honolulu", served_city: "Honolulu", country: "United States", city_code: "HNL" },

  // Canada
  { iata: "YYZ", name: "Toronto Pearson International Airport", municipality: "Toronto", served_city: "Toronto", country: "Canada", city_code: "YTO" },
  { iata: "YVR", name: "Vancouver International Airport", municipality: "Vancouver", served_city: "Vancouver", country: "Canada", city_code: "YVR" },
  { iata: "YUL", name: "Montréal-Pierre Elliott Trudeau International Airport", municipality: "Montreal", served_city: "Montreal", country: "Canada", city_code: "YMQ" },
  { iata: "YYC", name: "Calgary International Airport", municipality: "Calgary", served_city: "Calgary", country: "Canada", city_code: "YYC" },

  // Europe
  { iata: "LHR", name: "London Heathrow Airport", municipality: "London", served_city: "London", country: "United Kingdom", city_code: "LON" },
  { iata: "LGW", name: "London Gatwick Airport", municipality: "London", served_city: "London", country: "United Kingdom", city_code: "LON" },
  { iata: "CDG", name: "Charles de Gaulle Airport", municipality: "Paris", served_city: "Paris", country: "France", city_code: "PAR" },
  { iata: "ORY", name: "Orly Airport", municipality: "Paris", served_city: "Paris", country: "France", city_code: "PAR" },
  { iata: "AMS", name: "Amsterdam Airport Schiphol", municipality: "Amsterdam", served_city: "Amsterdam", country: "Netherlands", city_code: "AMS" },
  { iata: "FRA", name: "Frankfurt Airport", municipality: "Frankfurt", served_city: "Frankfurt", country: "Germany", city_code: "FRA" },
  { iata: "MUC", name: "Munich Airport", municipality: "Munich", served_city: "Munich", country: "Germany", city_code: "MUC" },
  { iata: "MAD", name: "Adolfo Suárez Madrid–Barajas Airport", municipality: "Madrid", served_city: "Madrid", country: "Spain", city_code: "MAD" },
  { iata: "BCN", name: "Barcelona–El Prat Airport", municipality: "Barcelona", served_city: "Barcelona", country: "Spain", city_code: "BCN" },
  { iata: "FCO", name: "Leonardo da Vinci–Fiumicino Airport", municipality: "Rome", served_city: "Rome", country: "Italy", city_code: "ROM" },
  { iata: "MXP", name: "Milan Malpensa Airport", municipality: "Milan", served_city: "Milan", country: "Italy", city_code: "MIL" },
  { iata: "ZRH", name: "Zurich Airport", municipality: "Zurich", served_city: "Zurich", country: "Switzerland", city_code: "ZRH" },
  { iata: "VIE", name: "Vienna International Airport", municipality: "Vienna", served_city: "Vienna", country: "Austria", city_code: "VIE" },
  { iata: "CPH", name: "Copenhagen Airport", municipality: "Copenhagen", served_city: "Copenhagen", country: "Denmark", city_code: "CPH" },
  { iata: "ARN", name: "Stockholm Arlanda Airport", municipality: "Stockholm", served_city: "Stockholm", country: "Sweden", city_code: "STO" },
  { iata: "OSL", name: "Oslo Airport", municipality: "Oslo", served_city: "Oslo", country: "Norway", city_code: "OSL" },
  { iata: "HEL", name: "Helsinki-Vantaa Airport", municipality: "Helsinki", served_city: "Helsinki", country: "Finland", city_code: "HEL" },
  { iata: "WAW", name: "Warsaw Chopin Airport", municipality: "Warsaw", served_city: "Warsaw", country: "Poland", city_code: "WAW" },
  { iata: "DUB", name: "Dublin Airport", municipality: "Dublin", served_city: "Dublin", country: "Ireland", city_code: "DUB" },
  { iata: "BRU", name: "Brussels Airport", municipality: "Brussels", served_city: "Brussels", country: "Belgium", city_code: "BRU" },
  { iata: "LIS", name: "Lisbon Airport", municipality: "Lisbon", served_city: "Lisbon", country: "Portugal", city_code: "LIS" },

  // Middle East
  { iata: "DXB", name: "Dubai International Airport", municipality: "Dubai", served_city: "Dubai", country: "United Arab Emirates", city_code: "DXB" },
  { iata: "AUH", name: "Abu Dhabi International Airport", municipality: "Abu Dhabi", served_city: "Abu Dhabi", country: "United Arab Emirates", city_code: "AUH" },
  { iata: "DOH", name: "Hamad International Airport", municipality: "Doha", served_city: "Doha", country: "Qatar", city_code: "DOH" },
  { iata: "RUH", name: "King Khalid International Airport", municipality: "Riyadh", served_city: "Riyadh", country: "Saudi Arabia", city_code: "RUH" },
  { iata: "JED", name: "King Abdulaziz International Airport", municipality: "Jeddah", served_city: "Jeddah", country: "Saudi Arabia", city_code: "JED" },
  { iata: "TLV", name: "Ben Gurion Airport", municipality: "Tel Aviv", served_city: "Tel Aviv", country: "Israel", city_code: "TLV" },
  { iata: "IST", name: "Istanbul Airport", municipality: "Istanbul", served_city: "Istanbul", country: "Turkey", city_code: "IST" },

  // Asia Pacific
  { iata: "SIN", name: "Singapore Changi Airport", municipality: "Singapore", served_city: "Singapore", country: "Singapore", city_code: "SIN" },
  { iata: "HKG", name: "Hong Kong International Airport", municipality: "Hong Kong", served_city: "Hong Kong", country: "Hong Kong", city_code: "HKG" },
  { iata: "NRT", name: "Narita International Airport", municipality: "Tokyo", served_city: "Tokyo", country: "Japan", city_code: "TYO" },
  { iata: "HND", name: "Haneda Airport", municipality: "Tokyo", served_city: "Tokyo", country: "Japan", city_code: "TYO" },
  { iata: "ICN", name: "Incheon International Airport", municipality: "Seoul", served_city: "Seoul", country: "South Korea", city_code: "SEL" },
  { iata: "BKK", name: "Suvarnabhumi Airport", municipality: "Bangkok", served_city: "Bangkok", country: "Thailand", city_code: "BKK" },
  { iata: "KUL", name: "Kuala Lumpur International Airport", municipality: "Kuala Lumpur", served_city: "Kuala Lumpur", country: "Malaysia", city_code: "KUL" },
  { iata: "CGK", name: "Soekarno-Hatta International Airport", municipality: "Jakarta", served_city: "Jakarta", country: "Indonesia", city_code: "JKT" },
  { iata: "SYD", name: "Sydney Kingsford Smith Airport", municipality: "Sydney", served_city: "Sydney", country: "Australia", city_code: "SYD" },
  { iata: "MEL", name: "Melbourne Airport", municipality: "Melbourne", served_city: "Melbourne", country: "Australia", city_code: "MEL" },
  { iata: "AKL", name: "Auckland Airport", municipality: "Auckland", served_city: "Auckland", country: "New Zealand", city_code: "AKL" },
  { iata: "PEK", name: "Beijing Capital International Airport", municipality: "Beijing", served_city: "Beijing", country: "China", city_code: "BJS" },
  { iata: "PVG", name: "Shanghai Pudong International Airport", municipality: "Shanghai", served_city: "Shanghai", country: "China", city_code: "SHA" },
  { iata: "CAN", name: "Guangzhou Baiyun International Airport", municipality: "Guangzhou", served_city: "Guangzhou", country: "China", city_code: "CAN" },
  { iata: "DEL", name: "Indira Gandhi International Airport", municipality: "Delhi", served_city: "Delhi", country: "India", city_code: "DEL" },
  { iata: "BOM", name: "Chhatrapati Shivaji Maharaj International Airport", municipality: "Mumbai", served_city: "Mumbai", country: "India", city_code: "BOM" },
];

/**
 * Build location options for autocomplete (reused from CRM)
 * Creates both airport and city entries
 */
export interface FlightLocation {
  type: "city" | "airport";
  code: string;
  name: string;
}

export interface LocationOption extends FlightLocation {
  label: string;
  searchText: string;
}

export function buildLocationOptions(airportRecords: AirportRecord[]): LocationOption[] {
  const options: LocationOption[] = [];
  const cityMap = new Map<string, LocationOption>();

  for (const airport of airportRecords) {
    const iata = airport.iata?.trim().toUpperCase();

    if (iata && /^[A-Z]{3}$/.test(iata) && airport.name) {
      const city = airport.served_city || airport.municipality || "";
      const name = airport.name.trim();

      options.push({
        type: "airport",
        code: iata,
        name,
        label: `${name} (${iata})`,
        searchText: [
          name,
          iata,
          city,
          airport.municipality,
          airport.country,
        ]
          .filter(Boolean)
          .join(" ")
          .toLowerCase(),
      });
    }

    const cityCode = airport.city_code?.trim().toUpperCase();
    const cityName = (airport.served_city || airport.municipality || "").trim();

    if (cityCode && /^[A-Z]{3}$/.test(cityCode) && cityName && !cityMap.has(cityCode)) {
      cityMap.set(cityCode, {
        type: "city",
        code: cityCode,
        name: cityName,
        label: `${cityName} (${cityCode})`,
        searchText: [
          cityName,
          cityCode,
          airport.country,
          airport.municipality,
        ]
          .filter(Boolean)
          .join(" ")
          .toLowerCase(),
      });
    }
  }

  return [...cityMap.values(), ...options];
}

/**
 * Pre-built location options for the website
 */
export const locationOptions = buildLocationOptions(majorAirports);

/**
 * Search locations by query
 */
export function searchLocations(query: string, limit = 10): LocationOption[] {
  const q = query.trim().toLowerCase();
  if (!q) return [];

  return locationOptions
    .filter((option) => option.searchText.includes(q))
    .slice(0, limit);
}

/**
 * Get location by code
 */
export function getLocationByCode(code: string): LocationOption | undefined {
  const upperCode = code.toUpperCase();
  return locationOptions.find((opt) => opt.code === upperCode);
}

/**
 * Popular routes for quick selection
 */
export const popularRoutes = [
  { from: "NYC", to: "LON", label: "New York → London" },
  { from: "LAX", to: "JFK", label: "Los Angeles → New York" },
  { from: "SFO", to: "LAX", label: "San Francisco → Los Angeles" },
  { from: "ORD", to: "LAX", label: "Chicago → Los Angeles" },
  { from: "ATL", to: "LAX", label: "Atlanta → Los Angeles" },
  { from: "DFW", to: "LAX", label: "Dallas → Los Angeles" },
  { from: "JFK", to: "LAX", label: "New York → Los Angeles" },
  { from: "LHR", to: "JFK", label: "London → New York" },
  { from: "CDG", to: "JFK", label: "Paris → New York" },
  { from: "DXB", to: "LHR", label: "Dubai → London" },
  { from: "SIN", to: "SYD", label: "Singapore → Sydney" },
  { from: "NRT", to: "HNL", label: "Tokyo → Honolulu" },
] as const;