import {
  BadRequestException,
  ConflictException,
  ForbiddenException,
  Injectable,
  NotFoundException,
} from '@nestjs/common';
import { DataSource } from 'typeorm';
import type { AuthenticatedUser } from '../common/authenticated-request.js';
import { ClientsService } from '../clients/clients.service.js';
import {
  SmtpCryptoService,
} from '../users/smtp-crypto.js';
import { SmtpMailService } from '../users/smtp-mail.service.js';
import { buildPage, type PageParams } from '../common/pagination.js';
import {
  parseLeadFields,
  parseLeadFlightDetails,
  type LeadFieldsBody,
} from './lead-fields.js';
import { parseFlightOptionJson } from './flight-option-parser.js';
import type { ParsedFlightOption } from './flight-option-parser.js';

export const LEAD_STATUSES = [
  'new',
  'contacted',
  'qualified',
  'quoted',
  'won',
  'lost',
] as const;

type LeadRow = Record<string, unknown>;

/** Ids may arrive as JSON strings or numbers; anything else never matches. */
function idToString(value: unknown): string {
  return typeof value === 'string' ||
    typeof value === 'number' ||
    typeof value === 'bigint'
    ? String(value)
    : '';
}

const LEAD_COLUMNS = `
  id,
  customer_name AS customerName,
  customer_email AS customerEmail,
  customer_phone AS customerPhone,
  status,
  workflow_status AS workflowStatus,
  notes,
  created_at AS createdAt,
  assigned_agent_id AS assignedAgentId,
  assigned_at AS assignedAt,
  original_assigned_at AS originalAssignedAt,
  last_activity_at AS lastActivityAt,
  client_id AS clientId`;

/**
 * What agents may see about a lead BEFORE claiming it. Contact details
 * (email, phone) are deliberately left out so leads can't be poached.
 */
const POOL_COLUMNS = `
  id,
  customer_name AS customerName,
  source,
  status,
  notes,
  created_at AS createdAt`;

@Injectable()
export class LeadsService {
    constructor(
      private readonly dataSource: DataSource,
      private readonly clientsService: ClientsService,
      private readonly smtpCrypto: SmtpCryptoService,
      private readonly smtpMail: SmtpMailService,
    ) {}

  async count(user: AuthenticatedUser) {
    const isAdmin = user.role === 'admin';

    const rows = (await this.dataSource.query(
      isAdmin
        ? `SELECT COUNT(*) AS total FROM leads`
        : `SELECT COUNT(*) AS total FROM leads WHERE assigned_agent_id = ?`,
      isAdmin ? [] : [user.id],
    )) as Array<{ total: number | string }>;

    return { total: Number(rows[0]?.total ?? 0) };
  }


async list(user: AuthenticatedUser, paging: PageParams) {
  const isAdmin = user.role === 'admin';

  const countRows = (await this.dataSource.query(
    isAdmin
      ? `SELECT COUNT(*) AS total FROM leads`
      : `SELECT COUNT(*) AS total FROM leads WHERE assigned_agent_id = ?`,
    isAdmin ? [] : [user.id],
  )) as Array<{ total: number | string }>;

  const total = Number(countRows[0]?.total ?? 0);

  const leads = (await this.dataSource.query(
    isAdmin
      ? `SELECT ${LEAD_COLUMNS}
         FROM leads
         ORDER BY created_at DESC, id DESC
         LIMIT ? OFFSET ?`
      : `SELECT ${LEAD_COLUMNS}
         FROM leads
         WHERE assigned_agent_id = ?
         ORDER BY created_at DESC, id DESC
         LIMIT ? OFFSET ?`,
    isAdmin
      ? [paging.pageSize, paging.offset]
      : [user.id, paging.pageSize, paging.offset],
  )) as LeadRow[];

  if (leads.length === 0) {
    return buildPage(leads, total, paging);
  }

  const leadIds = leads.map((lead) => Number(lead.id));
  const placeholders = leadIds.map(() => '?').join(', ');


const assignedAgentIds = [
  ...new Set(
    leads
      .map((lead) => lead.assignedAgentId)
      .filter(
        (id): id is string | number =>
          typeof id === 'string' || typeof id === 'number',
      )
      .map(String),
  ),
];

  const agentRows = assignedAgentIds.length > 0
    ? ((await this.dataSource.query(
        `SELECT
          id,
          full_name AS assignedAgentName
        FROM users
        WHERE id IN (${assignedAgentIds.map(() => '?').join(', ')})`,
        assignedAgentIds,
      )) as Array<{
        id: number | string;
        assignedAgentName: string;
      }>)
    : [];

  const flightDetailsRows = (await this.dataSource.query(
    `SELECT
       lead_id AS leadId,
       adults,
       children,
       infants,
       cabin_class AS cabinClass
     FROM lead_flight_details
     WHERE lead_id IN (${placeholders})`,
    leadIds,
  )) as Array<{
    leadId: number | string;
    adults: number | string;
    children: number | string;
    infants: number | string;
    cabinClass: string;
  }>;

  const segmentRows = (await this.dataSource.query(
    `SELECT
       lead_id AS leadId,
       segment_number AS segmentNumber,
       origin_type AS originType,
       origin_code AS originCode,
       origin_name AS originName,
       destination_type AS destinationType,
       destination_code AS destinationCode,
       destination_name AS destinationName,
       departure_date AS departureDate
     FROM lead_flight_segments
     WHERE lead_id IN (${placeholders})
     ORDER BY lead_id ASC, segment_number ASC`,
    leadIds,
  )) as Array<{
    leadId: number | string;
    segmentNumber: number | string;
    originType: string;
    originCode: string;
    originName: string;
    destinationType: string;
    destinationCode: string;
    destinationName: string;
    departureDate: string | Date;
  }>;

  const agentsById = new Map(
    agentRows.map((agent) => [
      String(agent.id),
      agent.assignedAgentName,
    ]),
  );

  const flightDetailsByLeadId = new Map<
    string,
    {
      adults: number;
      children: number;
      infants: number;
      cabinClass: string;
      segments: Array<{
        segmentNumber: number;
        originType: string;
        originCode: string;
        originName: string;
        destinationType: string;
        destinationCode: string;
        destinationName: string;
        departureDate: string;
      }>;
    }
  >();

  for (const details of flightDetailsRows) {
    flightDetailsByLeadId.set(String(details.leadId), {
      adults: Number(details.adults),
      children: Number(details.children),
      infants: Number(details.infants),
      cabinClass: details.cabinClass,
      segments: [],
    });
  }

  for (const segment of segmentRows) {
    const details = flightDetailsByLeadId.get(String(segment.leadId));

    if (!details) continue;

    details.segments.push({
      segmentNumber: Number(segment.segmentNumber),
      originType: segment.originType,
      originCode: segment.originCode,
      originName: segment.originName,
      destinationType: segment.destinationType,
      destinationCode: segment.destinationCode,
      destinationName: segment.destinationName,
      departureDate:
        segment.departureDate instanceof Date
          ? segment.departureDate.toISOString().slice(0, 10)
          : String(segment.departureDate).slice(0, 10),
    });
  }

  const enrichedLeads = leads.map((lead) => ({
    ...lead,
    assignedAgentName: agentsById.get(String(lead.assignedAgentId)) ?? null,
    flightDetails: flightDetailsByLeadId.get(String(lead.id)) ?? null,
  }));

  return buildPage(enrichedLeads, total, paging);
}


  /** Unclaimed leads, oldest first, without contact details. */
  async listPool(paging: PageParams) {
    const countRows = (await this.dataSource.query(
      `SELECT COUNT(*) AS total FROM leads WHERE assigned_agent_id IS NULL`,
    )) as Array<{ total: number | string }>;

    const total = Number(countRows[0]?.total ?? 0);

    const leads = (await this.dataSource.query(
      `SELECT ${POOL_COLUMNS}
       FROM leads
       WHERE assigned_agent_id IS NULL
       ORDER BY created_at ASC, id ASC
       LIMIT ? OFFSET ?`,
      [paging.pageSize, paging.offset],
    )) as LeadRow[];

    return buildPage(leads, total, paging);
  }

  /**
   * Claimed leads (not won/lost) with no activity for `hours`. Admin report;
   * nothing is released automatically.
   */
  async listStale(hours: number, paging: PageParams) {
    const filter = `
      l.assigned_agent_id IS NOT NULL
      AND l.status NOT IN ('won', 'lost')
      AND l.last_activity_at < DATE_SUB(NOW(), INTERVAL ? HOUR)`;

    const countRows = (await this.dataSource.query(
      `SELECT COUNT(*) AS total FROM leads l WHERE ${filter}`,
      [hours],
    )) as Array<{ total: number | string }>;

    const total = Number(countRows[0]?.total ?? 0);

    const leads = (await this.dataSource.query(
      `SELECT
         l.id,
         l.customer_name AS customerName,
         l.status,
         l.assigned_agent_id AS assignedAgentId,
         u.full_name AS assignedAgentName,
         l.assigned_at AS assignedAt,
         l.last_activity_at AS lastActivityAt
       FROM leads l
       JOIN users u ON u.id = l.assigned_agent_id
       WHERE ${filter}
       ORDER BY l.last_activity_at ASC, l.id ASC
       LIMIT ? OFFSET ?`,
      [hours, paging.pageSize, paging.offset],
    )) as LeadRow[];

    return buildPage(leads, total, paging);
  }

    async create(user: AuthenticatedUser, body: LeadFieldsBody) {
    const fields = parseLeadFields(body);
    const assignedAgentId = await this.resolveAssignedAgent(user, body);

    const insertId = await this.clientsService.runInClientTransaction(
      {
        fullName: fields.customerName,
        email: fields.customerEmail,
        phone: fields.customerPhone,
      },
      user.id,
      async (manager, clientId) => {
        const result = (await manager.query(
          `INSERT INTO leads (
            assigned_agent_id,
            assigned_at,
            original_assigned_at,
            client_id,
            customer_name,
            customer_email,
            customer_phone,
            status,
            workflow_status,
            notes
          ) VALUES (
            ?,
            ${assignedAgentId ? 'NOW()' : 'NULL'},
            ${assignedAgentId ? 'NOW()' : 'NULL'},
            ?, ?, ?, ?, 'new', 'new', ?
          )`,
          [
            assignedAgentId,
            clientId,
            fields.customerName,
            fields.customerEmail,
            fields.customerPhone,
            fields.notes,
          ],
        )) as { insertId: number | string };

        const leadId = result.insertId;
        const flightDetails = fields.flightDetails;

        if (flightDetails) {
          await manager.query(
            `INSERT INTO lead_flight_details (
              lead_id,
              adults,
              children,
              infants,
              cabin_class
            ) VALUES (?, ?, ?, ?, ?)`,
            [
              leadId,
              flightDetails.adults,
              flightDetails.children,
              flightDetails.infants,
              flightDetails.cabinClass,
            ],
          );

          for (const [index, segment] of flightDetails.segments.entries()) {
            await manager.query(
              `INSERT INTO lead_flight_segments (
                lead_id,
                segment_number,
                origin_type,
                origin_code,
                origin_name,
                destination_type,
                destination_code,
                destination_name,
                departure_date
              ) VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?)`,
              [
                leadId,
                index + 1,
                segment.originType,
                segment.originCode,
                segment.originName,
                segment.destinationType,
                segment.destinationCode,
                segment.destinationName,
                segment.departureDate,
              ],
            );
          }
        }

        return leadId;
      },
    );

    return { data: await this.findById(insertId) };
  }

  /**
   * Claims a pool lead for the caller. The UPDATE only succeeds while the lead
   * is still unassigned, so when several agents click at once the database
   * picks exactly one winner and the rest get 409.
   */
  async claim(user: AuthenticatedUser, id: string) {
    const result = (await this.dataSource.query(
      `UPDATE leads
       SET assigned_agent_id = ?,
           assigned_at = NOW(),
           original_assigned_at = COALESCE(original_assigned_at, NOW()),
           last_activity_at = NOW()
       WHERE id = ? AND assigned_agent_id IS NULL`,
      [user.id, id],
    )) as { affectedRows?: number };

    if (!result?.affectedRows) {
      await this.assertExists(id);
      throw new ConflictException('This lead has already been claimed.');
    }

    return { data: await this.findById(id) };
  }

  /** Admin: send a claimed lead back to the pool. */
  async release(id: string) {
    const result = (await this.dataSource.query(
      `UPDATE leads
       SET assigned_agent_id = NULL,
           assigned_at = NULL,
           last_activity_at = NOW()
       WHERE id = ? AND assigned_agent_id IS NOT NULL`,
      [id],
    )) as { affectedRows?: number };

    if (!result?.affectedRows) {
      await this.assertExists(id);
      throw new ConflictException('This lead is already in the pool.');
    }

    return { data: await this.findById(id) };
  }

  /** Admin: give a lead (claimed or in the pool) to a specific active agent. */
  async reassign(id: string, agentId: unknown) {
    const requestedId = idToString(agentId);

    if (!/^[1-9]\d*$/.test(requestedId)) {
      throw new BadRequestException('Invalid agent ID.');
    }

    await this.assertExists(id);
    const assignedAgentId = await this.requireActiveAgent(requestedId);

    await this.dataSource.query(
      `UPDATE leads
       SET assigned_agent_id = ?,
           assigned_at = NOW(),
           original_assigned_at = COALESCE(original_assigned_at, NOW()),
           last_activity_at = NOW()
       WHERE id = ?`,
      [assignedAgentId, id],
    );

    return { data: await this.findById(id) };
  }

  async updateStatus(user: AuthenticatedUser, id: string, status: unknown) {
    if (
      typeof status !== 'string' ||
      !(LEAD_STATUSES as readonly string[]).includes(status)
    ) {
      throw new BadRequestException('Invalid lead status.');
    }

    await this.assertCanAccess(user, id);

    await this.dataSource.query(
      `UPDATE leads SET status = ?, last_activity_at = NOW() WHERE id = ?`,
      [status, id],
    );

    return { data: await this.findById(id) };
  }

  async updateDetails(
    user: AuthenticatedUser,
    id: string,
    body: LeadFieldsBody,
  ) {
    const fields = parseLeadFields(body);

    await this.assertCanAccess(user, id);

    await this.dataSource.query(
      `UPDATE leads
       SET customer_name = ?,
           customer_email = ?,
           customer_phone = ?,
           notes = ?,
           last_activity_at = NOW()
       WHERE id = ?`,
      [
        fields.customerName,
        fields.customerEmail,
        fields.customerPhone,
        fields.notes,
        id,
      ],
    );

    return { data: await this.findById(id) };
  }

  async updateFlightDetails(
    user: AuthenticatedUser,
    id: string,
    value: unknown,
  ) {
    const flightDetails = parseLeadFlightDetails(value);

    await this.assertCanAccess(user, id);

    await this.dataSource.transaction(async (manager) => {
      if (!flightDetails) {
        await manager.query(
          `DELETE FROM lead_flight_segments WHERE lead_id = ?`,
          [id],
        );

        await manager.query(
          `DELETE FROM lead_flight_details WHERE lead_id = ?`,
          [id],
        );
      } else {
        await manager.query(
          `INSERT INTO lead_flight_details (
            lead_id,
            adults,
            children,
            infants,
            cabin_class
          ) VALUES (?, ?, ?, ?, ?)
          ON DUPLICATE KEY UPDATE
            adults = VALUES(adults),
            children = VALUES(children),
            infants = VALUES(infants),
            cabin_class = VALUES(cabin_class),
            updated_at = NOW()`,
          [
            id,
            flightDetails.adults,
            flightDetails.children,
            flightDetails.infants,
            flightDetails.cabinClass,
          ],
        );

        await manager.query(
          `DELETE FROM lead_flight_segments WHERE lead_id = ?`,
          [id],
        );

        for (const [index, segment] of flightDetails.segments.entries()) {
          await manager.query(
            `INSERT INTO lead_flight_segments (
              lead_id,
              segment_number,
              origin_type,
              origin_code,
              origin_name,
              destination_type,
              destination_code,
              destination_name,
              departure_date
            ) VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?)`,
            [
              id,
              index + 1,
              segment.originType,
              segment.originCode,
              segment.originName,
              segment.destinationType,
              segment.destinationCode,
              segment.destinationName,
              segment.departureDate,
            ],
          );
        }
      }

      await manager.query(
        `UPDATE leads
         SET last_activity_at = NOW()
         WHERE id = ?`,
        [id],
      );
    });

    return this.getById(user, id);
  }

  /**
   * Admins: omit `assignedAgentId` (or send null) to put the lead in the pool,
   * or pass an active agent's id. Agents: always themselves.
   */
  private async resolveAssignedAgent(
    user: AuthenticatedUser,
    body: LeadFieldsBody,
  ): Promise<string | null> {
    const requested = body?.assignedAgentId;

    if (user.role === 'admin') {
      if (requested === undefined || requested === null) {
        return null;
      }

      const requestedId = idToString(requested);

      if (!/^[1-9]\d*$/.test(requestedId)) {
        throw new BadRequestException('Invalid assigned agent ID.');
      }

      return this.requireActiveAgent(requestedId);
    }

    if (requested !== undefined && idToString(requested) !== user.id) {
      throw new ForbiddenException(
        'Agents can only assign leads to themselves.',
      );
    }

    return user.id;
  }

  private async requireActiveAgent(id: string): Promise<string> {
    const agents = (await this.dataSource.query(
      `SELECT id
       FROM users
       WHERE id = ? AND role = 'agent' AND status = 'active'
       LIMIT 1`,
      [id],
    )) as Array<{ id: string | number | bigint }>;

    if (!agents.length) {
      throw new BadRequestException(
        'The assigned agent does not exist or is not active.',
      );
    }

    return String(agents[0].id);
  }

  private async assertExists(id: string) {
    const rows = (await this.dataSource.query(
      `SELECT id FROM leads WHERE id = ? LIMIT 1`,
      [id],
    )) as unknown[];

    if (!rows.length) {
      throw new NotFoundException('Lead not found.');
    }
  }

    async getById(user: AuthenticatedUser, id: string) {
    await this.assertCanAccess(user, id);

    const lead = await this.findById(id);

    if (!lead) {
      throw new NotFoundException('Lead not found.');
    }

    const agentRows = lead.assignedAgentId
      ? await this.dataSource.query(
          `SELECT full_name AS assignedAgentName
           FROM users
           WHERE id = ?
           LIMIT 1`,
          [lead.assignedAgentId],
        )
      : [];

    const flightDetailsRows = await this.dataSource.query(
      `SELECT
         adults,
         children,
         infants,
         cabin_class AS cabinClass
       FROM lead_flight_details
       WHERE lead_id = ?
       LIMIT 1`,
      [id],
    );

    const segmentRows = (await this.dataSource.query(
      `SELECT
        segment_number AS segmentNumber,
        origin_type AS originType,
        origin_code AS originCode,
        origin_name AS originName,
        destination_type AS destinationType,
        destination_code AS destinationCode,
        destination_name AS destinationName,
        departure_date AS departureDate
      FROM lead_flight_segments
      WHERE lead_id = ?
      ORDER BY segment_number ASC`,
      [id],
    )) as Array<{
      segmentNumber: number | string;
      originType: string;
      originCode: string;
      originName: string;
      destinationType: string;
      destinationCode: string;
      destinationName: string;
      departureDate: string | Date;
    }>;

    const flightDetails = flightDetailsRows[0]
      ? {
          adults: Number(flightDetailsRows[0].adults),
          children: Number(flightDetailsRows[0].children),
          infants: Number(flightDetailsRows[0].infants),
          cabinClass: flightDetailsRows[0].cabinClass,
          segments: segmentRows.map((segment) => ({
            ...segment,
            segmentNumber: Number(segment.segmentNumber),
            departureDate:
              segment.departureDate instanceof Date
                ? segment.departureDate.toISOString().slice(0, 10)
                : String(segment.departureDate).slice(0, 10),
          })),
        }
      : null;

    return {
      data: {
        ...lead,
        assignedAgentName: agentRows[0]?.assignedAgentName ?? null,
        flightDetails,
      },
    };
  }

  

  async listFlightOptions(user: AuthenticatedUser, leadId: string) {
    await this.assertCanAccessFlightOptions(user, leadId);

    const rows = await this.dataSource.query(
      `SELECT
         id,
         lead_id AS leadId,
         itinerary,
         currency,
         adult_net_price AS adultNetPrice,
         adult_selling_price AS adultSellingPrice,
         created_by AS createdBy,
         updated_by AS updatedBy,
         created_at AS createdAt,
         updated_at AS updatedAt
       FROM flight_options
       WHERE lead_id = ?
       ORDER BY created_at ASC, id ASC`,
      [leadId],
    );

    const mappings = (await this.dataSource.query(
      `SELECT airline_code AS code, airline_name AS name,
              logo_filename AS logoFilename
       FROM airline_mappings`,
    )) as Array<{
      code: string;
      name: string;
      logoFilename: string;
    }>;

    const mappingsByCode = new Map(
      mappings.map((mapping) => [mapping.code, mapping]),
    );

    return {
      data: rows.map((row: Record<string, unknown>) => {
        const itinerary =
          typeof row.itinerary === 'string'
            ? JSON.parse(row.itinerary)
            : row.itinerary;

        if (
          itinerary &&
          typeof itinerary === 'object' &&
          'slices' in itinerary &&
          Array.isArray(itinerary.slices)
        ) {
          for (const slice of itinerary.slices) {
            if (!Array.isArray(slice.segments)) continue;

            for (const segment of slice.segments) {
              const carrier = segment.marketingCarrier;

              if (carrier && typeof carrier.code === 'string') {
                const mapping = mappingsByCode.get(
                  carrier.code.toUpperCase(),
                );

                if (mapping) {
                  carrier.displayName = mapping.name;
                  carrier.logoUrl = `/airlines/${encodeURIComponent(mapping.logoFilename)}`;
                }
              }

              const operatingCarrier = segment.operatingCarrier;

              if (
                operatingCarrier &&
                typeof operatingCarrier.code === 'string'
              ) {
                const mapping = mappingsByCode.get(
                  operatingCarrier.code.toUpperCase(),
                );

                if (mapping) {
                  operatingCarrier.displayName = mapping.name;
                  operatingCarrier.logoUrl = `/airlines/${encodeURIComponent(mapping.logoFilename)}`;
                }
              }
            }
          }
        }

        return {
          ...row,
          itinerary,
          adultNetPrice: Number(row.adultNetPrice),
          adultSellingPrice: Number(row.adultSellingPrice),
        };
      }),
    };
  }


  async createFlightOption(
    user: AuthenticatedUser,
    leadId: string,
    body: {
      jsonText?: unknown;
      adultNetPrice?: unknown;
      adultSellingPrice?: unknown;
    },
  ) {
    await this.assertCanAccessFlightOptions(user, leadId);

    const itinerary = parseFlightOptionJson(body?.jsonText);

    const adultNetPrice = Number(body?.adultNetPrice);
    const adultSellingPrice = Number(body?.adultSellingPrice);

    if (
      body?.adultNetPrice === undefined ||
      body?.adultNetPrice === null ||
      body?.adultNetPrice === '' ||
      !Number.isFinite(adultNetPrice) ||
      adultNetPrice < 0
    ) {
      throw new BadRequestException(
        'Adult NET price must be a valid non-negative amount.',
      );
    }

    if (
      body?.adultSellingPrice === undefined ||
      body?.adultSellingPrice === null ||
      body?.adultSellingPrice === '' ||
      !Number.isFinite(adultSellingPrice) ||
      adultSellingPrice < 0
    ) {
      throw new BadRequestException(
        'Adult Selling Price must be a valid non-negative amount.',
      );
    }

    if (
      !/^\d+(\.\d{1,2})?$/.test(String(body.adultNetPrice)) ||
      !/^\d+(\.\d{1,2})?$/.test(String(body.adultSellingPrice))
    ) {
      throw new BadRequestException(
        'Prices may contain no more than two decimal places.',
      );
    }

    const result = await this.dataSource.query(
      `INSERT INTO flight_options (
         lead_id,
         itinerary,
         currency,
         adult_net_price,
         adult_selling_price,
         created_by,
         updated_by
       )
       VALUES (?, ?, 'USD', ?, ?, ?, ?)`,
      [
        leadId,
        JSON.stringify(itinerary),
        adultNetPrice,
        adultSellingPrice,
        user.id,
        user.id,
      ],
    );

    const insertId = result.insertId;

    const rows = await this.dataSource.query(
      `SELECT
         id,
         lead_id AS leadId,
         itinerary,
         currency,
         adult_net_price AS adultNetPrice,
         adult_selling_price AS adultSellingPrice,
         created_by AS createdBy,
         updated_by AS updatedBy,
         created_at AS createdAt,
         updated_at AS updatedAt
       FROM flight_options
       WHERE id = ? AND lead_id = ?
       LIMIT 1`,
      [insertId, leadId],
    );

    return {
      data: {
        ...rows[0],
        itinerary:
          typeof rows[0].itinerary === 'string'
            ? JSON.parse(rows[0].itinerary)
            : rows[0].itinerary,
        adultNetPrice: Number(rows[0].adultNetPrice),
        adultSellingPrice: Number(rows[0].adultSellingPrice),
      },
    };
  }

  
  async updateFlightOption(
    user: AuthenticatedUser,
    leadId: string,
    optionId: string,
    body: {
      jsonText?: unknown;
      adultNetPrice?: unknown;
      adultSellingPrice?: unknown;
    },
  ) {
    await this.assertCanAccessFlightOptions(user, leadId);

    const existing = await this.dataSource.query(
      `SELECT id
       FROM flight_options
       WHERE id = ? AND lead_id = ?
       LIMIT 1`,
      [optionId, leadId],
    );

    if (!existing.length) {
      throw new NotFoundException('Flight Option not found.');
    }

    const itinerary = parseFlightOptionJson(body?.jsonText);

    const adultNetPrice = Number(body?.adultNetPrice);
    const adultSellingPrice = Number(body?.adultSellingPrice);

    if (
      body?.adultNetPrice === undefined ||
      body?.adultNetPrice === null ||
      body?.adultNetPrice === '' ||
      !Number.isFinite(adultNetPrice) ||
      adultNetPrice < 0
    ) {
      throw new BadRequestException(
        'Adult NET price must be a valid non-negative amount.',
      );
    }

    if (
      body?.adultSellingPrice === undefined ||
      body?.adultSellingPrice === null ||
      body?.adultSellingPrice === '' ||
      !Number.isFinite(adultSellingPrice) ||
      adultSellingPrice < 0
    ) {
      throw new BadRequestException(
        'Adult Selling Price must be a valid non-negative amount.',
      );
    }

    if (
      !/^\d+(\.\d{1,2})?$/.test(String(body.adultNetPrice)) ||
      !/^\d+(\.\d{1,2})?$/.test(String(body.adultSellingPrice))
    ) {
      throw new BadRequestException(
        'Prices may contain no more than two decimal places.',
      );
    }

    await this.dataSource.query(
      `UPDATE flight_options
       SET itinerary = ?,
           adult_net_price = ?,
           adult_selling_price = ?,
           updated_by = ?,
           updated_at = CURRENT_TIMESTAMP
       WHERE id = ? AND lead_id = ?`,
      [
        JSON.stringify(itinerary),
        adultNetPrice,
        adultSellingPrice,
        user.id,
        optionId,
        leadId,
      ],
    );

    const rows = await this.dataSource.query(
      `SELECT
         id,
         lead_id AS leadId,
         itinerary,
         currency,
         adult_net_price AS adultNetPrice,
         adult_selling_price AS adultSellingPrice,
         created_by AS createdBy,
         updated_by AS updatedBy,
         created_at AS createdAt,
         updated_at AS updatedAt
       FROM flight_options
       WHERE id = ? AND lead_id = ?
       LIMIT 1`,
      [optionId, leadId],
    );

    return {
      data: {
        ...rows[0],
        itinerary:
          typeof rows[0].itinerary === 'string'
            ? JSON.parse(rows[0].itinerary)
            : rows[0].itinerary,
        adultNetPrice: Number(rows[0].adultNetPrice),
        adultSellingPrice: Number(rows[0].adultSellingPrice),
      },
    };
  }

  private async assertCanAccessFlightOptions(
    user: AuthenticatedUser,
    leadId: string,
  ) {
    const canAccessAllLeads =
      user.role === 'admin' ||
      (user.role === 'agent' && user.isManager === true);

    const rows = await this.dataSource.query(
      canAccessAllLeads
        ? `SELECT id FROM leads WHERE id = ? LIMIT 1`
        : `SELECT id
           FROM leads
           WHERE id = ? AND assigned_agent_id = ?
           LIMIT 1`,
      canAccessAllLeads ? [leadId] : [leadId, user.id],
    );

    if (!rows.length) {
      throw new NotFoundException('Lead not found.');
    }
  }

    async sendFlightOptionQuote(
    user: AuthenticatedUser,
    leadId: string,
    optionId: string,
    body: {
      recipientEmail?: unknown;
    },
  ) {
    await this.assertCanAccessFlightOptions(user, leadId);

    const recipientEmail =
      typeof body?.recipientEmail === 'string'
        ? body.recipientEmail.trim().toLowerCase()
        : '';

    if (
      !recipientEmail ||
      !/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(recipientEmail)
    ) {
      throw new BadRequestException(
        'Please select a valid customer email address.',
      );
    }

    const rows = await this.dataSource.query(
      `SELECT
         l.id AS leadId,
         l.client_id AS clientId,
         l.assigned_agent_id AS assignedAgentId,
         u.email AS agentEmail,
         u.full_name AS agentName,
         u.smtp_password_encrypted AS smtpPasswordEncrypted,
         fo.itinerary,
         fo.adult_selling_price AS adultSellingPrice,
         fo.currency
       FROM leads l
       LEFT JOIN users u
         ON u.id = l.assigned_agent_id
       INNER JOIN flight_options fo
         ON fo.lead_id = l.id
       WHERE l.id = ?
         AND fo.id = ?
       LIMIT 1`,
      [leadId, optionId],
    );

    if (!rows.length) {
      throw new NotFoundException(
        'Flight Option not found.',
      );
    }

    const option = rows[0];

    if (!option.assignedAgentId) {
      throw new ConflictException(
        'This Lead has no assigned Agent. Assign the Lead before sending a quote.',
      );
    }

    if (
      !option.agentEmail ||
      !option.smtpPasswordEncrypted
    ) {
      throw new ConflictException(
        'The assigned Agent does not have SMTP credentials configured.',
      );
    }

    const contactRows = await this.dataSource.query(
      `SELECT contact_value AS contactValue
       FROM client_contacts
       WHERE client_id = ?
         AND contact_type = 'email'
         AND normalized_value = ?
         AND is_active = 1
       LIMIT 1`,
      [option.clientId, recipientEmail],
    );

    if (!contactRows.length) {
      throw new BadRequestException(
        'The selected email address is not an active email contact for this customer.',
      );
    }

    let itinerary: ParsedFlightOption;

    try {
      itinerary =
        typeof option.itinerary === 'string'
          ? JSON.parse(option.itinerary)
          : option.itinerary;
    } catch {
      throw new ConflictException(
        'The saved flight itinerary could not be read.',
      );
    }

    if (
      !itinerary ||
      !Array.isArray(itinerary.slices) ||
      !itinerary.slices.length
    ) {
      throw new ConflictException(
        'The saved flight itinerary is invalid.',
      );
    }

    const escapeHtml = (value: unknown): string =>
      String(value ?? '').replace(
        /[&<>"']/g,
        (character) => {
          const entities: Record<string, string> = {
            '&': '&amp;',
            '<': '&lt;',
            '>': '&gt;',
            '"': '&quot;',
            "'": '&#39;',
          };

          return entities[character];
        },
      );

    const formatDuration = (minutes: number): string => {
      const hours = Math.floor(minutes / 60);
      const remainingMinutes = minutes % 60;

      return hours
        ? `${hours}h ${remainingMinutes}m`
        : `${remainingMinutes}m`;
    };

    const textParts: string[] = [
      'Your Flight Itinerary',
      '',
    ];

    const htmlParts: string[] = [
      '<h2>Your Flight Itinerary</h2>',
    ];

    itinerary.slices.forEach((slice, sliceIndex) => {
      htmlParts.push(
        `<h3>Journey ${sliceIndex + 1}: ` +
        `${escapeHtml(slice.origin.city ?? slice.origin.code)} ` +
        `to ${escapeHtml(slice.destination.city ?? slice.destination.code)}</h3>`,
      );

      textParts.push(
        `Journey ${sliceIndex + 1}: ${slice.origin.code} to ${slice.destination.code}`,
      );

      slice.segments.forEach((segment) => {
        segment.legs.forEach((leg) => {
          const carrier =
            segment.marketingCarrier.sourceName;

          const flightNumber =
            `${segment.marketingCarrier.code} ${segment.marketingFlightNumber}`;

          const origin =
            `${leg.origin.city ? `${leg.origin.city} ` : ''}` +
            `${leg.origin.code}`;

          const destination =
            `${leg.destination.city ? `${leg.destination.city} ` : ''}` +
            `${leg.destination.code}`;

          htmlParts.push(`
            <table style="width:100%;border-collapse:collapse;margin:12px 0;">
              <tr>
                <td style="padding:8px;border:1px solid #ddd;">
                  <strong>${escapeHtml(carrier)} ${escapeHtml(flightNumber)}</strong>
                  <br>${escapeHtml(origin)} → ${escapeHtml(destination)}
                </td>
              </tr>
              <tr>
                <td style="padding:8px;border:1px solid #ddd;">
                  Departure: ${escapeHtml(leg.departureAt)}
                  <br>
                  Arrival: ${escapeHtml(leg.arrivalAt)}
                  <br>
                  Duration: ${escapeHtml(formatDuration(leg.durationMinutes))}
                </td>
              </tr>
            </table>
          `);

          textParts.push(
            `${carrier} ${flightNumber}`,
            `${origin} to ${destination}`,
            `Departure: ${leg.departureAt}`,
            `Arrival: ${leg.arrivalAt}`,
            `Duration: ${formatDuration(leg.durationMinutes)}`,
            '',
          );

          if (leg.layoverAfterMinutes !== null) {
            const layover =
              formatDuration(leg.layoverAfterMinutes);

            htmlParts.push(`
              <p style="margin:8px 0;color:#555;">
                Connecting flight · ${escapeHtml(layover)}
                ${leg.layoverAirport
                  ? `at ${escapeHtml(leg.layoverAirport)}`
                  : ''}
              </p>
            `);

            textParts.push(
              `Connection: ${layover}` +
              (leg.layoverAirport
                ? ` at ${leg.layoverAirport}`
                : ''),
              '',
            );
          }
        });
      });
    });

    const sellingPrice = Number(option.adultSellingPrice);

    if (!Number.isFinite(sellingPrice)) {
      throw new ConflictException(
        'The saved selling price is invalid.',
      );
    }

    const currency = escapeHtml(option.currency || 'USD');

    htmlParts.push(`
      <hr>
      <h3>Adult Selling Price</h3>
      <p style="font-size:20px;font-weight:bold;">
        ${currency} ${sellingPrice.toFixed(2)}
      </p>
    `);

    textParts.push(
      'Adult Selling Price',
      `${option.currency || 'USD'} ${sellingPrice.toFixed(2)}`,
    );

    let smtpPassword: string;

    try {
      smtpPassword = this.smtpCrypto.decrypt(
        option.smtpPasswordEncrypted,
      );
    } catch {
      throw new ConflictException(
        'Unable to access the assigned Agent SMTP credentials. Contact the administrator.',
      );
    }

    const result = await this.smtpMail.sendMail({
      fromName: option.agentName,
      fromEmail: option.agentEmail,
      password: smtpPassword,
      to: contactRows[0].contactValue,
      subject: `Flight Itinerary Quote - Lead #${leadId}`,
      html: `
        <div style="font-family:Arial,sans-serif;max-width:700px;margin:auto;">
          ${htmlParts.join('')}
        </div>
      `,
      text: textParts.join('\n'),
    });

    return {
      message: 'Flight quote sent successfully.',
      messageId: result.messageId,
    };
  }


  /** 404 if the lead does not exist or is not visible to this user. */
  private async assertCanAccess(user: AuthenticatedUser, id: string) {
    const isAdmin = user.role === 'admin';

    const rows = (await this.dataSource.query(
      isAdmin
        ? `SELECT id FROM leads WHERE id = ? LIMIT 1`
        : `SELECT id FROM leads WHERE id = ? AND assigned_agent_id = ? LIMIT 1`,
      isAdmin ? [id] : [id, user.id],
    )) as Array<{ id: string | number | bigint }>;

    if (!rows.length) {
      throw new NotFoundException('Lead not found.');
    }
  }

  private async findById(id: string | number): Promise<LeadRow | undefined> {
    const rows = (await this.dataSource.query(
      `SELECT ${LEAD_COLUMNS}
       FROM leads
       WHERE id = ?
       LIMIT 1`,
      [id],
    )) as LeadRow[];

    return rows[0];
  }
}