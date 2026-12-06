import { createHash } from 'node:crypto';
import {
  BadRequestException,
  Injectable,
  NotFoundException,
  ServiceUnavailableException,
} from '@nestjs/common';
import { DataSource, type EntityManager } from 'typeorm';
import type { AuthenticatedUser } from '../common/authenticated-request.js';
import { normalizeEmail, normalizePhone } from '../common/contact.js';
import { buildPage, type PageParams } from '../common/pagination.js';

const MAX_SEARCH_LENGTH = 200;
const CONTACT_LOCK_TIMEOUT_SECONDS = 5;

export type ClientContact = {
  fullName: string;
  email: string | null;
  phone: string | null;
};

export type UpdateClientFromLeadInput = {
  fullName?: string;
  addEmails?: string[];
  addPhones?: string[];
  removeContactIds?: number[];
  notes?: string | null;
};

export type CreateClientInput = {
  fullName: string;
  email?: string;
  phone?: string;
  notes?: string | null;
};

export type UpdateClientInput = {
  fullName?: string;
  email?: string | null;
  phone?: string | null;
  notes?: string | null;
};

type ClientRow = {
  id: number;
  customerId: string;
  fullName: string;
  email: string | null;
  phone: string | null;
  createdAt: string;
};

@Injectable()
export class ClientsService {
  constructor(private readonly dataSource: DataSource) {}

  /** Trims the search text and rejects values that are too long. */
  normalizeSearch(searchParam?: string): string {
    const search = typeof searchParam === 'string' ? searchParam.trim() : '';

    if (search.length > MAX_SEARCH_LENGTH) {
      throw new BadRequestException(
        `Search must be at most ${MAX_SEARCH_LENGTH} characters.`,
      );
    }

    return search;
  }

  async list(
    user: AuthenticatedUser,
    paging: PageParams,
    search: string,
    filters?: {
      createdAtFrom?: string;
      createdAtTo?: string;
      leadCountBucket?: string; // '0', '1-5', '6-20', '21+'
      leadStatus?: string; // 'active', 'sold', 'closed'
    },
  ) {
    const isAdmin = user.role === 'admin';

    // Agents only see clients that have at least one lead assigned to them.
    const scopeSql = isAdmin
      ? ''
      : `AND EXISTS (
          SELECT 1
          FROM leads permitted_lead
          WHERE permitted_lead.client_id = c.id
            AND permitted_lead.assigned_agent_id = ?
        )`;

    const searchSql = search
      ? `AND (
          c.full_name LIKE ?
          OR c.email LIKE ?
          OR c.phone LIKE ?
          OR c.customer_id LIKE ?
        )`
      : '';

    // Build filter conditions
    const filterConditions: string[] = [];
    const filterParams: Array<string | number> = [];

    if (!isAdmin) {
      filterParams.push(user.id);
    }

    if (search) {
      const pattern = `%${search}%`;
      filterParams.push(pattern, pattern, pattern, pattern);
    }

    // Date range filters
    if (filters?.createdAtFrom) {
      filterConditions.push('c.created_at >= ?');
      filterParams.push(filters.createdAtFrom);
    }
    if (filters?.createdAtTo) {
      filterConditions.push('c.created_at <= ?');
      filterParams.push(filters.createdAtTo + ' 23:59:59');
    }

    // Lead status filter - we need to join with leads and filter
    let leadStatusJoin = '';
    let leadStatusWhere = '';
    if (filters?.leadStatus) {
      const status = filters.leadStatus;
      if (status === 'active') {
        leadStatusJoin = `LEFT JOIN leads ls ON ls.client_id = c.id ${isAdmin ? '' : 'AND ls.assigned_agent_id = ?'}`;
        leadStatusWhere = `AND ls.workflow_status IN ('new', 'processing')`;
        if (!isAdmin) filterParams.push(user.id);
      } else if (status === 'sold') {
        leadStatusJoin = `LEFT JOIN leads ls ON ls.client_id = c.id ${isAdmin ? '' : 'AND ls.assigned_agent_id = ?'}`;
        leadStatusWhere = `AND ls.workflow_status = 'sold'`;
        if (!isAdmin) filterParams.push(user.id);
      } else if (status === 'closed') {
        leadStatusJoin = `LEFT JOIN leads ls ON ls.client_id = c.id ${isAdmin ? '' : 'AND ls.assigned_agent_id = ?'}`;
        leadStatusWhere = `AND ls.workflow_status = 'closed'`;
        if (!isAdmin) filterParams.push(user.id);
      }
    }

    // Lead count bucket filter - we'll apply this in HAVING clause
    let havingClause = '';
    if (filters?.leadCountBucket) {
      const bucket = filters.leadCountBucket;
      if (bucket === '0') {
        havingClause = 'HAVING leadCount = 0';
      } else if (bucket === '1-5') {
        havingClause = 'HAVING leadCount BETWEEN 1 AND 5';
      } else if (bucket === '6-20') {
        havingClause = 'HAVING leadCount BETWEEN 6 AND 20';
      } else if (bucket === '21+') {
        havingClause = 'HAVING leadCount >= 21';
      }
    }

    const whereClause = `WHERE 1 = 1 ${scopeSql} ${searchSql} ${leadStatusWhere} ${filterConditions.join(' ')}`;

    const countRows = (await this.dataSource.query(
      `SELECT COUNT(DISTINCT c.id) AS total
       FROM clients c
       ${leadStatusJoin}
       ${whereClause}`,
      filterParams,
    )) as Array<{ total: number | string }>;

    const total = Number(countRows[0]?.total ?? 0);

    const clients = (await this.dataSource.query(
      `SELECT
         c.id,
         c.customer_id AS customerId,
         c.full_name AS fullName,
         c.email,
         c.phone,
         c.created_at AS createdAt,
         COUNT(DISTINCT l.id) AS leadCount,
         SUM(CASE WHEN l.workflow_status IN ('new', 'processing') THEN 1 ELSE 0 END) AS activeLeads,
         SUM(CASE WHEN l.workflow_status = 'sold' THEN 1 ELSE 0 END) AS soldLeads,
         SUM(CASE WHEN l.workflow_status = 'closed' THEN 1 ELSE 0 END) AS closedLeads
       FROM clients c
       LEFT JOIN leads l
         ON l.client_id = c.id
         ${isAdmin ? '' : 'AND l.assigned_agent_id = ?'}
       ${leadStatusJoin}
       ${whereClause}
       GROUP BY
         c.id,
         c.customer_id,
         c.full_name,
         c.email,
         c.phone,
         c.created_at
       ${havingClause}
       ORDER BY c.created_at DESC, c.id DESC
       LIMIT ? OFFSET ?`,
      [
        ...(isAdmin ? [] : [user.id]), // the JOIN's agent filter comes first
        ...filterParams,
        paging.pageSize,
        paging.offset,
      ],
    )) as unknown[];

    return buildPage(clients, total, paging);
  }

  async getById(user: AuthenticatedUser, id: number) {
    const isAdmin = user.role === 'admin';
    const canViewHistory = isAdmin || user.isManager === true;

    const clientRows = (await this.dataSource.query(
      `SELECT
         c.id,
         c.customer_id AS customerId,
         c.full_name AS fullName,
         c.email,
         c.phone,
         c.created_at AS createdAt
       FROM clients c
       WHERE c.id = ?
       ${
         isAdmin
           ? ''
           : `AND EXISTS (
               SELECT 1
               FROM leads permitted_lead
               WHERE permitted_lead.client_id = c.id
                 AND permitted_lead.assigned_agent_id = ?
             )`
       }
       LIMIT 1`,
      isAdmin ? [id] : [id, user.id],
    )) as ClientRow[];

    const client = clientRows[0];

    if (!client) {
      throw new NotFoundException('Client not found.');
    }

    const leads = (await this.dataSource.query(
      `SELECT
         l.id,
         l.origin_code AS originCode,
         l.destination_code AS destinationCode,
         l.cabin_class AS cabinClass,
         l.departure_date AS departureDate,
         l.return_date AS returnDate,
         l.workflow_status,
         l.source,
         l.contactability,
         l.created_at AS createdAt,
         l.assigned_at AS assignedAt,
         l.assigned_agent_id AS assignedAgentId
       FROM leads l
       WHERE l.client_id = ?
       ${isAdmin ? '' : 'AND l.assigned_agent_id = ?'}
       ORDER BY l.created_at DESC, l.id DESC`,
      isAdmin ? [id] : [id, user.id],
    )) as unknown[];

    // Calculate lead counts by status
    const activeLeads = leads.filter((l: any) => ['new', 'processing'].includes(l.workflow_status)).length;
    const soldLeads = leads.filter((l: any) => l.workflow_status === 'sold').length;
    const closedLeads = leads.filter((l: any) => l.workflow_status === 'closed').length;

    // Fetch contact history for admin/manager
    const contacts = canViewHistory
      ? await this.dataSource.query(
          `SELECT
             cc.id,
             cc.contact_type AS contactType,
             cc.contact_value AS contactValue,
             cc.is_active AS isActive,
             cc.created_at AS createdAt,
             created_user.full_name AS createdByName,
             cc.removed_at AS removedAt,
             removed_user.full_name AS removedByName
           FROM client_contacts cc
           LEFT JOIN users created_user ON created_user.id = cc.created_by
           LEFT JOIN users removed_user ON removed_user.id = cc.removed_by
           WHERE cc.client_id = ?
           ORDER BY cc.contact_type, cc.is_active DESC, cc.created_at ASC, cc.id ASC`,
          [id],
        )
      : [];

    // Fetch name change history for admin/manager
    const nameHistory = canViewHistory
      ? await this.dataSource.query(
          `SELECT
             h.id,
             h.previous_name AS previousName,
             h.new_name AS newName,
             h.changed_at AS changedAt,
             changed_user.full_name AS changedByName
           FROM client_name_history h
           LEFT JOIN users changed_user ON changed_user.id = h.changed_by
           WHERE h.client_id = ?
           ORDER BY h.changed_at DESC, h.id DESC`,
          [id],
        )
      : [];

    return {
      data: {
        ...client,
        leads,
        leadCount: leads.length,
        activeLeads,
        soldLeads,
        closedLeads,
        contacts,
        nameHistory,
      },
    };
  }

  async getFromLead(user: AuthenticatedUser, leadId: number) {
    const isAdmin = user.role === 'admin';
    const canViewHistory = isAdmin || user.isManager === true;

    const leadRows = (await this.dataSource.query(
      `SELECT client_id AS clientId
       FROM leads
       WHERE id = ?
       ${isAdmin ? '' : 'AND assigned_agent_id = ?'}
       LIMIT 1`,
      isAdmin ? [leadId] : [leadId, user.id],
    )) as Array<{ clientId: number | string | null }>;

    const clientId = leadRows[0]?.clientId;

    if (!clientId) {
      throw new NotFoundException('Lead not found.');
    }

    const clientRows = (await this.dataSource.query(
      `SELECT id, customer_id AS customerId, full_name AS fullName
       FROM clients
       WHERE id = ?
       LIMIT 1`,
      [clientId],
    )) as Array<{ id: number | string; customerId: string; fullName: string }>;

    const client = clientRows[0];

    if (!client) {
      throw new NotFoundException('Customer not found.');
    }

    const contacts = await this.dataSource.query(
      `SELECT
         cc.id,
         cc.contact_type AS contactType,
         cc.contact_value AS contactValue,
         cc.is_active AS isActive,
         cc.created_at AS createdAt,
         created_user.full_name AS createdByName,
         cc.removed_at AS removedAt,
         removed_user.full_name AS removedByName
       FROM client_contacts cc
       LEFT JOIN users created_user ON created_user.id = cc.created_by
       LEFT JOIN users removed_user ON removed_user.id = cc.removed_by
       WHERE cc.client_id = ?
       ${canViewHistory ? '' : 'AND cc.is_active = 1'}
       ORDER BY cc.contact_type, cc.is_active DESC, cc.created_at ASC, cc.id ASC`,
      [clientId],
    );

    const nameHistory = canViewHistory
      ? await this.dataSource.query(
          `SELECT
             h.id,
             h.previous_name AS previousName,
             h.new_name AS newName,
             h.changed_at AS changedAt,
             changed_user.full_name AS changedByName
           FROM client_name_history h
           LEFT JOIN users changed_user ON changed_user.id = h.changed_by
           WHERE h.client_id = ?
           ORDER BY h.changed_at DESC, h.id DESC`,
          [clientId],
        )
      : [];

    return {
      data: {
        clientId: Number(client.id),
        customerId: client.customerId,
        fullName: client.fullName,
        contacts,
        nameHistory,
      },
    };
  }

  /** Get client by customer_id (e.g., C-1001) for profile page routing */
  async getByCustomerId(user: AuthenticatedUser, customerId: string) {
    const isAdmin = user.role === 'admin';
    const canViewHistory = isAdmin || user.isManager === true;

    const clientRows = (await this.dataSource.query(
      `SELECT
         c.id,
         c.customer_id AS customerId,
         c.full_name AS fullName,
         c.email,
         c.phone,
         c.created_at AS createdAt
       FROM clients c
       WHERE c.customer_id = ?
       ${isAdmin ? '' : `AND EXISTS (
           SELECT 1
           FROM leads permitted_lead
           WHERE permitted_lead.client_id = c.id
             AND permitted_lead.assigned_agent_id = ?
         )`}
       LIMIT 1`,
      isAdmin ? [customerId] : [customerId, user.id],
    )) as ClientRow[];

    const client = clientRows[0];

    if (!client) {
      throw new NotFoundException('Customer not found.');
    }

    const leads = (await this.dataSource.query(
      `SELECT
         l.id,
         l.origin_code AS originCode,
         l.destination_code AS destinationCode,
         l.cabin_class AS cabinClass,
         l.departure_date AS departureDate,
         l.return_date AS returnDate,
         l.workflow_status,
         l.source,
         l.contactability,
         l.created_at AS createdAt,
         l.assigned_at AS assignedAt,
         l.assigned_agent_id AS assignedAgentId
       FROM leads l
       WHERE l.client_id = ?
       ${isAdmin ? '' : 'AND l.assigned_agent_id = ?'}
       ORDER BY l.created_at DESC, l.id DESC`,
      isAdmin ? [client.id] : [client.id, user.id],
    )) as unknown[];

    // Calculate lead counts by status
    const activeLeads = leads.filter((l: any) => ['new', 'processing'].includes(l.workflow_status)).length;
    const soldLeads = leads.filter((l: any) => l.workflow_status === 'sold').length;
    const closedLeads = leads.filter((l: any) => l.workflow_status === 'closed').length;

    // Fetch contact history for admin/manager
    const contacts = canViewHistory
      ? await this.dataSource.query(
          `SELECT
             cc.id,
             cc.contact_type AS contactType,
             cc.contact_value AS contactValue,
             cc.is_active AS isActive,
             cc.created_at AS createdAt,
             created_user.full_name AS createdByName,
             cc.removed_at AS removedAt,
             removed_user.full_name AS removedByName
           FROM client_contacts cc
           LEFT JOIN users created_user ON created_user.id = cc.created_by
           LEFT JOIN users removed_user ON removed_user.id = cc.removed_by
           WHERE cc.client_id = ?
           ORDER BY cc.contact_type, cc.is_active DESC, cc.created_at ASC, cc.id ASC`,
          [client.id],
        )
      : [];

    // Fetch name change history for admin/manager
    const nameHistory = canViewHistory
      ? await this.dataSource.query(
          `SELECT
             h.id,
             h.previous_name AS previousName,
             h.new_name AS newName,
             h.changed_at AS changedAt,
             changed_user.full_name AS changedByName
           FROM client_name_history h
           LEFT JOIN users changed_user ON changed_user.id = h.changed_by
           WHERE h.client_id = ?
           ORDER BY h.changed_at DESC, h.id DESC`,
          [client.id],
        )
      : [];

    return {
      data: {
        ...client,
        leads,
        leadCount: leads.length,
        activeLeads,
        soldLeads,
        closedLeads,
        contacts,
        nameHistory,
      },
    };
  }

  /**
   * Updates shared customer information through an accessible Lead.
   * Existing contacts are preserved; new contacts are added and removals
   * are recorded rather than physically deleting contact records.
   */
  async updateFromLead(
    user: AuthenticatedUser,
    leadId: number,
    input: UpdateClientFromLeadInput,
  ) {
    const fullName =
      input.fullName === undefined ? undefined : input.fullName.trim();

    if (fullName !== undefined && !fullName) {
      throw new BadRequestException('Customer name cannot be empty.');
    }

    const addEmails = (input.addEmails ?? [])
      .map((value) => ({
        display: typeof value === 'string' ? value.trim() : '',
        normalized: normalizeEmail(value),
      }))
      .filter(
        (item): item is { display: string; normalized: string } =>
          item.display !== '' && item.normalized !== null,
      );

    const addPhones = (input.addPhones ?? [])
      .map((value) => ({
        display: typeof value === 'string' ? value.trim() : '',
        normalized: normalizePhone(value),
      }))
      .filter(
        (item): item is { display: string; normalized: string } =>
          item.display !== '' && item.normalized !== null,
      );

    const notes =
      input.notes === undefined || input.notes === null
        ? undefined
        : typeof input.notes === 'string'
          ? input.notes.trim() || null
          : undefined;

    if (
      input.notes !== undefined &&
      input.notes !== null &&
      typeof input.notes !== 'string'
    ) {
      throw new BadRequestException('Notes must be text.');
    }

    if (notes !== undefined && notes !== null && notes.length > 5000) {
      throw new BadRequestException('Notes cannot exceed 5000 characters.');
    }

    const removeContactIds = [
      ...new Set(input.removeContactIds ?? []),
    ];

    if (
      removeContactIds.some(
        (id) => !Number.isSafeInteger(id) || id <= 0,
      )
    ) {
      throw new BadRequestException('Invalid contact ID.');
    }

    const runner = this.dataSource.createQueryRunner();
    await runner.connect();

    try {
      await runner.startTransaction();

      try {
        const isAdmin = user.role === 'admin';

        const leadRows = (await runner.manager.query(
          `SELECT client_id AS clientId
           FROM leads
           WHERE id = ?
           ${isAdmin ? '' : 'AND assigned_agent_id = ?'}
           LIMIT 1
           FOR UPDATE`,
          isAdmin ? [leadId] : [leadId, user.id],
        )) as Array<{ clientId: number | string | null }>;

        const clientId = leadRows[0]?.clientId;

        if (!clientId) {
          throw new NotFoundException('Lead not found.');
        }

        const clientRows = (await runner.manager.query(
          `SELECT full_name AS fullName
           FROM clients
           WHERE id = ?
           FOR UPDATE`,
          [clientId],
        )) as Array<{ fullName: string }>;

        const client = clientRows[0];

        if (!client) {
          throw new NotFoundException('Customer not found.');
        }

        if (fullName !== undefined && fullName !== client.fullName) {
          await runner.manager.query(
            `INSERT INTO client_name_history
              (client_id, previous_name, new_name, changed_by, changed_at)
             VALUES (?, ?, ?, ?, NOW())`,
            [clientId, client.fullName, fullName, user.id],
          );

          await runner.manager.query(
            `UPDATE clients SET full_name = ? WHERE id = ?`,
            [fullName, clientId],
          );

          await runner.manager.query(
            `UPDATE leads SET customer_name = ? WHERE client_id = ?`,
            [fullName, clientId],
          );
        }

        for (const email of addEmails) {
          const existing = (await runner.manager.query(
            `SELECT id
             FROM client_contacts
             WHERE client_id = ?
               AND contact_type = 'email'
               AND normalized_value = ?
               AND is_active = 1
             LIMIT 1`,
            [clientId, email.normalized],
          )) as Array<{ id: number }>;

          if (!existing.length) {
            await runner.manager.query(
              `INSERT INTO client_contacts
                (client_id, contact_type, contact_value,
                 normalized_value, is_active, created_by, created_at)
               VALUES (?, 'email', ?, ?, 1, ?, NOW())`,
              [clientId, email.display, email.normalized, user.id],
            );
          }
        }

        for (const phone of addPhones) {
          const existing = (await runner.manager.query(
            `SELECT id
             FROM client_contacts
             WHERE client_id = ?
               AND contact_type = 'phone'
               AND normalized_value = ?
               AND is_active = 1
             LIMIT 1`,
            [clientId, phone.normalized],
          )) as Array<{ id: number }>;

          if (!existing.length) {
            await runner.manager.query(
              `INSERT INTO client_contacts
                (client_id, contact_type, contact_value,
                 normalized_value, is_active, created_by, created_at)
               VALUES (?, 'phone', ?, ?, 1, ?, NOW())`,
              [clientId, phone.display, phone.normalized, user.id],
            );
          }
        }

        if (removeContactIds.length) {
          const placeholders = removeContactIds.map(() => '?').join(', ');

          const result = (await runner.manager.query(
            `UPDATE client_contacts
             SET is_active = 0,
                 removed_by = ?,
                 removed_at = NOW()
             WHERE client_id = ?
               AND is_active = 1
               AND id IN (${placeholders})`,
            [user.id, clientId, ...removeContactIds],
          )) as { affectedRows?: number };

          if (Number(result.affectedRows ?? 0) !== removeContactIds.length) {
            throw new BadRequestException(
              'One or more contacts could not be removed. Refresh and try again.',
            );
          }
        }

        if (notes !== undefined) {
          await runner.manager.query(
            `UPDATE leads
             SET notes = ?, last_activity_at = NOW()
             WHERE id = ? AND client_id = ?`,
            [notes, leadId, clientId],
          );
        }

        await runner.commitTransaction();

        return { success: true, clientId: Number(clientId) };
      } catch (error) {
        if (runner.isTransactionActive) {
          await runner.rollbackTransaction();
        }

        throw error;
      }
    } finally {
      await runner.release();
    }
  }

  /**
   * Runs `work` in a transaction with the client for this contact found or
   * created. Concurrent calls for the same email (or phone, when there is no
   * email) are serialized with a named lock held until after commit, so two
   * agents adding the same new customer at once cannot create two clients.
   *
   * Matching rules:
   *   - email given: match on email only
   *   - no email, phone given: match on normalized phone
   *   - neither: always a new client (nothing to match on)
   */
  async runInClientTransaction<T>(
    contact: ClientContact,
    createdBy: string,
    work: (manager: EntityManager, clientId: number) => Promise<T>,
  ): Promise<T> {
    const email = normalizeEmail(contact.email);
    const phoneNormalized = normalizePhone(contact.phone);
    const lockKey = email
      ? `email:${email}`
      : phoneNormalized
        ? `phone:${phoneNormalized}`
        : null;
    const lockName = lockKey
      ? `crm:client:${createHash('sha1').update(lockKey).digest('hex')}`
      : null;

    const runner = this.dataSource.createQueryRunner();
    await runner.connect();

    let locked = false;

    try {
      if (lockName) {
        const lockRows = (await runner.query('SELECT GET_LOCK(?, ?) AS got', [
          lockName,
          CONTACT_LOCK_TIMEOUT_SECONDS,
        ])) as Array<{ got: number | string | null }>;

        if (Number(lockRows[0]?.got) !== 1) {
          throw new ServiceUnavailableException(
            'The system is busy. Please try again.',
          );
        }

        locked = true;
      }

      await runner.startTransaction();

      try {
        const clientId = await this.findOrCreate(runner.manager, {
          fullName: contact.fullName,
          email,
          phone: contact.phone,
        });

        if (email) {
          const existingEmail = (await runner.manager.query(
            `SELECT id
            FROM client_contacts
            WHERE client_id = ?
              AND contact_type = 'email'
              AND normalized_value = ?
              AND is_active = 1
            LIMIT 1`,
            [clientId, email],
          )) as Array<{ id: number }>;

          if (!existingEmail.length) {
            await runner.manager.query(
              `INSERT INTO client_contacts
                (client_id, contact_type, contact_value,
                normalized_value, is_active, created_by, created_at)
              VALUES (?, 'email', ?, ?, 1, ?, NOW())`,
              [clientId, contact.email?.trim(), email, createdBy],
            );
          }
        }

        if (phoneNormalized && contact.phone) {
          const existingPhone = (await runner.manager.query(
            `SELECT id
            FROM client_contacts
            WHERE client_id = ?
              AND contact_type = 'phone'
              AND normalized_value = ?
              AND is_active = 1
            LIMIT 1`,
            [clientId, phoneNormalized],
          )) as Array<{ id: number }>;

          if (!existingPhone.length) {
            await runner.manager.query(
              `INSERT INTO client_contacts
                (client_id, contact_type, contact_value,
                normalized_value, is_active, created_by, created_at)
              VALUES (?, 'phone', ?, ?, 1, ?, NOW())`,
              [clientId, contact.phone.trim(), phoneNormalized, createdBy],
            );
          }
        }

        const result = await work(runner.manager, clientId);
        await runner.commitTransaction();
        return result;
      } catch (error) {
        if (runner.isTransactionActive) {
          await runner.rollbackTransaction();
        }
        throw error;
      }
    } finally {
      if (locked && lockName) {
        await runner.query('SELECT RELEASE_LOCK(?)', [lockName]);
      }
      await runner.release();
    }
  }

  private async findOrCreate(
    manager: EntityManager,
    contact: ClientContact,
  ): Promise<number> {
    const phoneNormalized = normalizePhone(contact.phone);

    let matches: Array<{ id: number | string }> = [];

    if (contact.email) {
      matches = (await manager.query(
        `SELECT id FROM clients WHERE email = ? ORDER BY id LIMIT 1`,
        [contact.email],
      )) as Array<{ id: number | string }>;
    } else if (phoneNormalized) {
      matches = (await manager.query(
        `SELECT id FROM clients WHERE phone_normalized = ? ORDER BY id LIMIT 1`,
        [phoneNormalized],
      )) as Array<{ id: number | string }>;
    }

    if (matches.length) {
      return Number(matches[0].id);
    }

    // Generate next customer_id (C-1001, C-1002, etc.)
    const maxIdRow = (await manager.query(
      `SELECT customer_id FROM clients WHERE customer_id LIKE 'C-%' ORDER BY customer_id DESC LIMIT 1`,
    )) as Array<{ customer_id: string }>;

    let nextNumber = 1001;
    if (maxIdRow.length && maxIdRow[0].customer_id) {
      const match = maxIdRow[0].customer_id.match(/^C-(\d+)$/);
      if (match) {
        nextNumber = parseInt(match[1], 10) + 1;
      }
    }
    const customerId = `C-${String(nextNumber).padStart(4, '0')}`;

    const insert = (await manager.query(
      `INSERT INTO clients (customer_id, full_name, email, phone, phone_normalized)
       VALUES (?, ?, ?, ?, ?)`,
      [customerId, contact.fullName, contact.email, contact.phone, phoneNormalized],
    )) as { insertId: number | string };

    return Number(insert.insertId);
  }

  /**
   * Admin-only: Create a new customer.
   */
  async create(user: AuthenticatedUser, input: CreateClientInput) {
    const fullName = input.fullName.trim();

    if (!fullName) {
      throw new BadRequestException('Customer name cannot be empty.');
    }

    const email = input.email?.trim();
    const phone = input.phone?.trim();

    if (!email && !phone) {
      throw new BadRequestException('At least email or phone is required.');
    }

    if (email) {
      const emailNorm = normalizeEmail(email);
      if (!emailNorm) {
        throw new BadRequestException('Invalid email format.');
      }
    }

    if (phone) {
      const phoneNorm = normalizePhone(phone);
      if (!phoneNorm) {
        throw new BadRequestException('Invalid phone format.');
      }
    }

    const notes =
      input.notes === undefined || input.notes === null
        ? null
        : typeof input.notes === 'string'
          ? input.notes.trim() || null
          : null;

    if (notes !== null && notes.length > 5000) {
      throw new BadRequestException('Notes cannot exceed 5000 characters.');
    }

    // Generate next customer_id (C-1001, C-1002, etc.)
    const maxIdRow = (await this.dataSource.query(
      `SELECT customer_id FROM clients WHERE customer_id LIKE 'C-%' ORDER BY customer_id DESC LIMIT 1`,
    )) as Array<{ customer_id: string }>;

    let nextNumber = 1001;
    if (maxIdRow.length && maxIdRow[0].customer_id) {
      const match = maxIdRow[0].customer_id.match(/^C-(\d+)$/);
      if (match) {
        nextNumber = parseInt(match[1], 10) + 1;
      }
    }
    const customerId = `C-${String(nextNumber).padStart(4, '0')}`;

    const phoneNormalized = phone ? normalizePhone(phone) : null;
    const insert = (await this.dataSource.query(
      `INSERT INTO clients (customer_id, full_name, email, phone, phone_normalized)
       VALUES (?, ?, ?, ?, ?)`,
      [customerId, fullName, email || null, phone || null, phoneNormalized],
    )) as { insertId: number | string };

    const clientId = Number(insert.insertId);

    // If notes provided, we could store them in a separate table or extend clients table
    // For now, just return the created client
    const clientRows = (await this.dataSource.query(
      `SELECT id, full_name AS fullName, email, phone, created_at AS createdAt
       FROM clients WHERE id = ? LIMIT 1`,
      [clientId],
    )) as Array<{ id: number; fullName: string; email: string | null; phone: string | null; createdAt: string }>;

    return { data: { ...clientRows[0], leadCount: 0 } };
  }

  /**
   * Admin-only: Update a customer.
   */
  async update(user: AuthenticatedUser, id: number, input: UpdateClientInput) {
    const isAdmin = user.role === 'admin';

    const fullName =
      input.fullName === undefined ? undefined : input.fullName.trim();
    const email = input.email === undefined ? undefined : input.email?.trim() || null;
    const phone = input.phone === undefined ? undefined : input.phone?.trim() || null;

    if (fullName !== undefined && !fullName) {
      throw new BadRequestException('Customer name cannot be empty.');
    }

    if (email !== undefined && email !== null) {
      const emailNorm = normalizeEmail(email);
      if (!emailNorm) {
        throw new BadRequestException('Invalid email format.');
      }
    }

    if (phone !== undefined && phone !== null) {
      const phoneNorm = normalizePhone(phone);
      if (!phoneNorm) {
        throw new BadRequestException('Invalid phone format.');
      }
    }

    const notes =
      input.notes === undefined || input.notes === null
        ? undefined
        : typeof input.notes === 'string'
          ? input.notes.trim() || null
          : undefined;

    if (notes !== undefined && notes !== null && notes.length > 5000) {
      throw new BadRequestException('Notes cannot exceed 5000 characters.');
    }

    // Check if client exists and user has access
    const clientRows = (await this.dataSource.query(
      `SELECT full_name AS fullName
       FROM clients
       WHERE id = ?
       ${isAdmin ? '' : `AND EXISTS (
          SELECT 1 FROM leads l WHERE l.client_id = clients.id AND l.assigned_agent_id = ?
        )`}
       LIMIT 1`,
      isAdmin ? [id] : [id, user.id],
    )) as Array<{ fullName: string }>;

    const client = clientRows[0];

    if (!client) {
      throw new NotFoundException('Client not found.');
    }

    // Track name change for history
    if (fullName !== undefined && fullName !== client.fullName) {
      await this.dataSource.query(
        `INSERT INTO client_name_history
          (client_id, previous_name, new_name, changed_by, changed_at)
         VALUES (?, ?, ?, ?, NOW())`,
        [id, client.fullName, fullName, user.id],
      );
    }

    // Build update query dynamically
    const updates: string[] = [];
    const params: (string | number | null)[] = [];

    if (fullName !== undefined) {
      updates.push('full_name = ?');
      params.push(fullName);
    }
    if (email !== undefined) {
      updates.push('email = ?');
      params.push(email);
    }
    if (phone !== undefined) {
      updates.push('phone = ?');
      params.push(phone);
      params.push(phone ? normalizePhone(phone) : null);
      updates.push('phone_normalized = ?');
    }

    if (updates.length > 0) {
      params.push(id);
      await this.dataSource.query(
        `UPDATE clients SET ${updates.join(', ')} WHERE id = ?`,
        params,
      );
    }

    // Return updated client
    const updatedRows = (await this.dataSource.query(
      `SELECT id, full_name AS fullName, email, phone, created_at AS createdAt
       FROM clients WHERE id = ? LIMIT 1`,
      [id],
    )) as Array<{ id: number; fullName: string; email: string | null; phone: string | null; createdAt: string }>;

    const leads = (await this.dataSource.query(
      `SELECT COUNT(*) AS count FROM leads WHERE client_id = ?`,
      [id],
    )) as Array<{ count: number | string }>;

    return { data: { ...updatedRows[0], leadCount: Number(leads[0]?.count ?? 0) } };
  }

  /**
   * Admin-only: Delete a customer.
   */
  async remove(user: AuthenticatedUser, id: number) {
    const isAdmin = user.role === 'admin';

    const clientRows = (await this.dataSource.query(
      `SELECT id FROM clients
       WHERE id = ?
       ${isAdmin ? '' : `AND EXISTS (
          SELECT 1 FROM leads l WHERE l.client_id = clients.id AND l.assigned_agent_id = ?
        )`}
       LIMIT 1`,
      isAdmin ? [id] : [id, user.id],
    )) as Array<{ id: number }>;

    if (!clientRows.length) {
      throw new NotFoundException('Client not found.');
    }

    // Check if client has leads
    const leadCount = (await this.dataSource.query(
      `SELECT COUNT(*) AS count FROM leads WHERE client_id = ?`,
      [id],
    )) as Array<{ count: number | string }>;

    if (Number(leadCount[0]?.count ?? 0) > 0) {
      throw new BadRequestException(
        'Cannot delete customer with existing leads. Remove or reassign leads first.'
      );
    }

    // Soft delete - could also hard delete. For now, hard delete.
    await this.dataSource.query(`DELETE FROM clients WHERE id = ?`, [id]);
  }
}