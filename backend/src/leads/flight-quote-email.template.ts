import type { ParsedFlightOption } from './flight-option-parser.js';

export type QuoteEmailData = {
  customerName: string | null;
  agentName: string | null;
  itinerary: ParsedFlightOption;
  adultSellingPrice: number | string;
  currency: string;
  leadId: string;
};

export type QuoteEmailResult = {
  html: string;
  text: string;
};

const escapeHtml = (value: unknown): string =>
  String(value ?? '').replace(/[&<>"']/g, (character) => {
    const entities: Record<string, string> = {
      '&': '&amp;',
      '<': '&lt;',
      '>': '&gt;',
      '"': '&quot;',
      "'": '&#39;',
    };
    return entities[character];
  });

const formatDuration = (minutes: number): string => {
  const hours = Math.floor(minutes / 60);
  const remainingMinutes = minutes % 60;
  return hours ? `${hours}h ${remainingMinutes}m` : `${remainingMinutes}m`;
};

export function generateFlightQuoteEmail(data: QuoteEmailData): QuoteEmailResult {
  const publicDomain = process.env.APP_URL || 'https://YOUR_PUBLIC_DOMAIN.com';
  
  const textParts: string[] = [
    `Dear ${data.customerName || 'Valued Customer'},`,
    '',
    'Please find your exclusive flight itinerary quote below.',
    '',
  ];

  let flightDetailsHtml = '';

  data.itinerary.slices.forEach((slice, sliceIndex) => {
    const originCity = slice.origin.city ?? slice.origin.code;
    const destCity = slice.destination.city ?? slice.destination.code;

    flightDetailsHtml += `<div style="background-color:#1C1C1E; border-radius:8px; padding:20px; margin-bottom:16px; border:1px solid #374151;">
      <h3 style="color:#F9FAFB; margin:0 0 16px 0; font-size:16px; font-weight:600; border-bottom:1px solid #374151; padding-bottom:8px;">
        Journey ${sliceIndex + 1}: ${escapeHtml(originCity)} → ${escapeHtml(destCity)}
      </h3>`;
    
    textParts.push(`Journey ${sliceIndex + 1}: ${slice.origin.code} to ${slice.destination.code}`);

    slice.segments.forEach((segment) => {
      segment.legs.forEach((leg) => {
        const carrierName = segment.marketingCarrier.sourceName;
        const flightNumber = `${segment.marketingCarrier.code} ${segment.marketingFlightNumber}`;
        const airlineCode = segment.marketingCarrier.code;
        const origin = `${leg.origin.city ? `${leg.origin.city} ` : ''}${leg.origin.code}`;
        const destination = `${leg.destination.city ? `${leg.destination.city} ` : ''}${leg.destination.code}`;

        flightDetailsHtml += `<table style="width:100%; border-collapse:collapse; margin-bottom:16px;">
          <tr>
            <td style="padding:0 0 12px 0; vertical-align:top; width:60px;">
              <img src="${publicDomain}/airlines/${airlineCode}.png" alt="${escapeHtml(carrierName)}" style="width:40px; height:40px; object-fit:contain;" onerror="this.style.display='none'">
            </td>
            <td style="padding:0 0 12px 0; vertical-align:top;">
              <div style="color:#FCD34D; font-weight:600; font-size:15px; margin-bottom:4px;">${escapeHtml(carrierName)} ${escapeHtml(flightNumber)}</div>
              <div style="color:#F9FAFB; font-size:14px;">${escapeHtml(origin)} <span style="color:#9CA3AF;">→</span> ${escapeHtml(destination)}</div>
            </td>
          </tr>
          <tr>
            <td></td>
            <td style="padding-top:8px; border-top:1px solid #2C2C2E;">
              <table style="width:100%; color:#9CA3AF; font-size:13px;">
                <tr>
                  <td style="padding:4px 12px 4px 0;"><strong style="color:#F9FAFB;">Departure:</strong> ${escapeHtml(leg.departureAt)}</td>
                  <td style="padding:4px 12px 4px 0;"><strong style="color:#F9FAFB;">Arrival:</strong> ${escapeHtml(leg.arrivalAt)}</td>
                  <td style="padding:4px 0;"><strong style="color:#F9FAFB;">Duration:</strong> ${escapeHtml(formatDuration(leg.durationMinutes))}</td>
                </tr>
              </table>
            </td>
          </tr>
        </table>`;
        
        textParts.push(`  ${carrierName} ${flightNumber}`);
        textParts.push(`  ${origin} to ${destination}`);
        textParts.push(`  Departure: ${leg.departureAt} | Arrival: ${leg.arrivalAt} | Duration: ${formatDuration(leg.durationMinutes)}`);

        if (leg.layoverAfterMinutes !== null) {
          const layover = formatDuration(leg.layoverAfterMinutes);
          flightDetailsHtml += `<div style="background-color:#0F0F11; border-left:3px solid #D4AF37; padding:10px 14px; margin:0 0 16px 0; border-radius:0 4px 4px 0;">
            <p style="margin:0; color:#9CA3AF; font-size:13px;">
              <span style="color:#D4AF37;">✦</span> Connecting flight · ${escapeHtml(layover)}
              ${leg.layoverAirport ? `at <strong style="color:#F9FAFB;">${escapeHtml(leg.layoverAirport)}</strong>` : ''}
            </p>
          </div>`;
          textParts.push(`  Connection: ${layover}${leg.layoverAirport ? ` at ${leg.layoverAirport}` : ''}`);
        }
      });
    });
    flightDetailsHtml += `</div>`;
    textParts.push('');
  });

  const sellingPrice = Number(data.adultSellingPrice);
  const currency = escapeHtml(data.currency || 'USD');
  const formattedPrice = `${currency} ${sellingPrice.toFixed(2)}`;

  const htmlTemplate = `<!DOCTYPE html>
<html>
<head>
  <meta charset="utf-8">
  <meta name="viewport" content="width=device-width, initial-scale=1.0">
  <title>Flight Itinerary Quote</title>
</head>
<body style="margin:0; padding:0; background-color:#0F0F11; font-family:'Segoe UI', Arial, sans-serif; color:#F9FAFB;">
  <table role="presentation" style="width:100%; border-collapse:collapse; background-color:#0F0F11;">
    <tr>
      <td style="padding:40px 20px;">
        <table role="presentation" style="max-width:600px; margin:0 auto; background-color:#1C1C1E; border-radius:12px; overflow:hidden; border:1px solid #374151;">
          <tr>
            <td style="background-color:#0A0A0A; padding:24px 32px; border-bottom:3px solid #D4AF37; text-align:center;">
              <h1 style="margin:0; font-size:22px; font-weight:700; letter-spacing:1px;">
                <span style="color:#F9FAFB;">BUSINESS</span><span style="color:#D4AF37;">-SKY</span>
              </h1>
              <p style="margin:8px 0 0 0; color:#9CA3AF; font-size:13px; text-transform:uppercase; letter-spacing:1px;">Executive Travel Management</p>
            </td>
          </tr>
          <tr>
            <td style="padding:32px;">
              <p style="margin:0 0 24px 0; color:#F9FAFB; font-size:16px; line-height:1.5;">
                Dear ${escapeHtml(data.customerName || 'Valued Customer')},
              </p>
              <p style="margin:0 0 24px 0; color:#9CA3AF; font-size:15px; line-height:1.5;">
                Please find your exclusive flight itinerary quote below. Should you have any questions or wish to proceed with this booking, please reply directly to this email.
              </p>
              ${flightDetailsHtml}
              <table style="width:100%; border-collapse:collapse; margin-top:24px; background-color:#0A0A0A; border-radius:8px; border:1px solid #D4AF37;">
                <tr>
                  <td style="padding:20px; text-align:center;">
                    <div style="color:#9CA3AF; font-size:13px; text-transform:uppercase; letter-spacing:1px; margin-bottom:8px;">Total Adult Selling Price</div>
                    <div style="color:#FCD34D; font-size:28px; font-weight:700;">${formattedPrice}</div>
                  </td>
                </tr>
              </table>
              <table style="width:100%; border-collapse:collapse; margin-top:32px; border-top:1px solid #374151; padding-top:24px;">
                <tr>
                  <td style="color:#9CA3AF; font-size:13px; line-height:1.5;">
                    <p style="margin:0 0 8px 0;">Warm regards,<br><strong style="color:#F9FAFB;">${escapeHtml(data.agentName || 'Travel Agent')}</strong><br>Executive Travel Agent</p>
                    <p style="margin:0; font-size:12px; color:#64748B;">
                      This quote is subject to availability and fare rules at the time of booking. Prices are not guaranteed until ticketed.
                    </p>
                  </td>
                </tr>
              </table>
            </td>
          </tr>
        </table>
      </td>
    </tr>
  </table>
</body>
</html>`;

  return {
    html: htmlTemplate,
    text: textParts.join('\n'),
  };
}