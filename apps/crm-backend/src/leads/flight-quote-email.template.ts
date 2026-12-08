import type { ParsedFlightOption, FlightOptionSegment, FlightOptionLeg } from './flight-option-parser.js';

export type BrandingSettings = {
  companyName: string;
  tagline: string;
  address: string;
  primaryColor: string;
  secondaryColor: string;
  emailSignature: string;
};

export type QuoteTemplateSettings = {
  headerText: string;
  footerText: string;
  disclaimer: string;
};

export type LogoSettings = {
  url: string;
  altText: string;
};

export type QuoteEmailData = {
  customerName: string | null;
  agentName: string | null;
  agentEmail: string | null;
  agentPhone: string | null;
  itinerary: ParsedFlightOption;
  adultSellingPrice: number | string;
  currency: string;
  leadId: string;
  branding: BrandingSettings;
  quoteTemplate: QuoteTemplateSettings;
  logo: LogoSettings;
};

export type QuoteEmailResult = {
  html: string;
  text: string;
};

const escapeHtml = (value: unknown): string =>
  String(value ?? '').replace(/[&<>"']+/g, (character) => {
    const entities: Record<string, string> = {
      '&': '&',
      '<': '<',
      '>': '>',
      '"': '"',
    };
    return entities[character];
  });

const formatDuration = (minutes: number): string => {
  const hours = Math.floor(minutes / 60);
  const remainingMinutes = minutes % 60;
  return hours ? `${hours}h ${remainingMinutes}m` : `${remainingMinutes}m`;
};

const formatAddress = (address: string): string => {
  if (!address.trim()) return '';
  return address
    .split('\n')
    .map((line) => escapeHtml(line.trim()))
    .filter(Boolean)
    .join('<br>');
};

const formatDateTime = (isoString: string): { date: string; time: string } => {
  const dateObj = new Date(isoString);
  const day = dateObj.toLocaleDateString('en-US', { weekday: 'short', month: 'short', day: 'numeric' });
  const time = dateObj.toLocaleTimeString('en-US', { hour: 'numeric', minute: '2-digit', hour12: true });
  return { date: day, time };
};

const getAirlineColor = (code: string): string => {
  const colors: Record<string, string> = {
    UA: '#0033A0', // United - blue
    AA: '#154C7E', // American - blue
    DL: '#E31837', // Delta - red
    LX: '#CC0000', // Swiss - red
    ET: '#006B3F', // Ethiopian - green
    LH: '#1C1E2E', // Lufthansa - dark
    BA: '#012169', // British Airways - dark blue
    AF: '#004B87', // Air France - blue
    KL: '#003399', // KLM - blue
    EK: '#D00027', // Emirates - red
    QR: '#8A1538', // Qatar - maroon
    TK: '#D32F2F', // Turkish - red
    SQ: '#8C001A', // Singapore - red
    CX: '#006491', // Cathay - blue
    JL: '#E60012', // JAL - red
    NH: '#003B73', // ANA - blue
    KE: '#003478', // Korean Air - blue
    OZ: '#004E8C', // Asiana - blue
    CI: '#0066CC', // China Airlines - blue
    BR: '#0066CC', // EVA Air - blue
    MH: '#E60012', // Malaysia Airlines - red
    TG: '#8B1A1A', // Thai - maroon
    VN: '#F5A623', // Vietnam - gold
    PR: '#0047AB', // Philippine - blue
    GA: '#004B87', // Garuda - blue
    JQ: '#FF6600', // Jetstar - orange
    FJ: '#003399', // Fiji Airways - blue
    WY: '#E31E24', // Oman Air - red
    SV: '#007A33', // Saudia - green
    GF: '#E60012', // Gulf Air - red
    BE: '#0066CC', // Flybe - blue
    EI: '#009933', // Aer Lingus - green
    SK: '#0066CC', // SAS - blue
    AY: '#005EB8', // Finnair - blue
    LO: '#E31837', // LOT - red
    OS: '#E31837', // Austrian - red
    SN: '#E31837', // Brussels - red
    TP: '#00A651', // TAP - green
    AZ: '#009246', // ITA - green
    HU: '#E60012', // Hainan - red
    CZ: '#E60012', // China Southern - red
    MU: '#E60012', // China Eastern - red
    CA: '#E60012', // Air China - red
    O3: '#0066CC', // SF Airlines - blue
    ZH: '#E60012', // Shenzhen - red
    GS: '#0066CC', // Tianjin - blue
    HO: '#E60012', // Juneyao - red
    FM: '#0066CC', // Shanghai - blue
    KY: '#0066CC', // Kunming - blue
    '9C': '#E60012', // Spring - red
    'JD': '#0066CC', // Beijing Capital - blue
    'GJ': '#E60012', // Loong Air - red
    'QW': '#0066CC', // Qingdao - blue
    'MF': '#E60012', // Xiamen - red
    'DR': '#0066CC', // Ruili - blue
    'PN': '#E60012', // West Air - red
    'EU': '#0066CC', // Chengdu - blue
    '8L': '#E60012', // Lucky Air - red
    'JR': '#0066CC', // Joy Air - blue
    'Y8': '#E60012', // Fuzhou - red
    'WH': '#0066CC', // China United - blue
    'DZ': '#E60012', // Donghai - red
    'NS': '#0066CC', // Hebei - blue
    'OQ': '#E60012', // Chongqing - red
    'SC': '#E60012', // Shandong - red
    '3U': '#E60012', // Sichuan - red
  };
  return colors[code] || '#8B7070';
};

export function generateFlightQuoteEmail(data: QuoteEmailData): QuoteEmailResult {
  const publicDomain = process.env.APP_URL || 'https://YOUR_PUBLIC_DOMAIN.com';
  const airlinesLogoBaseUrl = `${publicDomain}/airlines`;
  const primaryColor = data.branding?.primaryColor || '#8B7070';
  const secondaryColor = data.branding?.secondaryColor || '#0A0A0A';
  const companyName = data.branding?.companyName || 'BUSINESS SKIES';
  const tagline = data.branding?.tagline || '';
  const address = data.branding?.address || '';
  const headerText = data.quoteTemplate?.headerText || '';
  const footerText = data.quoteTemplate?.footerText || '';
  const disclaimer = data.quoteTemplate?.disclaimer || 'The quoted prices are not guaranteed until the tickets are issued.';
  const rawLogoUrl = data.logo?.url || '';
  const logoAlt = data.logo?.altText || 'Company Logo';

  const logoUrl = rawLogoUrl.startsWith('/') ? `${publicDomain}${rawLogoUrl}` : rawLogoUrl;

  const sellingPrice = Number(data.adultSellingPrice);
  const currency = escapeHtml(data.currency || 'USD');
  const formattedPrice = `${currency} ${sellingPrice.toFixed(2)}`;

  const formattedAddress = formatAddress(address);

  // Build flight details HTML
  let flightDetailsHtml = '';
  let totalTravelMinutes = 0;
  const allLegs: Array<{
    carrierCode: string;
    carrierName: string;
    flightNumber: string;
    aircraft: string;
    origin: { code: string; city?: string; time: string };
    destination: { code: string; city?: string; time: string };
    durationMinutes: number;
    cabinClass: string;
    layoverAfterMinutes: number | null;
    layoverAirport?: string;
  }> = [];

  data.itinerary.slices.forEach((slice) => {
    slice.segments.forEach((segment: FlightOptionSegment) => {
      segment.legs.forEach((leg: FlightOptionLeg) => {
        const carrierName = segment.marketingCarrier.sourceName;
        const flightNumber = `${segment.marketingCarrier.code} ${segment.marketingFlightNumber}`;
        const airlineCode = segment.marketingCarrier.code;
        const originCity = leg.origin.city ?? leg.origin.code;
        const destCity = leg.destination.city ?? leg.destination.code;

        // Get cabin class from bookingInfos
        const cabinClass = segment.bookingInfos[0]?.cabin ?? 'Economy';

        allLegs.push({
          carrierCode: airlineCode,
          carrierName,
          flightNumber,
          aircraft: leg.aircraft ?? 'N/A',
          origin: {
            code: leg.origin.code,
            city: leg.origin.city ?? undefined,
            time: leg.departureAt,
          },
          destination: {
            code: leg.destination.code,
            city: leg.destination.city ?? undefined,
            time: leg.arrivalAt,
          },
          durationMinutes: leg.durationMinutes,
          cabinClass,
          layoverAfterMinutes: leg.layoverAfterMinutes,
          layoverAirport: leg.layoverAirport ?? undefined,
        });
        totalTravelMinutes += leg.durationMinutes;
      });
    });
  });

  // Build flight legs HTML grouped by slice
  // Each slice gets its own route header and flight card
  let allSlicesHtml = '';

  data.itinerary.slices.forEach((slice, sliceIndex) => {
    // Build route name for this slice
    const origin = slice.origin.city ? `${slice.origin.city} (${slice.origin.code})` : slice.origin.code;
    const destination = slice.destination.city ? `${slice.destination.city} (${slice.destination.code})` : slice.destination.code;
    const sliceRouteName = `${origin} - ${destination}`;

    // Collect legs for this slice
    const sliceLegs: typeof allLegs = [];
    let sliceTravelMinutes = 0;

    slice.segments.forEach((segment: FlightOptionSegment) => {
      segment.legs.forEach((leg: FlightOptionLeg) => {
        const carrierName = segment.marketingCarrier.sourceName;
        const flightNumber = `${segment.marketingCarrier.code} ${segment.marketingFlightNumber}`;
        const airlineCode = segment.marketingCarrier.code;
        const originCity = leg.origin.city ?? leg.origin.code;
        const destCity = leg.destination.city ?? leg.destination.code;

        // Get cabin class from bookingInfos
        const cabinClass = segment.bookingInfos[0]?.cabin ?? 'Economy';

        sliceLegs.push({
          carrierCode: airlineCode,
          carrierName,
          flightNumber,
          aircraft: leg.aircraft ?? 'N/A',
          origin: {
            code: leg.origin.code,
            city: leg.origin.city ?? undefined,
            time: leg.departureAt,
          },
          destination: {
            code: leg.destination.code,
            city: leg.destination.city ?? undefined,
            time: leg.arrivalAt,
          },
          durationMinutes: leg.durationMinutes,
          cabinClass,
          layoverAfterMinutes: leg.layoverAfterMinutes,
          layoverAirport: leg.layoverAirport ?? undefined,
        });
        sliceTravelMinutes += leg.durationMinutes;
      });
    });

    // Build legs HTML for this slice
    let sliceFlightDetailsHtml = '';
    sliceLegs.forEach((leg, index) => {
      const airlineColor = getAirlineColor(leg.carrierCode);
      const originDep = formatDateTime(leg.origin.time);
      const destArr = formatDateTime(leg.destination.time);
      const duration = formatDuration(leg.durationMinutes);
      const isLast = index === sliceLegs.length - 1;

      sliceFlightDetailsHtml += `
            <!-- Flight Leg ${index + 1}: ${leg.origin.code} to ${leg.destination.code} -->
            <div style="padding: 18px 20px;${isLast ? '' : ' border-bottom: 1px solid #EEEEEE;'}">
              <!-- Top row: Airline info, class, duration -->
              <table width="100%" cellpadding="0" cellspacing="0" border="0" style="margin-bottom: 14px;">
                <tr>
                  <td style="vertical-align: middle;">
                    <table cellpadding="0" cellspacing="0" border="0">
                      <tr>
                        <td style="vertical-align: middle; padding-right: 10px;">
                          <!-- Airline logo wrapper - actual logo with fallback -->
                          <div style="width: 36px; height: 36px; border-radius: 4px; overflow: hidden; background-color: ${airlineColor}; display: flex; align-items: center; justify-content: center;">
                            <img
                              src="${airlinesLogoBaseUrl}/${escapeHtml(leg.carrierCode)}.png"
                              alt="${escapeHtml(leg.carrierCode)}"
                              style="width: 100%; height: 100%; object-fit: contain; background-color: #FFFFFF;"
                              onerror="this.style.display='none'"
                            />
                            <span style="color: #FFFFFF; font-size: 10px; font-weight: bold; display: none;" data-fallback="${escapeHtml(leg.carrierCode)}">${escapeHtml(leg.carrierCode)}</span>
                          </div>
                        </td>
                        <td style="vertical-align: middle;">
                          <div style="font-size: 14px; font-weight: bold; color: #333333;">${escapeHtml(leg.flightNumber)}</div>
                          <div style="font-size: 12px; color: #888888;">${escapeHtml(leg.aircraft)}</div>
                        </td>
                      </tr>
                    </table>
                  </td>
                  <td style="vertical-align: middle; text-align: center; font-size: 13px; color: #888888;">${escapeHtml(leg.cabinClass)}</td>
                  <td style="vertical-align: middle; text-align: right; font-size: 13px; color: #555555;">
                    🕐 ${escapeHtml(duration)}
                  </td>
                </tr>
              </table>

              <!-- Departure and Arrival times -->
              <table width="100%" cellpadding="0" cellspacing="0" border="0">
                <tr>
                  <td style="vertical-align: top; width: 50%;">
                    <div style="font-size: 12px; color: #888888; margin-bottom: 2px;">✈ ${escapeHtml(originDep.date)} · ${escapeHtml(originDep.time)}</div>
                    <div style="font-size: 15px; font-weight: bold; color: #333333;">${escapeHtml(leg.origin.city ? `${leg.origin.city} (${leg.origin.code})` : leg.origin.code)}</div>
                  </td>
                  <td style="vertical-align: top; width: 50%; text-align: right;">
                    <div style="font-size: 12px; color: #888888; margin-bottom: 2px;">✈ ${escapeHtml(destArr.date)} · ${escapeHtml(destArr.time)}</div>
                    <div style="font-size: 15px; font-weight: bold; color: #333333;">${escapeHtml(leg.destination.city ? `${leg.destination.city} (${leg.destination.code})` : leg.destination.code)}</div>
                  </td>
                </tr>
              </table>
            </div>`;

      // Add layover box if not last leg
      if (!isLast && leg.layoverAfterMinutes !== null && leg.layoverAfterMinutes > 0) {
        const layoverDuration = formatDuration(leg.layoverAfterMinutes);
        sliceFlightDetailsHtml += `
            <!-- Layover Box -->
            <div style="margin: 0 20px 0 20px; padding: 10px 16px; border: 1px solid #E0E0E0; border-radius: 4px; text-align: center; font-size: 13px; color: #666666; background-color: #FAFAFA;">
              🕐 ${escapeHtml(layoverDuration)} layover in ${escapeHtml(leg.layoverAirport || leg.destination.city || leg.destination.code)}
            </div>`;
      }
    });

    const sliceTravelTime = formatDuration(sliceTravelMinutes);

    // Build slice card HTML
    let sliceHtml = `
    <!-- ==================== SLICE ${sliceIndex + 1} ROUTE HEADER ==================== -->
    <table width="100%" cellpadding="0" cellspacing="0" border="0">
      <tr>
        <td style="padding: ${sliceIndex === 0 ? '0' : '25px'} 40px 15px 40px;">
          <div style="font-size: 22px; font-weight: bold; color: #222222; border-left: 4px solid ${primaryColor}; padding-left: 12px;">
            ${escapeHtml(sliceRouteName)}
          </div>
        </td>
      </tr>
    </table>`;

    // Add Price Bar after first slice's route header (before its flight card)
    if (sliceIndex === 0) {
      sliceHtml += `
    <!-- ==================== PRICE BAR ==================== -->
    <table width="100%" cellpadding="0" cellspacing="0" border="0">
      <tr>
        <td style="padding: 0 40px 20px 40px;">
          <table width="100%" cellpadding="0" cellspacing="0" border="0" style="border: 1px solid #E0E0E0; border-radius: 4px; overflow: hidden;">
            <tr>
              <td style="background-color: #F8F8F8; padding: 16px 20px; font-size: 16px; color: #333333;">
                <strong style="font-size: 18px;">${formattedPrice}</strong> per person
              </td>
              <td style="background-color: ${primaryColor}; padding: 16px 30px; text-align: center; width: 160px;">
                <a href="${publicDomain}/leads/${data.leadId}" style="color: #FFFFFF; font-size: 14px; font-weight: bold; text-decoration: none; text-transform: uppercase; letter-spacing: 1px;">VIEW DEAL</a>
              </td>
            </tr>
          </table>
        </td>
      </tr>
    </table>`;
    }

    sliceHtml += `
    <!-- ==================== SLICE ${sliceIndex + 1} FLIGHT CARD ==================== -->
    <table width="100%" cellpadding="0" cellspacing="0" border="0">
      <tr>
        <td style="padding: 0 40px 25px 40px;">
          <div style="border: 1px solid #E0E0E0; border-radius: 6px; overflow: hidden;">

            <!-- Flight Card Header Row -->
            <div style="background-color: #E8EDF3; padding: 14px 20px;">
              <table width="100%" cellpadding="0" cellspacing="0" border="0">
                <tr>
                  <td style="font-size: 14px; font-weight: bold; color: #333333;">${escapeHtml(sliceRouteName)}</td>
                  <td style="font-size: 13px; color: #555555; text-align: right;">Travel Time: ${escapeHtml(sliceTravelTime)}</td>
                </tr>
              </table>
            </div>

            ${sliceFlightDetailsHtml}

          </div>
        </td>
      </tr>
    </table>`;

    allSlicesHtml += sliceHtml;
  });

  const totalTravelTime = formatDuration(totalTravelMinutes);

  // Text version - build per-slice
  const textParts: string[] = [
    headerText ? `${headerText}\n` : '',
    `Dear ${data.customerName || 'Valued Customer'},`,
    '',
    'Thank you for choosing ' + companyName + '.',
    'Below you will find the ticket option currently available per your request.',
    '',
  ];

  data.itinerary.slices.forEach((slice, sliceIndex) => {
    const origin = slice.origin.city ? `${slice.origin.city} (${slice.origin.code})` : slice.origin.code;
    const destination = slice.destination.city ? `${slice.destination.city} (${slice.destination.code})` : slice.destination.code;
    const sliceRouteName = `${origin} - ${destination}`;

    textParts.push(`${sliceIndex === 0 ? 'Outbound' : 'Return'} Route: ${sliceRouteName}`);
    textParts.push('');

    // Collect legs for this slice
    let sliceTravelMinutes = 0;
    slice.segments.forEach((segment: FlightOptionSegment) => {
      segment.legs.forEach((leg: FlightOptionLeg) => {
        const carrierName = segment.marketingCarrier.sourceName;
        const flightNumber = `${segment.marketingCarrier.code} ${segment.marketingFlightNumber}`;
        const aircraft = leg.aircraft ?? 'N/A';
        const cabinClass = segment.bookingInfos[0]?.cabin ?? 'Economy';
        const originDep = formatDateTime(leg.departureAt);
        const destArr = formatDateTime(leg.arrivalAt);
        const duration = formatDuration(leg.durationMinutes);

        textParts.push(`${carrierName} ${flightNumber} (${aircraft}) - ${cabinClass}`);
        textParts.push(`  ${leg.origin.city ? `${leg.origin.city} ` : ''}${leg.origin.code} (${originDep.date} ${originDep.time}) → ${leg.destination.city ? `${leg.destination.city} ` : ''}${leg.destination.code} (${destArr.date} ${destArr.time})`);
        textParts.push(`  Duration: ${duration}`);

        if (leg.layoverAfterMinutes !== null && leg.layoverAfterMinutes > 0) {
          const layover = formatDuration(leg.layoverAfterMinutes);
          textParts.push(`  Connection: ${layover} at ${leg.layoverAirport || leg.destination.city || leg.destination.code}`);
        }
        textParts.push('');
        sliceTravelMinutes += leg.durationMinutes;
      });
    });

    const sliceTravelTime = formatDuration(sliceTravelMinutes);
    textParts.push(`Travel Time: ${sliceTravelTime}`);
    textParts.push('');
  });

  textParts.push(`Total Travel Time: ${totalTravelTime}`);
  textParts.push('');
  textParts.push(`TOTAL PRICE: ${formattedPrice}`);
  textParts.push(`Adults: 1 x ${formattedPrice}`);
  textParts.push('');
  textParts.push('Sincerely,');
  textParts.push(data.agentName || 'Travel Agent');
  if (data.agentPhone) {
    textParts.push(data.agentPhone);
  }
  textParts.push('');
  textParts.push(disclaimer);

  const htmlTemplate = `<!DOCTYPE html>
<html lang="en">
<head>
<meta charset="UTF-8">
<meta name="viewport" content="width=device-width, initial-scale=1.0">
<title>Flight Quote - ${escapeHtml(companyName)}</title>
<style>
  /* Reset */
  body, table, td, a { -webkit-text-size-adjust: 100%; -ms-text-size-adjust: 100%; }
  table, td { mso-table-lspace: 0pt; mso-table-rspace: 0pt; }
  img { -ms-interpolation-mode: bicubic; border: 0; outline: none; text-decoration: none; }
  body { margin: 0; padding: 0; width: 100% !important; height: 100% !important; background-color: #F5F5F5; font-family: Arial, Helvetica, sans-serif; }

  /* Container */
  .email-wrapper { width: 100%; background-color: #F5F5F5; padding: 20px 0; }
  .email-container { max-width: 600px; margin: 0 auto; background-color: #FFFFFF; }

  /* Header */
  .header { padding: 30px 40px 20px 40px; }
  .logo { font-size: 14px; letter-spacing: 3px; color: ${primaryColor}; font-weight: 400; text-transform: uppercase; }
  .logo-icon { display: inline-block; width: 30px; height: 30px; border: 2px solid ${primaryColor}; border-radius: 50%; vertical-align: middle; margin-right: 10px; position: relative; }
  .logo-icon::after { content: ''; position: absolute; width: 14px; height: 14px; border: 1.5px solid ${primaryColor}; border-radius: 50%; top: 50%; left: 50%; transform: translate(-50%, -50%); }

  .header-right { text-align: right; font-size: 13px; color: #333333; line-height: 1.6; }
  .header-right .name { font-weight: bold; }
  .header-right .phone { color: ${primaryColor}; font-weight: bold; }
  .avatar { width: 50px; height: 50px; border-radius: 50%; display: inline-block; vertical-align: middle; margin-left: 10px; background-color: #CCCCCC; }

  /* Body Content */
  .body-content { padding: 10px 40px 30px 40px; }
  .greeting { font-size: 15px; color: #333333; margin-bottom: 15px; }
  .greeting strong { font-weight: bold; }
  .body-text { font-size: 14px; color: #555555; line-height: 1.6; margin-bottom: 20px; }

  /* Warning Banner */
  .warning-banner { background-color: #FFF4E5; border-left: 4px solid #F0A030; padding: 14px 18px; margin: 0 40px 25px 40px; font-size: 13px; color: #8B6914; display: flex; align-items: center; }
  .warning-icon { margin-right: 8px; font-size: 16px; }

  /* Route Section Header */
  .route-header { padding: 0 40px; margin-bottom: 15px; }
  .route-title { font-size: 22px; font-weight: bold; color: #222222; border-left: 4px solid ${primaryColor}; padding-left: 12px; }

  /* Price Bar */
  .price-bar { display: flex; align-items: center; margin: 0 40px 20px 40px; border: 1px solid #E0E0E0; border-radius: 4px; overflow: hidden; }
  .price-text { flex: 1; padding: 16px 20px; font-size: 16px; color: #333333; background-color: #F8F8F8; }
  .price-text strong { font-weight: bold; font-size: 18px; }
  .view-deal-btn { background-color: ${primaryColor}; color: #FFFFFF; padding: 16px 30px; font-size: 14px; font-weight: bold; text-decoration: none; text-transform: uppercase; letter-spacing: 1px; border: none; cursor: pointer; }

  /* Flight Card */
  .flight-card { margin: 0 40px 25px 40px; border: 1px solid #E0E0E0; border-radius: 6px; overflow: hidden; }
  .flight-card-header { background-color: #E8EDF3; padding: 14px 20px; display: flex; justify-content: space-between; align-items: center; }
  .flight-card-header .route { font-size: 14px; font-weight: bold; color: #333333; }
  .flight-card-header .travel-time { font-size: 13px; color: #555555; }

  .flight-leg { padding: 18px 20px; border-bottom: 1px solid #EEEEEE; }
  .flight-leg:last-child { border-bottom: none; }

  .leg-top-row { display: flex; justify-content: space-between; align-items: center; margin-bottom: 12px; }
  .leg-airline { display: flex; align-items: center; gap: 10px; }
  .airline-logo { width: 36px; height: 36px; background-color: ${primaryColor}; border-radius: 4px; display: flex; align-items: center; justify-content: center; }
  .airline-logo img { width: 30px; height: 30px; }
  .airline-info .flight-number { font-size: 14px; font-weight: bold; color: #333333; }
  .airline-info .aircraft { font-size: 12px; color: #888888; }
  .leg-class { font-size: 13px; color: #888888; }
  .leg-duration { font-size: 13px; color: #555555; display: flex; align-items: center; gap: 4px; }

  .leg-times { display: flex; justify-content: space-between; align-items: flex-start; }
  .time-block { text-align: left; }
  .time-block.arrival { text-align: right; }
  .time-label { font-size: 12px; color: #888888; margin-bottom: 2px; }
  .time-value { font-size: 15px; font-weight: bold; color: #333333; }
  .time-city { font-size: 13px; color: #555555; }

  .layover-box { margin: 12px 20px 0 20px; padding: 10px 16px; border: 1px solid #E0E0E0; border-radius: 4px; text-align: center; font-size: 13px; color: #666666; background-color: #FAFAFA; }

  /* Total Price Section */
  .total-price-section { margin: 0 40px 25px 40px; padding: 20px; border: 1px solid #E0E0E0; border-radius: 6px; display: flex; justify-content: space-between; align-items: center; }
  .total-price-label { font-size: 12px; color: #888888; text-transform: uppercase; letter-spacing: 1px; margin-bottom: 4px; }
  .total-price-value { font-size: 24px; font-weight: bold; color: #222222; }
  .total-price-adults { font-size: 13px; color: #666666; margin-top: 4px; }
  .total-price-actions { text-align: right; }
  .total-price-actions .view-deal-btn { display: inline-block; margin-bottom: 10px; }
  .total-price-actions .or-call { font-size: 11px; color: #888888; text-transform: uppercase; letter-spacing: 1px; margin-bottom: 4px; }
  .total-price-actions .call-number { font-size: 16px; font-weight: bold; color: ${primaryColor}; }

  /* Why Us Section */
  .why-us-section { padding: 30px 40px; background-color: #F8F8FA; margin: 0; }
  .why-us-title { font-size: 22px; font-weight: bold; color: #222222; margin-bottom: 20px; }
  .why-us-grid { display: grid; grid-template-columns: 1fr 1fr; gap: 18px; }
  .why-us-item { display: flex; align-items: center; gap: 12px; }
  .why-us-icon { width: 44px; height: 44px; background-color: ${primaryColor}; border-radius: 50%; display: flex; align-items: center; justify-content: center; flex-shrink: 0; }
  .why-us-icon svg { width: 22px; height: 22px; fill: #FFFFFF; }
  .why-us-text { font-size: 14px; font-weight: bold; color: #333333; }

  /* Sign-off */
  .signoff { padding: 30px 40px 20px 40px; }
  .signoff-text { font-size: 14px; color: #555555; line-height: 1.6; margin-bottom: 20px; }
  .signoff-name { font-size: 15px; font-weight: bold; color: #333333; margin-bottom: 5px; }
  .signoff-greeting { font-size: 14px; color: #333333; font-style: italic; margin-bottom: 5px; }

  .contact-row { padding: 0 40px 30px 40px; display: flex; justify-content: space-between; align-items: center; }
  .contact-phone { font-size: 16px; font-weight: bold; color: ${primaryColor}; }
  .contact-email { font-size: 14px; color: #555555; }
  .contact-email a { color: ${primaryColor}; text-decoration: none; }

  /* Footer */
  .footer { padding: 20px 40px; border-top: 1px solid #E0E0E0; text-align: center; }
  .footer-address { font-size: 12px; color: #888888; margin-bottom: 10px; }
  .footer-links { font-size: 12px; }
  .footer-links a { color: ${primaryColor}; text-decoration: underline; margin: 0 5px; }

  /* Responsive */
  @media only screen and (max-width: 600px) {
    .header, .body-content, .route-header, .price-bar, .flight-card, .total-price-section, .why-us-section, .signoff, .contact-row, .footer, .warning-banner { padding-left: 20px !important; padding-right: 20px !important; margin-left: 0 !important; margin-right: 0 !important; }
    .price-bar { flex-direction: column; }
    .view-deal-btn { width: 100%; text-align: center; }
    .total-price-section { flex-direction: column; text-align: center; }
    .total-price-actions { text-align: center; margin-top: 15px; }
    .why-us-grid { grid-template-columns: 1fr; }
    .leg-times { flex-direction: column; gap: 10px; }
    .time-block.arrival { text-align: left; }
    .contact-row { flex-direction: column; gap: 10px; text-align: center; }
  }
</style>
</head>
<body>

<div class="email-wrapper">
  <div class="email-container">

    <!-- ==================== HEADER ==================== -->
    <table width="100%" cellpadding="0" cellspacing="0" border="0">
      <tr>
        <td style="padding: 30px 40px 20px 40px;">
          <table width="100%" cellpadding="0" cellspacing="0" border="0">
            <tr>
              <!-- Logo Section (Left) -->
              <td style="vertical-align: middle; width: 50%;">
                <table cellpadding="0" cellspacing="0" border="0">
                  <tr>
                    <td style="vertical-align: middle; padding-right: 10px;">
                      <div style="width: 32px; height: 32px; border: 2px solid ${primaryColor}; border-radius: 50%; position: relative; display: inline-block;">
                        <div style="width: 14px; height: 14px; border: 1.5px solid ${primaryColor}; border-radius: 50%; position: absolute; top: 50%; left: 50%; transform: translate(-50%, -50%);"></div>
                      </div>
                    </td>
                    <td style="vertical-align: middle; font-size: 13px; letter-spacing: 3px; color: ${primaryColor}; text-transform: uppercase; font-weight: 400;">
                      ${escapeHtml(companyName)}
                    </td>
                  </tr>
                </table>
              </td>
              <!-- Agent Info Section (Right) -->
              <td style="vertical-align: middle; text-align: right; width: 50%;">
                <table cellpadding="0" cellspacing="0" border="0" style="float: right;">
                  <tr>
                    <td style="vertical-align: middle; text-align: right; padding-right: 12px;">
                      <div style="font-size: 13px; color: #333333; line-height: 1.5;">
                        ${data.agentName ? `Prepared by <strong>${escapeHtml(data.agentName)}</strong><br>` : ''}
                        ${data.agentPhone ? `Direct line: <span style="color: ${primaryColor}; font-weight: bold;">${escapeHtml(data.agentPhone)}</span>` : ''}
                      </div>
                    </td>
                    <td style="vertical-align: middle;">
                      <div style="width: 50px; height: 50px; border-radius: 50%; background-color: #CCCCCC; overflow: hidden; display: inline-block;">
                        <img src="https://via.placeholder.com/50x50/CCCCCC/888888?text=${escapeHtml(data.agentName?.charAt(0) || 'A')}${escapeHtml(data.agentName?.split(' ')[1]?.charAt(0) || '')}" alt="${escapeHtml(data.agentName || 'Agent')}" style="width: 50px; height: 50px; border-radius: 50%;" />
                      </div>
                    </td>
                  </tr>
                </table>
              </td>
            </tr>
          </table>
        </td>
      </tr>
    </table>

    <!-- ==================== GREETING & INTRO ==================== -->
    <table width="100%" cellpadding="0" cellspacing="0" border="0">
      <tr>
        <td style="padding: 10px 40px 20px 40px;">
          <p style="font-size: 15px; color: #333333; margin: 0 0 12px 0;">
            Dear <strong>${escapeHtml(data.customerName || 'Valued Customer')}</strong>,
          </p>
          <p style="font-size: 14px; color: #555555; line-height: 1.6; margin: 0;">
            Thank you for choosing ${escapeHtml(companyName.toLowerCase())}.com.<br>
            Below you will find the ticket option currently available per your request.
          </p>
        </td>
      </tr>
    </table>

    <!-- ==================== WARNING BANNER ==================== -->
    <table width="100%" cellpadding="0" cellspacing="0" border="0">
      <tr>
        <td style="padding: 0 40px 25px 40px;">
          <div style="background-color: #FFF4E5; border-left: 4px solid #F0A030; padding: 14px 18px; font-size: 13px; color: #8B6914;">
            <span style="margin-right: 8px;">⚠</span>
            ${escapeHtml(disclaimer)}
          </div>
        </td>
      </tr>
    </table>

    <!-- ==================== SLICES (Each slice has its own route header & flight card) ==================== -->
    ${allSlicesHtml}

    <!-- ==================== TOTAL PRICE SECTION ==================== -->
    <table width="100%" cellpadding="0" cellspacing="0" border="0">
      <tr>
        <td style="padding: 0 40px 25px 40px;">
          <table width="100%" cellpadding="0" cellspacing="0" border="0" style="border: 1px solid #E0E0E0; border-radius: 6px; overflow: hidden;">
            <tr>
              <td style="padding: 20px; vertical-align: middle; width: 60%;">
                <div style="font-size: 12px; color: #888888; text-transform: uppercase; letter-spacing: 1px; margin-bottom: 4px;">TOTAL PRICE</div>
                <div style="font-size: 24px; font-weight: bold; color: #222222;">${formattedPrice}</div>
                <div style="font-size: 13px; color: #666666; margin-top: 4px;">Adults: 1 x ${formattedPrice}</div>
              </td>
              <td style="padding: 20px; vertical-align: middle; text-align: right; width: 40%;">
                <div style="margin-bottom: 12px;">
                  <a href="${publicDomain}/leads/${data.leadId}" style="display: inline-block; background-color: ${primaryColor}; color: #FFFFFF; padding: 14px 28px; font-size: 14px; font-weight: bold; text-decoration: none; text-transform: uppercase; letter-spacing: 1px; border-radius: 4px;">VIEW DEAL</a>
                </div>
                <div style="font-size: 11px; color: #888888; text-transform: uppercase; letter-spacing: 1px; margin-bottom: 4px;">OR CALL ME</div>
                <div style="font-size: 16px; font-weight: bold; color: ${primaryColor};">${escapeHtml(data.agentPhone || '+1 630-621-9909')}</div>
              </td>
            </tr>
          </table>
        </td>
      </tr>
    </table>

    <!-- ==================== WARNING BANNER (REPEATED) ==================== -->
    <table width="100%" cellpadding="0" cellspacing="0" border="0">
      <tr>
        <td style="padding: 0 40px 30px 40px;">
          <div style="background-color: #FFF4E5; border-left: 4px solid #F0A030; padding: 14px 18px; font-size: 13px; color: #8B6914;">
            <span style="margin-right: 8px;">⚠</span>
            ${escapeHtml(disclaimer)}
          </div>
        </td>
      </tr>
    </table>

    <!-- ==================== WHY US SECTION ==================== -->
    <table width="100%" cellpadding="0" cellspacing="0" border="0">
      <tr>
        <td style="background-color: #F8F8FA; padding: 30px 40px;">
          <div style="font-size: 22px; font-weight: bold; color: #222222; margin-bottom: 20px;">Why Us?</div>

          <table width="100%" cellpadding="0" cellspacing="0" border="0">
            <!-- Row 1 -->
            <tr>
              <td style="padding: 10px 10px 10px 0; width: 50%; vertical-align: top;">
                <table cellpadding="0" cellspacing="0" border="0">
                  <tr>
                    <td style="vertical-align: middle; padding-right: 12px;">
                      <div style="width: 44px; height: 44px; background-color: ${primaryColor}; border-radius: 50%; display: flex; align-items: center; justify-content: center;">
                        <span style="color: #FFFFFF; font-size: 18px;">%</span>
                      </div>
                    </td>
                    <td style="vertical-align: middle; font-size: 14px; font-weight: bold; color: #333333;">Unbeatable Savings</td>
                  </tr>
                </table>
              </td>
              <td style="padding: 10px 0 10px 10px; width: 50%; vertical-align: top;">
                <table cellpadding="0" cellspacing="0" border="0">
                  <tr>
                    <td style="vertical-align: middle; padding-right: 12px;">
                      <div style="width: 44px; height: 44px; background-color: ${primaryColor}; border-radius: 50%; display: flex; align-items: center; justify-content: center;">
                        <span style="color: #FFFFFF; font-size: 18px;">🌐</span>
                      </div>
                    </td>
                    <td style="vertical-align: middle; font-size: 14px; font-weight: bold; color: #333333;">Tailored Solutions</td>
                  </tr>
                </table>
              </td>
            </tr>
            <!-- Row 2 -->
            <tr>
              <td style="padding: 10px 10px 10px 0; width: 50%; vertical-align: top;">
                <table cellpadding="0" cellspacing="0" border="0">
                  <tr>
                    <td style="vertical-align: middle; padding-right: 12px;">
                      <div style="width: 44px; height: 44px; background-color: ${primaryColor}; border-radius: 50%; display: flex; align-items: center; justify-content: center;">
                        <span style="color: #FFFFFF; font-size: 18px;">🏷</span>
                      </div>
                    </td>
                    <td style="vertical-align: middle; font-size: 14px; font-weight: bold; color: #333333;">Access to Exclusive Deals</td>
                  </tr>
                </table>
              </td>
              <td style="padding: 10px 0 10px 10px; width: 50%; vertical-align: top;">
                <table cellpadding="0" cellspacing="0" border="0">
                  <tr>
                    <td style="vertical-align: middle; padding-right: 12px;">
                      <div style="width: 44px; height: 44px; background-color: ${primaryColor}; border-radius: 50%; display: flex; align-items: center; justify-content: center;">
                        <span style="color: #FFFFFF; font-size: 18px;">📞</span>
                      </div>
                    </td>
                    <td style="vertical-align: middle; font-size: 14px; font-weight: bold; color: #333333;">24/7 Support</td>
                  </tr>
                </table>
              </td>
            </tr>
            <!-- Row 3 -->
            <tr>
              <td style="padding: 10px 10px 10px 0; width: 50%; vertical-align: top;">
                <table cellpadding="0" cellspacing="0" border="0">
                  <tr>
                    <td style="vertical-align: middle; padding-right: 12px;">
                      <div style="width: 44px; height: 44px; background-color: ${primaryColor}; border-radius: 50%; display: flex; align-items: center; justify-content: center;">
                        <span style="color: #FFFFFF; font-size: 18px;">✈</span>
                      </div>
                    </td>
                    <td style="vertical-align: middle; font-size: 14px; font-weight: bold; color: #333333;">Seamless Booking Experience</td>
                  </tr>
                </table>
              </td>
              <td style="padding: 10px 0 10px 10px; width: 50%; vertical-align: top;">
                <table cellpadding="0" cellspacing="0" border="0">
                  <tr>
                    <td style="vertical-align: middle; padding-right: 12px;">
                      <div style="width: 44px; height: 44px; background-color: ${primaryColor}; border-radius: 50%; display: flex; align-items: center; justify-content: center;">
                        <span style="color: #FFFFFF; font-size: 18px;">❤</span>
                      </div>
                    </td>
                    <td style="vertical-align: middle; font-size: 14px; font-weight: bold; color: #333333;">Client Satisfaction</td>
                  </tr>
                </table>
              </td>
            </tr>
          </table>
        </td>
      </tr>
    </table>

    <!-- ==================== SIGN-OFF ==================== -->
    <table width="100%" cellpadding="0" cellspacing="0" border="0">
      <tr>
        <td style="padding: 30px 40px 10px 40px;">
          <p style="font-size: 14px; color: #333333; font-style: italic; margin: 0 0 5px 0;">Sincerely,</p>
          <p style="font-size: 15px; font-weight: bold; color: #333333; margin: 0 0 20px 0;">${escapeHtml(data.agentName || 'Travel Agent')}</p>
          <p style="font-size: 14px; color: #555555; line-height: 1.6; margin: 0;">
            If you have additional questions or requests concerning your trip, you can contact me by phone, or simply replying to this email.
          </p>
        </td>
      </tr>
    </table>

    <!-- ==================== CONTACT ROW ==================== -->
    <table width="100%" cellpadding="0" cellspacing="0" border="0">
      <tr>
        <td style="padding: 20px 40px 30px 40px;">
          <table width="100%" cellpadding="0" cellspacing="0" border="0">
            <tr>
              <td style="font-size: 16px; font-weight: bold; color: ${primaryColor};">${escapeHtml(data.agentPhone || '+1 630-621-9909')}</td>
              <td style="text-align: right; font-size: 14px; color: #555555;">
                ${data.agentEmail ? `<a href="mailto:${escapeHtml(data.agentEmail)}" style="color: ${primaryColor}; text-decoration: none;">${escapeHtml(data.agentEmail)}</a>` : ''}
              </td>
            </tr>
          </table>
        </td>
      </tr>
    </table>

    <!-- ==================== FOOTER ==================== -->
    <table width="100%" cellpadding="0" cellspacing="0" border="0">
      <tr>
        <td style="padding: 20px 40px; border-top: 1px solid #E0E0E0; text-align: center;">
          <p style="font-size: 12px; color: #888888; margin: 0 0 10px 0;">
            ${escapeHtml(formattedAddress || `${companyName}, 1 East Erie St, Suite 525-4518, Chicago IL 60611`)}
          </p>
          <p style="font-size: 12px; margin: 0;">
            <a href="#" style="color: ${primaryColor}; text-decoration: underline;">Privacy Policy</a>
            &nbsp;&nbsp;
            <a href="#" style="color: ${primaryColor}; text-decoration: underline;">Terms & Conditions</a>
          </p>
        </td>
      </tr>
    </table>

  </div>
</div>

</body>
</html>`;

  return {
    html: htmlTemplate,
    text: textParts.join('\n'),
  };
}
