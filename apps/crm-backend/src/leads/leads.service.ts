import {
  BadRequestException,
  ConflictException,
  ForbiddenException,
  Injectable,
  NotFoundException,
  UnauthorizedException,
} from '@nestjs/common';
import { DataSource } from 'typeorm';
import type { AuthenticatedUser } from '../common/authenticated-request.js';
import { ClientsService } from '../clients/clients.service.js';
import {
  SmtpCryptoService,
} from '../users/smtp-crypto.js';
import { SmtpMailService } from '../users/smtp-mail.service.js';
import { buildPage, type PageParams, type ListQueryParams, STATUS_VIEW_PAGE_SIZE, DEFAULT_PAGE_SIZE } from '../common/pagination.js';
import {
  parseLeadFields,
  parseLeadFlightDetails,
  type LeadFieldsBody,
} from './lead-fields.js';
import { parseFlightOptionJson } from './flight-option-parser.js';
import type { ParsedFlightOption } from './flight-option-parser.js';
import { generateFlightQuoteEmail, type QuoteEmailData } from './flight-quote-email.template.js';
import { SettingsService } from '../settings/settings.service.js';

export const WORKFLOW_STATUSES = [
  'new',
  'processing',
  'sold',
  'closed',
] as const;

export const CLOSING_REASONS = [
  'not_interested',
  'budget',
  'timing',
  'competitor',
  'no_response',
  'duplicate',
  'other',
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
  workflow_status AS workflowStatus,
  notes,
  created_at AS createdAt,
  assigned_agent_id AS assignedAgentId,
  assigned_at AS assignedAt,
  original_assigned_at AS originalAssignedAt,
  last_activity_at AS lastActivityAt,
  closed_at AS closedAt,
  client_id AS clientId`;

/**
 * What agents may see about a lead BEFORE claiming it. Contact details
 * (email, phone) are deliberately left out so leads can't be poached.
 */
const POOL_COLUMNS = `
  id,
  customer_name AS customerName,
  customer_email AS customerEmail,
  customer_phone AS customerPhone,
  source,
  workflow_status AS workflowStatus,
  notes,
  created_at AS createdAt`;

@Injectable()
export class LeadsService {
    constructor(
      private readonly dataSource: DataSource,
      private readonly clientsService: ClientsService,
      private readonly smtpCrypto: SmtpCryptoService,
      private readonly smtpMail: SmtpMailService,
      private readonly settingsService: SettingsService,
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


async list(user: AuthenticatedUser, params: ListQueryParams) {
  const isAdmin = user.role === 'admin';
  const isManager = user.role === 'agent' && user.isManager === true;
  const canSeeAll = isAdmin || isManager;

  // Use 50 per page for status views, 10 for default
  const pageSize = params.pageSize ?? (params.workflowStatus ? STATUS_VIEW_PAGE_SIZE : DEFAULT_PAGE_SIZE);
  const offset = (params.page - 1) * pageSize;

  // Build WHERE conditions
  const whereConditions: string[] = [];
  const countParams: unknown[] = [];
  const selectParams: unknown[] = [];

  // Role-based filtering: agents only see their assigned leads unless admin/manager
  if (!canSeeAll) {
    whereConditions.push(`l.assigned_agent_id = ?`);
    countParams.push(user.id);
    selectParams.push(user.id);
  }

  // Agent filter (admin/manager only)
  if (canSeeAll && params.agentId) {
    whereConditions.push(`l.assigned_agent_id = ?`);
    countParams.push(params.agentId);
    selectParams.push(params.agentId);
  }

  // Workflow status filter (supports comma-separated values like "new,processing")
  if (params.workflowStatus) {
    const statuses = params.workflowStatus.split(',').map(s => s.trim()).filter(Boolean);
    if (statuses.length === 1) {
      whereConditions.push(`l.workflow_status = ?`);
      countParams.push(statuses[0]);
      selectParams.push(statuses[0]);
    } else if (statuses.length > 1) {
      const placeholders = statuses.map(() => '?').join(',');
      whereConditions.push(`l.workflow_status IN (${placeholders})`);
      countParams.push(...statuses);
      selectParams.push(...statuses);
    }
  }

  // Search by customer name
  if (params.search?.trim()) {
    whereConditions.push(`l.customer_name LIKE ?`);
    const searchTerm = `%${params.search.trim()}%`;
    countParams.push(searchTerm);
    selectParams.push(searchTerm);
  }

  // Departure date filter (from flight segments)
  if (params.departureDate) {
    whereConditions.push(`EXISTS (
      SELECT 1 FROM lead_flight_segments lfs
      WHERE lfs.lead_id = l.id
      AND DATE(lfs.departure_date) = ?
    )`);
    countParams.push(params.departureDate);
    selectParams.push(params.departureDate);
  }

  const whereClause = whereConditions.length > 0 ? `WHERE ${whereConditions.join(' AND ')}` : '';

  // Count total
  const countRows = (await this.dataSource.query(
    `SELECT COUNT(*) AS total FROM leads l ${whereClause}`,
    countParams,
  )) as Array<{ total: number | string }>;

  const total = Number(countRows[0]?.total ?? 0);

  // Determine sort order
  const sortField = params.sort ?? 'created_at';
  const sortOrder = params.order ?? 'DESC';
  const validSortFields = ['created_at', 'id', 'customer_name', 'workflow_status', 'assigned_at', 'closed_at'];
  const safeSortField = validSortFields.includes(sortField) ? sortField : 'created_at';
  const safeSortOrder = sortOrder === 'ASC' ? 'ASC' : 'DESC';

  // Special handling for Sold/Closed views - sort by status change date
  // We'll use a subquery to get the latest status change timestamp
  let orderByClause = `ORDER BY l.${safeSortField} ${safeSortOrder}, l.id ${safeSortOrder}`;

  // For sold/closed views, sort by when the lead entered that workflow status
  // For closed leads, use closed_at; for sold leads, use assigned_at
  if (params.workflowStatus === 'closed') {
    orderByClause = `ORDER BY l.closed_at ${safeSortOrder}, l.created_at ${safeSortOrder}, l.id ${safeSortOrder}`;
  } else if (params.workflowStatus === 'sold') {
    orderByClause = `ORDER BY l.assigned_at ${safeSortOrder}, l.created_at ${safeSortOrder}, l.id ${safeSortOrder}`;
  }

  // Select leads with pagination
  const leads = (await this.dataSource.query(
    `SELECT ${LEAD_COLUMNS}
     FROM leads l
     ${whereClause}
     ${orderByClause}
     LIMIT ? OFFSET ?`,
    [...selectParams, pageSize, offset],
  )) as LeadRow[];

  if (leads.length === 0) {
    return buildPage(leads, total, { page: params.page, pageSize, offset });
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

  return buildPage(enrichedLeads, total, { page: params.page, pageSize, offset });
}


  /** Unclaimed leads, oldest first, without contact details. Closed leads are excluded. */
  async listPool(paging: PageParams) {
    const countRows = (await this.dataSource.query(
      `SELECT COUNT(*) AS total FROM leads WHERE assigned_agent_id IS NULL AND workflow_status != 'closed'`,
    )) as Array<{ total: number | string }>;

    const total = Number(countRows[0]?.total ?? 0);

    const poolLeads = (await this.dataSource.query(
      `SELECT ${POOL_COLUMNS}
       FROM leads
       WHERE assigned_agent_id IS NULL AND workflow_status != 'closed'
       ORDER BY created_at ASC, id ASC
       LIMIT ? OFFSET ?`,
      [paging.pageSize, paging.offset],
    )) as LeadRow[];

    if (poolLeads.length === 0) {
      return buildPage([], total, paging);
    }

    const leadIds = poolLeads.map((lead) => String(lead.id));
    const placeholders = leadIds.map(() => '?').join(', ');

    // Fetch flight details for pool leads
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

    // Fetch flight segments for pool leads
    const segmentRows = (await this.dataSource.query(
      `SELECT
         lead_id AS leadId,
         segment_number AS segmentNumber,
         origin_code AS originCode,
         destination_code AS destinationCode,
         departure_date AS departureDate
       FROM lead_flight_segments
       WHERE lead_id IN (${placeholders})
       ORDER BY lead_id ASC, segment_number ASC`,
      leadIds,
    )) as Array<{
      leadId: number | string;
      segmentNumber: number | string;
      originCode: string;
      destinationCode: string;
      departureDate: string | Date;
    }>;

    // Build flight details map
    const flightDetailsByLeadId = new Map<
      string,
      {
        adults: number;
        children: number;
        infants: number;
        cabinClass: string;
        segments: Array<{
          segmentNumber: number;
          originCode: string;
          destinationCode: string;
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
        originCode: segment.originCode,
        destinationCode: segment.destinationCode,
        departureDate: String(segment.departureDate),
      });
    }

    // Enrich pool leads with flight details
    const enrichedLeads = poolLeads.map((lead) => {
      const flightDetails = flightDetailsByLeadId.get(String(lead.id));
      const segments = flightDetails?.segments ?? [];
      const segmentCount = segments.length;

      // Infer itinerary type from segment count
      let itineraryType: string | null = null;
      if (segmentCount === 1) itineraryType = 'ONE_WAY';
      else if (segmentCount === 2) itineraryType = 'ROUND_TRIP';
      else if (segmentCount > 2) itineraryType = 'MULTI_CITY';

      // Build full itinerary string (e.g., "JFK-LHR-JFK Dec 7-Dec 24")
      let itineraryString: string | null = null;
      if (segmentCount > 0) {
        const route = segments.map((s) => s.originCode).concat(segments[segmentCount - 1].destinationCode).join('-');
        const dates = segments.map((s) => {
          const d = new Date(s.departureDate);
          return `${d.getDate()} ${d.toLocaleString('en-GB', { month: 'short' })}`;
        }).join('-');
        itineraryString = `${route} ${dates}`;
      }

      return {
        ...lead,
        itineraryType,
        departureDate: segments[0]?.departureDate ?? null,
        returnDate: segments[segmentCount - 1]?.departureDate ?? null,
        adults: flightDetails?.adults ?? 1,
        children: flightDetails?.children ?? 0,
        infants: flightDetails?.infants ?? 0,
        cabinClass: flightDetails?.cabinClass ?? null,
        segments: segments.map((s) => ({
          segmentNumber: s.segmentNumber,
          originCode: s.originCode,
          destinationCode: s.destinationCode,
          departureDate: s.departureDate,
        })),
        itineraryString,
        assignedAgentId: null,
        assignedAgentName: null,
      };
    });

    return buildPage(enrichedLeads, total, paging);
  }

  /**
   * Claimed leads (not sold/closed) with no activity for `hours`. Admin report;
   * nothing is released automatically.
   */
  async listStale(hours: number, paging: PageParams) {
    const filter = `
      l.assigned_agent_id IS NOT NULL
      AND l.workflow_status NOT IN ('sold', 'closed')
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
         l.workflow_status AS workflowStatus,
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
            workflow_status,
            notes
          ) VALUES (
            ?,
            ${assignedAgentId ? 'NOW()' : 'NULL'},
            ${assignedAgentId ? 'NOW()' : 'NULL'},
            ?, ?, ?, ?, 'new', ?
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

    // Record creation activity
    await this.recordActivity(String(insertId), 'creation', null, fields, user.id);

    // Record initial assignment if assigned
    if (assignedAgentId) {
      await this.recordAssignmentHistory(
        String(insertId),
        null,
        assignedAgentId,
        user.id,
        'initial',
      );
      await this.recordActivity(String(insertId), 'assignment_change', null, { agentId: assignedAgentId }, user.id);
    }

    return { data: await this.findById(insertId) };
  }

  /**
   * Creates a lead from the public intake endpoint (website flight request form).
   * Validates the API key, checks idempotency key for duplicate prevention,
   * creates the lead with source='website' and no assigned agent (goes to pool).
   */
  async createFromPublicIntake(body: LeadFieldsBody, idempotencyKey: string): Promise<{
    success: boolean;
    leadId?: number;
    leadReference?: string;
    message?: string;
    error?: string;
  }> {
    // Validate idempotency key format: web-{timestamp}-{random}
    // timestamp is base36 encoded (e.g., "mx8u4ilx"), random is alphanumeric
    if (!/^web-[a-z0-9]+-[a-z0-9]{8,}$/i.test(idempotencyKey)) {
      throw new BadRequestException('Invalid idempotency key format.');
    }

    // Check for existing lead with same idempotency key (stored in dedicated column)
    const existing = await this.dataSource.query(
      `SELECT id FROM leads WHERE idempotency_key = ? LIMIT 1`,
      [idempotencyKey],
    ) as LeadRow[];

    if (existing.length > 0) {
      // Return existing lead without creating duplicate
      const existingId = idToString(existing[0].id);
      const lead = await this.findById(existingId);
      return {
        success: true,
        leadId: Number(lead?.id),
        leadReference: `LEAD-${String(lead?.id).padStart(6, '0')}`,
        message: 'Flight request already submitted. An agent will contact you soon.',
      };
    }

    const fields = parseLeadFields(body);

    // Website leads always go to pool (unassigned) with source='website'
    // Use a valid user ID for created_by (must exist in users table)
    // In production, consider creating a dedicated "system" user
    const systemUserId = '1';
    const insertId = await this.clientsService.runInClientTransaction<number | string>(
      {
        fullName: fields.customerName,
        email: fields.customerEmail,
        phone: fields.customerPhone,
      },
      systemUserId,
      async (manager, clientId): Promise<number | string> => {
        const result = (await manager.query(
          `INSERT INTO leads (
            assigned_agent_id,
            assigned_at,
            original_assigned_at,
            client_id,
            customer_name,
            customer_email,
            customer_phone,
            workflow_status,
            source,
            idempotency_key,
            notes
          ) VALUES (
            NULL, NULL, NULL, ?, ?, ?, ?, 'new', 'website', ?, ?
          )`,
          [
            clientId,
            fields.customerName,
            fields.customerEmail,
            fields.customerPhone,
            idempotencyKey,
            fields.notes ?? null,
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

    // Record creation activity (use valid system user ID)
    await this.recordActivity(String(insertId), 'creation', null, fields, systemUserId);

    const lead = await this.findById(insertId);
    return {
      success: true,
      leadId: Number(lead?.id),
      leadReference: `LEAD-${String(lead?.id).padStart(6, '0')}`,
      message: 'Flight request submitted successfully. An agent will contact you soon.',
    };
  }

  /**
   * Claims a pool lead for the caller. The UPDATE only succeeds while the lead
   * is still unassigned, so when several agents click at once the database
   * picks exactly one winner and the rest get 409.
   */
  async claim(user: AuthenticatedUser, id: string) {
    // Get current agent before update
    const current = await this.dataSource.query(
      `SELECT assigned_agent_id FROM leads WHERE id = ?`,
      [id],
    );
    const previousAgentId = current[0]?.assigned_agent_id ?? null;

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

    // Record assignment history and activity
    const claimingAgentId = Number(user.id);
    await this.recordAssignmentHistory(id, previousAgentId, claimingAgentId, user.id, 'take_lead');
    await this.recordActivity(id, 'assignment_change', { agentId: previousAgentId }, { agentId: claimingAgentId }, user.id);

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
  async reassign(
    id: string,
    agentId: unknown,
    user: AuthenticatedUser,
  ) {
    const requestedId = idToString(agentId);

    if (!/^[1-9]\d*$/.test(requestedId)) {
      throw new BadRequestException('Invalid agent ID.');
    }

    await this.assertExists(id);
    const assignedAgentId = await this.requireActiveAgent(requestedId);

    // Get current agent before update
    const current = await this.dataSource.query(
      `SELECT assigned_agent_id FROM leads WHERE id = ?`,
      [id],
    );
    const previousAgentId = current[0]?.assigned_agent_id ?? null;

    await this.dataSource.query(
      `UPDATE leads
       SET assigned_agent_id = ?,
           assigned_at = NOW(),
           original_assigned_at = COALESCE(original_assigned_at, NOW()),
           last_activity_at = NOW()
       WHERE id = ?`,
      [assignedAgentId, id],
    );

    // Record assignment history and activity
    await this.recordAssignmentHistory(id, previousAgentId, assignedAgentId, user.id, 'manual_reassign');
    await this.recordActivity(id, 'assignment_change', { agentId: previousAgentId }, { agentId: assignedAgentId }, user.id);

    return { data: await this.findById(id) };
  }

  async updateStatus(user: AuthenticatedUser, id: string, workflowStatus: unknown) {
    if (
      typeof workflowStatus !== 'string' ||
      !(WORKFLOW_STATUSES as readonly string[]).includes(workflowStatus)
    ) {
      throw new BadRequestException('Invalid lead workflow status.');
    }

    await this.assertCanAccess(user, id);

    await this.dataSource.query(
      `UPDATE leads SET workflow_status = ?, last_activity_at = NOW() WHERE id = ?`,
      [workflowStatus, id],
    );

    return { data: await this.findById(id) };
  }

  /**
   * Close a lead with a mandatory closing reason and optional explanation.
   * Agents, Managers, and Admins can close leads they have access to.
   */
  async closeLead(
    user: AuthenticatedUser,
    id: string,
    body: { closingReason: unknown; closingExplanation?: unknown },
  ) {
    const closingReason = typeof body?.closingReason === 'string' ? body.closingReason : '';
    const closingExplanation = typeof body?.closingExplanation === 'string' ? body.closingExplanation.trim() : '';

    if (!closingReason || !(CLOSING_REASONS as readonly string[]).includes(closingReason)) {
      throw new BadRequestException('A valid closing reason is required.');
    }

    // Validate explanation length if provided
    if (closingExplanation && closingExplanation.length > 1000) {
      throw new BadRequestException('Closing explanation cannot exceed 1000 characters.');
    }

    await this.assertCanAccess(user, id);

    // Get current status for activity log
    const currentLead = await this.findById(id);
    const previousStatus = currentLead?.workflow_status;

    // Update lead status to closed and store closing reason/explanation
    await this.dataSource.query(
      `UPDATE leads
       SET workflow_status = 'closed',
           closing_reason = ?,
           closing_explanation = ?,
           closed_at = NOW(),
           last_activity_at = NOW()
       WHERE id = ?`,
      [closingReason, closingExplanation || null, id],
    );

    // Record activity log for closure
    await this.recordActivity(
      id,
      'closed',
      { workflowStatus: previousStatus },
      { workflowStatus: 'closed', closingReason, closingExplanation },
      String(user.id),
    );

    return { data: await this.findById(id) };
  }

  /**
   * Reopen a closed lead - Admin only.
   * Sets status back to 'processing' and clears closing reason/explanation.
   */
  async reopenLead(user: AuthenticatedUser, id: string, assignedAgentId: number | null | undefined = undefined) {
    if (user.role !== 'admin') {
      throw new ForbiddenException('Only admins can reopen closed leads.');
    }

    await this.assertCanAccess(user, id);

    // Get current status for activity log
    const currentLead = await this.findById(id);
    const previousStatus = currentLead?.workflowStatus;
    const previousClosingReason = currentLead?.closing_reason;
    const previousClosingExplanation = currentLead?.closing_explanation;
    const previousAssignedAgentId = currentLead?.assignedAgentId;

    if ((previousStatus as string)?.toLowerCase() !== 'closed') {
      throw new BadRequestException('Only closed leads can be reopened.');
    }

    // Determine new assigned agent: explicitly provided (number or null), else keep previous, else null (pool)
    const newAssignedAgentId = assignedAgentId !== undefined ? assignedAgentId : previousAssignedAgentId ?? null;

    // If going back to pool (null), status should be 'new'; otherwise 'processing'
    const newWorkflowStatus = newAssignedAgentId === null ? 'new' : 'processing';

    // Update lead status and clear closing fields
    await this.dataSource.query(
      `UPDATE leads
       SET workflow_status = ?,
           closing_reason = NULL,
           closing_explanation = NULL,
           closed_at = NULL,
           assigned_agent_id = ?,
           last_activity_at = NOW()
       WHERE id = ?`,
      [newWorkflowStatus, newAssignedAgentId, id],
    );

    // Record activity log for reopen
    await this.recordActivity(
      id,
      'reopened',
      {
        workflowStatus: previousStatus,
        closingReason: previousClosingReason,
        closingExplanation: previousClosingExplanation,
        assignedAgentId: previousAssignedAgentId
      },
      { workflowStatus: newWorkflowStatus, assignedAgentId: newAssignedAgentId },
      String(user.id),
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
         fo.id,
         fo.lead_id AS leadId,
         fo.itinerary,
         fo.currency,
         fo.adult_net_price AS adultNetPrice,
         fo.adult_selling_price AS adultSellingPrice,
         fo.status,
         fo.is_primary AS isPrimary,
         fo.sent_at AS sentAt,
         fo.viewed_at AS viewedAt,
         fo.sold_at AS soldAt,
         fo.created_by AS createdBy,
         u.full_name AS createdByName,
         fo.updated_by AS updatedBy,
         fo.created_at AS createdAt,
         fo.updated_at AS updatedAt
       FROM flight_options fo
       LEFT JOIN users u ON u.id = fo.created_by
       WHERE fo.lead_id = ?
       ORDER BY fo.is_primary DESC, fo.created_at ASC, fo.id ASC`,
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
          status: row.status as 'new' | 'sent' | 'viewed' | 'sold' | 'rejected',
          isPrimary: Boolean(row.isPrimary),
          sentAt: row.sentAt ?? null,
          viewedAt: row.viewedAt ?? null,
          soldAt: row.soldAt ?? null,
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

    // Record activity log for flight option creation
    await this.recordActivity(
      leadId,
      'flight_option_created',
      null,
      {
        flightOptionId: insertId,
        adultNetPrice,
        adultSellingPrice,
        currency: 'USD',
      },
      String(user.id),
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

    const existingRow = await this.dataSource.query(
      `SELECT currency FROM flight_options WHERE id = ? AND lead_id = ? LIMIT 1`,
      [optionId, leadId],
    );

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

    // Record activity log for flight option update
    await this.recordActivity(
      leadId,
      'flight_option_updated',
      null,
      {
        flightOptionId: Number(optionId),
        adultNetPrice,
        adultSellingPrice,
        currency: existingRow[0]?.currency ?? 'USD',
      },
      String(user.id),
    );

    const rows = await this.dataSource.query(
      `SELECT
         id,
         lead_id AS leadId,
         itinerary,
         currency,
         adult_net_price AS adultNetPrice,
         adult_selling_price AS adultSellingPrice,
         status,
         is_primary AS isPrimary,
         sent_at AS sentAt,
         viewed_at AS viewedAt,
         sold_at AS soldAt,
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
        status: rows[0].status as 'new' | 'sent' | 'viewed' | 'sold' | 'rejected',
        isPrimary: Boolean(rows[0].isPrimary),
        sentAt: rows[0].sentAt ?? null,
        viewedAt: rows[0].viewedAt ?? null,
        soldAt: rows[0].soldAt ?? null,
      },
    };
  }

  /**
   * Update flight option status (new, sent, viewed, sold, rejected).
   */
  async updateFlightOptionStatus(
    user: AuthenticatedUser,
    leadId: string,
    optionId: string,
    status: 'new' | 'sent' | 'viewed' | 'sold' | 'rejected',
  ) {
    await this.assertCanAccessFlightOptions(user, leadId);

    const validStatuses = ['new', 'sent', 'viewed', 'sold', 'rejected'] as const;
    if (!validStatuses.includes(status)) {
      throw new BadRequestException('Invalid flight option status.');
    }

    const existing = await this.dataSource.query(
      `SELECT id FROM flight_options WHERE id = ? AND lead_id = ? LIMIT 1`,
      [optionId, leadId],
    );

    if (!existing.length) {
      throw new NotFoundException('Flight Option not found.');
    }

    // Build update query with timestamp fields based on status
    const timestampFields: string[] = [];
    const now = 'NOW()';

    switch (status) {
      case 'sent':
        timestampFields.push(`sent_at = ${now}`);
        break;
      case 'viewed':
        timestampFields.push(`viewed_at = ${now}`);
        break;
      case 'sold':
        timestampFields.push(`sold_at = ${now}`);
        break;
    }

    const setClause = [`status = ?`, `updated_by = ?`, `updated_at = CURRENT_TIMESTAMP`, ...timestampFields].join(', ');

    await this.dataSource.query(
      `UPDATE flight_options SET ${setClause} WHERE id = ? AND lead_id = ?`,
      [status, user.id, optionId, leadId],
    );

    // Record activity log for status change
    await this.recordActivity(
      leadId,
      'flight_option_updated',
      null,
      {
        flightOptionId: Number(optionId),
        status,
      },
      String(user.id),
    );

    return this.listFlightOptions(user, leadId);
  }

  /**
   * Toggle flight option as primary.
   * Only one option per lead can be primary at a time.
   */
  async toggleFlightOptionPrimary(
    user: AuthenticatedUser,
    leadId: string,
    optionId: string,
    isPrimary: boolean,
  ) {
    await this.assertCanAccessFlightOptions(user, leadId);

    const existing = await this.dataSource.query(
      `SELECT id FROM flight_options WHERE id = ? AND lead_id = ? LIMIT 1`,
      [optionId, leadId],
    );

    if (!existing.length) {
      throw new NotFoundException('Flight Option not found.');
    }

    // If setting to primary, first unset any other primary for this lead
    if (isPrimary) {
      await this.dataSource.query(
        `UPDATE flight_options SET is_primary = FALSE, updated_by = ?, updated_at = CURRENT_TIMESTAMP WHERE lead_id = ? AND is_primary = TRUE`,
        [user.id, leadId],
      );
    }

    await this.dataSource.query(
      `UPDATE flight_options SET is_primary = ?, updated_by = ?, updated_at = CURRENT_TIMESTAMP WHERE id = ? AND lead_id = ?`,
      [isPrimary, user.id, optionId, leadId],
    );

    // Record activity log for primary toggle
    await this.recordActivity(
      leadId,
      'flight_option_updated',
      null,
      {
        flightOptionId: Number(optionId),
        isPrimary,
      },
      String(user.id),
    );

    return this.listFlightOptions(user, leadId);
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

    if (!recipientEmail || !/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(recipientEmail)) {
      throw new BadRequestException('Please select a valid customer email address.');
    }

    const rows = await this.dataSource.query(
      `SELECT
          l.id AS leadId,
          l.client_id AS clientId,
          c.full_name AS customerName,
          l.assigned_agent_id AS assignedAgentId,
          u.email AS agentEmail,
          u.full_name AS agentName,
          u.smtp_password_encrypted AS smtpPasswordEncrypted,
          u.phone AS agentPhone,
          fo.itinerary,
          fo.adult_selling_price AS adultSellingPrice,
          fo.currency
        FROM leads l
        LEFT JOIN clients c ON c.id = l.client_id
        LEFT JOIN users u ON u.id = l.assigned_agent_id
        INNER JOIN flight_options fo ON fo.lead_id = l.id
        WHERE l.id = ?
          AND fo.id = ?
        LIMIT 1`,
      [leadId, optionId],
    );

    if (!rows.length) {
      throw new NotFoundException('Flight Option not found.');
    }

    const option = rows[0];

    if (!option.assignedAgentId) {
      throw new ConflictException('This Lead has no assigned Agent. Assign the Lead before sending a quote.');
    }

    if (!option.agentEmail || !option.smtpPasswordEncrypted) {
      throw new ConflictException('The assigned Agent does not have SMTP credentials configured.');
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
      throw new BadRequestException('The selected email address is not an active email contact for this customer.');
    }

    let itinerary: ParsedFlightOption;
    try {
      itinerary = typeof option.itinerary === 'string' ? JSON.parse(option.itinerary) : option.itinerary;
    } catch {
      throw new ConflictException('The saved flight itinerary could not be read.');
    }

    if (!itinerary || !Array.isArray(itinerary.slices) || !itinerary.slices.length) {
      throw new ConflictException('The saved flight itinerary is invalid.');
    }

    // Business rule validation preserved here
    const sellingPrice = Number(option.adultSellingPrice);
    if (!Number.isFinite(sellingPrice)) {
      throw new ConflictException('The saved selling price is invalid.');
    }

    // Fetch global settings for email template
    const settings = await this.settingsService.getAll();

    // Generate the single-source-of-truth email template
    const emailData = {
      customerName: option.customerName,
      agentName: option.agentName,
      agentEmail: option.agentEmail,
      agentPhone: option.agentPhone,
      itinerary,
      adultSellingPrice: option.adultSellingPrice,
      currency: option.currency,
      leadId,
      branding: settings.branding,
      quoteTemplate: settings.quoteTemplate,
      logo: settings.logo,
    };
    const { html: htmlTemplate, text: emailText } = generateFlightQuoteEmail(emailData);

    let smtpPassword: string;
    try {
      smtpPassword = this.smtpCrypto.decrypt(option.smtpPasswordEncrypted);
    } catch {
      throw new ConflictException('Unable to access the assigned Agent SMTP credentials. Contact the administrator.');
    }

    const result = await this.smtpMail.sendMail({
      fromName: option.agentName,
      fromEmail: option.agentEmail,
      password: smtpPassword,
      to: contactRows[0].contactValue,
      subject: `Exclusive Flight Itinerary Quote - Lead #${leadId}`,
      html: htmlTemplate,
      text: emailText,
    });

    // Record activity log for quote sent
    await this.recordActivity(
      leadId,
      'quote_created',
      null,
      {
        flightOptionId: Number(optionId),
        recipientEmail: contactRows[0].contactValue,
        adultSellingPrice: option.adultSellingPrice,
        currency: option.currency,
        messageId: result.messageId,
      },
      String(user.id),
    );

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

  /** Returns all active agents for admin reassignment dropdown. */
  async listActiveAgents(): Promise<Array<{ id: number; fullName: string; phone: string | null }>> {
    const agents = (await this.dataSource.query(
      `SELECT id, full_name AS fullName, phone
       FROM users
       WHERE role = 'agent' AND status = 'active'
       ORDER BY full_name ASC`
    )) as Array<{ id: number; fullName: string; phone: string | null }>;

    return agents;
  }

    async previewFlightOptionQuote(
    user: AuthenticatedUser,
    leadId: string,
    optionId: string,
  ) {
    await this.assertCanAccessFlightOptions(user, leadId);

    const rows = await this.dataSource.query(
      `SELECT
          l.id AS leadId,
          l.client_id AS clientId,
          c.full_name AS customerName,
          u.full_name AS agentName,
          u.email AS agentEmail,
          u.phone AS agentPhone,
          fo.itinerary,
          fo.adult_selling_price AS adultSellingPrice,
          fo.currency
        FROM leads l
        LEFT JOIN clients c ON c.id = l.client_id
        LEFT JOIN users u ON u.id = l.assigned_agent_id
        INNER JOIN flight_options fo ON fo.lead_id = l.id
        WHERE l.id = ?
          AND fo.id = ?
        LIMIT 1`,
      [leadId, optionId],
    );

    if (!rows.length) {
      throw new NotFoundException('Flight Option not found.');
    }

    const option = rows[0];

    let itinerary: ParsedFlightOption;
    try {
      itinerary = typeof option.itinerary === 'string' ? JSON.parse(option.itinerary) : option.itinerary;
    } catch {
      throw new ConflictException('The saved flight itinerary could not be read.');
    }

    if (!itinerary || !Array.isArray(itinerary.slices) || !itinerary.slices.length) {
      throw new ConflictException('The saved flight itinerary is invalid.');
    }

    // Fetch global settings for email template
    const settings = await this.settingsService.getAll();

    // Generate the single-source-of-truth email template
    const emailData = {
      customerName: option.customerName,
      agentName: option.agentName,
      agentEmail: option.agentEmail,
      agentPhone: option.agentPhone,
      itinerary,
      adultSellingPrice: option.adultSellingPrice,
      currency: option.currency,
      leadId,
      branding: settings.branding,
      quoteTemplate: settings.quoteTemplate,
      logo: settings.logo,
    };

    return generateFlightQuoteEmail(emailData);
  }

  // ===== Phase 3: Assignment History & Activity Timeline =====

  /**
   * Record an assignment history entry.
   */
  async recordAssignmentHistory(
    leadId: string,
    previousAgentId: string | number | null,
    newAgentId: string | number,
    assignedByUserId: string,
    assignmentType: 'initial' | 'take_lead' | 'manual_reassign',
  ): Promise<void> {
    await this.dataSource.query(
      `INSERT INTO lead_assignment_history (
         lead_id, previous_agent_id, new_agent_id, assigned_by_user_id, assignment_type, assigned_at
       ) VALUES (?, ?, ?, ?, ?, NOW())`,
      [leadId, previousAgentId ? Number(previousAgentId) : null, Number(newAgentId), Number(assignedByUserId), assignmentType],
    );
  }

  /**
   * Get assignment history for a lead.
   */
  async getAssignmentHistory(leadId: string): Promise<Array<{
    id: number;
    leadId: number;
    previousAgentId: number | null;
    previousAgentName: string | null;
    newAgentId: number;
    newAgentName: string;
    assignedByUserId: number;
    assignedByUserName: string;
    assignmentType: 'initial' | 'take_lead' | 'manual_reassign';
    assignedAt: string;
  }>> {
    const rows = await this.dataSource.query(
      `SELECT
         lah.id,
         lah.lead_id AS leadId,
         lah.previous_agent_id AS previousAgentId,
         prev.full_name AS previousAgentName,
         lah.new_agent_id AS newAgentId,
         newu.full_name AS newAgentName,
         lah.assigned_by_user_id AS assignedByUserId,
         byu.full_name AS assignedByUserName,
         lah.assignment_type AS assignmentType,
         lah.assigned_at AS assignedAt
       FROM lead_assignment_history lah
       LEFT JOIN users prev ON prev.id = lah.previous_agent_id
       LEFT JOIN users newu ON newu.id = lah.new_agent_id
       LEFT JOIN users byu ON byu.id = lah.assigned_by_user_id
       WHERE lah.lead_id = ?
       ORDER BY lah.assigned_at DESC`,
      [leadId],
    );
    return rows;
  }

  /**
   * Record an activity log entry.
   */
  async recordActivity(
    leadId: string,
    eventType: 'creation' | 'customer_update' | 'itinerary_change' | 'passenger_change' | 'cabin_class_change' | 'status_change' | 'quote_created' | 'closed' | 'reopened' | 'assignment_change' | 'flight_option_created' | 'flight_option_updated',
    oldValue: unknown,
    newValue: unknown,
    userId: string,
  ): Promise<void> {
    await this.dataSource.query(
      `INSERT INTO lead_activity_log (
         lead_id, event_type, old_value, new_value, user_id, created_at
       ) VALUES (?, ?, ?, ?, ?, NOW())`,
      [
        leadId,
        eventType,
        oldValue ? JSON.stringify(oldValue) : null,
        newValue ? JSON.stringify(newValue) : null,
        Number(userId),
      ],
    );
  }

  /**
   * Get activity log for a lead.
   */
  async getActivityLog(leadId: string): Promise<Array<{
    id: number;
    leadId: number;
    eventType: string;
    oldValue: unknown;
    newValue: unknown;
    userId: number;
    userName: string;
    createdAt: string;
  }>> {
    const rows = await this.dataSource.query(
      `SELECT
         lal.id,
         lal.lead_id AS leadId,
         lal.event_type AS eventType,
         lal.old_value AS oldValue,
         lal.new_value AS newValue,
         lal.user_id AS userId,
         u.full_name AS userName,
         lal.created_at AS createdAt
       FROM lead_activity_log lal
       LEFT JOIN users u ON u.id = lal.user_id
       WHERE lal.lead_id = ?
       ORDER BY lal.created_at DESC`,
      [leadId],
    );

    // Parse JSON values
    return rows.map((row: Record<string, unknown>) => ({
      ...row,
      oldValue: row.oldValue ? (typeof row.oldValue === 'string' ? JSON.parse(row.oldValue) : row.oldValue) : null,
      newValue: row.newValue ? (typeof row.newValue === 'string' ? JSON.parse(row.newValue) : row.newValue) : null,
    }));
  }

  // ===== Phase 8: Dashboard Analytics =====

  /**
   * Get comprehensive analytics for the dashboard.
   * Returns metrics for: conversion rates, pipeline value, agent performance, lead velocity, status distribution
   */
  async getAnalytics(user: AuthenticatedUser, days: number = 30): Promise<{
    kpis: {
      totalLeads: number;
      activeLeads: number;
      soldLeads: number;
      closedLeads: number;
      conversionRate: number;
      pipelineValue: number;
      avgDealSize: number;
      leadVelocity: number;
      velocityTrend: "up" | "down" | "flat";
    };
    statusDistribution: Array<{ status: string; count: number; percentage: number }>;
    agentPerformance: Array<{
      agentId: number;
      agentName: string;
      assigned: number;
      converted: number;
      conversionRate: number;
      pipelineValue: number;
    }>;
    conversionFunnel: Array<{ stage: string; count: number; conversionRate: number }>;
    velocityByWeek: Array<{ week: string; newLeads: number; converted: number; closed: number }>;
    pipelineByAgent: Array<{ agentId: number; agentName: string; pipelineValue: number; leadCount: number }>;
  }> {
    const isAdmin = user.role === 'admin';
    const isManager = user.role === 'agent' && user.isManager === true;
    const canSeeAll = isAdmin || isManager;

    // Base WHERE clause for role-based filtering
    const agentFilter = !canSeeAll ? `AND l.assigned_agent_id = ${Number(user.id)}` : '';

    // KPIs - total counts
    const totalLeadsResult = await this.dataSource.query(
      `SELECT COUNT(*) AS count FROM leads l WHERE l.created_at >= DATE_SUB(NOW(), INTERVAL ? DAY) ${agentFilter}`,
      [days],
    );
    const totalLeads = Number(totalLeadsResult[0]?.count ?? 0);

    const activeLeadsResult = await this.dataSource.query(
      `SELECT COUNT(*) AS count FROM leads l
       WHERE l.workflow_status IN ('new', 'processing')
       AND l.created_at >= DATE_SUB(NOW(), INTERVAL ? DAY) ${agentFilter}`,
      [days],
    );
    const activeLeads = Number(activeLeadsResult[0]?.count ?? 0);

    const soldLeadsResult = await this.dataSource.query(
      `SELECT COUNT(*) AS count FROM leads l
       WHERE l.workflow_status = 'sold'
       AND l.created_at >= DATE_SUB(NOW(), INTERVAL ? DAY) ${agentFilter}`,
      [days],
    );
    const soldLeads = Number(soldLeadsResult[0]?.count ?? 0);

    const closedLeadsResult = await this.dataSource.query(
      `SELECT COUNT(*) AS count FROM leads l
       WHERE l.workflow_status = 'closed'
       AND l.created_at >= DATE_SUB(NOW(), INTERVAL ? DAY) ${agentFilter}`,
      [days],
    );
    const closedLeads = Number(closedLeadsResult[0]?.count ?? 0);

    const conversionRate = totalLeads > 0 ? (soldLeads / totalLeads) * 100 : 0;

    // Pipeline value - sum of selling prices from flight options for active leads
    const pipelineValueResult = await this.dataSource.query(
      `SELECT COALESCE(SUM(fo.adult_selling_price), 0) AS total
       FROM flight_options fo
       JOIN leads l ON l.id = fo.lead_id
       WHERE l.workflow_status IN ('new', 'processing')
       AND l.created_at >= DATE_SUB(NOW(), INTERVAL ? DAY) ${agentFilter}`,
      [days],
    );
    const pipelineValue = Number(pipelineValueResult[0]?.total ?? 0);

    // Average deal size
    const avgDealSizeResult = await this.dataSource.query(
      `SELECT COALESCE(AVG(fo.adult_selling_price), 0) AS avg
       FROM flight_options fo
       JOIN leads l ON l.id = fo.lead_id
       WHERE l.workflow_status = 'sold'
       AND l.created_at >= DATE_SUB(NOW(), INTERVAL ? DAY) ${agentFilter}`,
      [days],
    );
    const avgDealSize = Number(avgDealSizeResult[0]?.avg ?? 0);

    // Lead velocity - leads created per week
    const velocityResult = await this.dataSource.query(
      `SELECT
         WEEK(created_at, 1) AS week_num,
         YEAR(created_at) AS year_num,
         COUNT(*) AS new_leads
       FROM leads
       WHERE created_at >= DATE_SUB(NOW(), INTERVAL ? DAY) ${agentFilter}
       GROUP BY YEAR(created_at), WEEK(created_at, 1)
       ORDER BY year_num, week_num`,
      [days],
    );

    const leadVelocity = velocityResult.length > 0
      ? velocityResult.reduce((sum: number, r: Record<string, unknown>) => sum + Number(r.new_leads), 0) / velocityResult.length
      : 0;

    // Status distribution
    const statusDistResult = await this.dataSource.query(
      `SELECT l.workflow_status AS status, COUNT(*) AS count
       FROM leads l
       WHERE l.created_at >= DATE_SUB(NOW(), INTERVAL ? DAY) ${agentFilter}
       GROUP BY l.workflow_status
       ORDER BY count DESC`,
      [days],
    );

    const statusDistribution = statusDistResult.map((row: Record<string, unknown>) => ({
      status: String(row.status),
      count: Number(row.count),
      percentage: totalLeads > 0 ? (Number(row.count) / totalLeads) * 100 : 0,
    }));

    // Agent performance (admin/manager only)
    let agentPerformance: Array<{
      agentId: number;
      agentName: string;
      assigned: number;
      converted: number;
      conversionRate: number;
      pipelineValue: number;
    }> = [];

    if (canSeeAll) {
      const agentPerfResult = await this.dataSource.query(
        `SELECT
           u.id AS agentId,
           u.full_name AS agentName,
           COUNT(l.id) AS assigned,
           SUM(CASE WHEN l.workflow_status = 'sold' THEN 1 ELSE 0 END) AS converted,
           COALESCE(SUM(CASE WHEN l.workflow_status IN ('new', 'processing') THEN fo.adult_selling_price ELSE 0 END), 0) AS pipelineValue
         FROM users u
         LEFT JOIN leads l ON l.assigned_agent_id = u.id
           AND l.created_at >= DATE_SUB(NOW(), INTERVAL ? DAY)
         LEFT JOIN flight_options fo ON fo.lead_id = l.id
         WHERE u.role = 'agent' AND u.status = 'active'
         GROUP BY u.id, u.full_name
         ORDER BY converted DESC`,
        [days],
      );

      agentPerformance = agentPerfResult.map((row: Record<string, unknown>) => {
        const assigned = Number(row.assigned);
        const converted = Number(row.converted);
        return {
          agentId: Number(row.agentId),
          agentName: String(row.agentName),
          assigned,
          converted,
          conversionRate: assigned > 0 ? (converted / assigned) * 100 : 0,
          pipelineValue: Number(row.pipelineValue),
        };
      });
    }

    // Conversion funnel - workflow status progression (new -> processing -> sold/closed)
    const funnelStages = ['new', 'processing', 'sold', 'closed'];
    const conversionFunnel: Array<{ stage: string; count: number; conversionRate: number }> = [];

    for (let i = 0; i < funnelStages.length; i++) {
      const stage = funnelStages[i];
      const countResult = await this.dataSource.query(
        `SELECT COUNT(*) AS count FROM leads l
         WHERE l.workflow_status = ?
         AND l.created_at >= DATE_SUB(NOW(), INTERVAL ? DAY) ${agentFilter}`,
        [stage, days],
      );
      const count = Number(countResult[0]?.count ?? 0);

      // Calculate conversion rate from previous stage
      let conversionRate = 100;
      if (i > 0 && conversionFunnel[i - 1].count > 0) {
        conversionRate = (count / conversionFunnel[i - 1].count) * 100;
      }

      conversionFunnel.push({ stage, count, conversionRate: Math.round(conversionRate * 10) / 10 });
    }

    // Lead velocity by week (last 8 weeks)
    const velocityByWeekResult = await this.dataSource.query(
      `SELECT
         YEAR(created_at) AS year_num,
         WEEK(created_at, 1) AS week_num,
         COUNT(*) AS new_leads,
         SUM(CASE WHEN workflow_status = 'sold' THEN 1 ELSE 0 END) AS converted,
         SUM(CASE WHEN workflow_status = 'closed' THEN 1 ELSE 0 END) AS closed
       FROM leads
       WHERE created_at >= DATE_SUB(NOW(), INTERVAL 56 DAY) ${agentFilter}
       GROUP BY YEAR(created_at), WEEK(created_at, 1)
       ORDER BY year_num, week_num`,
    );

    const velocityByWeek = velocityByWeekResult.map((row: Record<string, unknown>) => ({
      week: `${row.year_num}-W${String(row.week_num).padStart(2, '0')}`,
      newLeads: Number(row.new_leads),
      converted: Number(row.converted),
      closed: Number(row.closed),
    }));

    // Pipeline by agent and stage (admin/manager only)
    let pipelineByAgent: Array<{ agentId: number; agentName: string; pipelineValue: number; leadCount: number }> = [];

    if (canSeeAll) {
      const pipelineResult = await this.dataSource.query(
        `SELECT
           u.id AS agentId,
           u.full_name AS agentName,
           COALESCE(SUM(fo.adult_selling_price), 0) AS pipelineValue,
           COUNT(DISTINCT l.id) AS leadCount
         FROM users u
         LEFT JOIN leads l ON l.assigned_agent_id = u.id
           AND l.created_at >= DATE_SUB(NOW(), INTERVAL ? DAY)
           AND l.workflow_status IN ('new', 'processing')
         LEFT JOIN flight_options fo ON fo.lead_id = l.id
         WHERE u.role = 'agent' AND u.status = 'active'
         GROUP BY u.id, u.full_name
         ORDER BY pipelineValue DESC`,
        [days],
      );

      pipelineByAgent = pipelineResult.map((row: Record<string, unknown>) => ({
        agentId: Number(row.agentId),
        agentName: String(row.agentName),
        pipelineValue: Math.round(Number(row.pipelineValue) * 100) / 100,
        leadCount: Number(row.leadCount),
      }));
    }

    // Velocity trend - compare current period to prior period
    const priorPeriodStart = new Date();
    priorPeriodStart.setDate(priorPeriodStart.getDate() - days * 2);
    const priorPeriodEnd = new Date();
    priorPeriodEnd.setDate(priorPeriodEnd.getDate() - days);

    const priorVelocityResult = await this.dataSource.query(
      `SELECT COUNT(*) AS count FROM leads
       WHERE created_at >= ? AND created_at < ? ${agentFilter}`,
      [priorPeriodStart.toISOString().slice(0, 19).replace('T', ' '), priorPeriodEnd.toISOString().slice(0, 19).replace('T', ' ')],
    );
    const priorVelocity = Number(priorVelocityResult[0]?.count ?? 0) / (days / 7);

    let velocityTrend: "up" | "down" | "flat" = "flat";
    if (leadVelocity > priorVelocity * 1.05) velocityTrend = "up";
    else if (leadVelocity < priorVelocity * 0.95) velocityTrend = "down";

    return {
      kpis: {
        totalLeads,
        activeLeads,
        soldLeads,
        closedLeads,
        conversionRate: Math.round(conversionRate * 10) / 10,
        pipelineValue: Math.round(pipelineValue * 100) / 100,
        avgDealSize: Math.round(avgDealSize * 100) / 100,
        leadVelocity: Math.round(leadVelocity * 10) / 10,
        velocityTrend,
      },
      statusDistribution,
      agentPerformance,
      conversionFunnel,
      velocityByWeek,
      pipelineByAgent,
    };
  }

  /**
   * Export analytics data as CSV string.
   */
  async exportAnalyticsCsv(user: AuthenticatedUser, days: number = 30): Promise<string> {
    const analytics = await this.getAnalytics(user, days);

    const lines: string[] = [];

    // KPIs section
    lines.push('KPI Metrics');
    lines.push('Metric,Value');
    lines.push(`Total Leads,${analytics.kpis.totalLeads}`);
    lines.push(`Active Leads,${analytics.kpis.activeLeads}`);
    lines.push(`Sold Leads,${analytics.kpis.soldLeads}`);
    lines.push(`Closed/Lost Leads,${analytics.kpis.closedLeads}`);
    lines.push(`Conversion Rate (%),${analytics.kpis.conversionRate.toFixed(1)}`);
    lines.push(`Pipeline Value,${analytics.kpis.pipelineValue.toFixed(2)}`);
    lines.push(`Average Deal Size,${analytics.kpis.avgDealSize.toFixed(2)}`);
    lines.push(`Lead Velocity (per week),${analytics.kpis.leadVelocity.toFixed(1)}`);
    lines.push(`Velocity Trend,${analytics.kpis.velocityTrend}`);
    lines.push('');

    // Status Distribution
    lines.push('Status Distribution');
    lines.push('Status,Count,Percentage (%)');
    for (const item of analytics.statusDistribution) {
      lines.push(`${item.status},${item.count},${item.percentage.toFixed(1)}`);
    }
    lines.push('');

    // Agent Performance (admin/manager only)
    if (analytics.agentPerformance.length > 0) {
      lines.push('Agent Performance');
      lines.push('Agent Name,Assigned,Converted,Conversion Rate (%),Pipeline Value');
      for (const agent of analytics.agentPerformance) {
        lines.push(`"${agent.agentName}",${agent.assigned},${agent.converted},${agent.conversionRate.toFixed(1)},${agent.pipelineValue.toFixed(2)}`);
      }
      lines.push('');
    }

    // Conversion Funnel
    lines.push('Conversion Funnel');
    lines.push('Stage,Count,Conversion Rate (%)');
    for (const stage of analytics.conversionFunnel) {
      lines.push(`${stage.stage},${stage.count},${stage.conversionRate.toFixed(1)}`);
    }
    lines.push('');

    // Velocity by Week
    lines.push('Velocity by Week');
    lines.push('Week,New Leads,Converted,Closed');
    for (const week of analytics.velocityByWeek) {
      lines.push(`${week.week},${week.newLeads},${week.converted},${week.closed}`);
    }
    lines.push('');

    // Pipeline by Agent (admin/manager only)
    if (analytics.pipelineByAgent.length > 0) {
      lines.push('Pipeline by Agent');
      lines.push('Agent Name,Pipeline Value,Lead Count');
      for (const agent of analytics.pipelineByAgent) {
        lines.push(`"${agent.agentName}",${agent.pipelineValue.toFixed(2)},${agent.leadCount}`);
      }
    }

    return lines.join('\n');
  }
}