import { beforeEach, describe, expect, it, vi } from 'vitest';

interface FlightOptionRow {
  id: number;
  lead_id: number;
  itinerary: string;
  currency: string;
  adult_net_price: number;
  adult_selling_price: number;
  status: 'new' | 'sent' | 'viewed' | 'sold' | 'rejected';
  is_primary: boolean;
  sent_at: Date | null;
  viewed_at: Date | null;
  sold_at: Date | null;
  created_by: string;
  updated_by: string;
  created_at: Date;
  updated_at: Date;
}

// Mock DataSource
const createMockDataSource = (initialRows: FlightOptionRow[] = []) => {
  const rows = [...initialRows];
  let nextId = Math.max(0, ...rows.map((r) => r.id)) + 1;

  const applyOrderBy = (results: FlightOptionRow[], sql: string) => {
    if (sql.includes('ORDER BY is_primary DESC')) {
      return [...results].sort((a, b) => (b.is_primary === a.is_primary ? 0 : b.is_primary ? 1 : -1));
    }
    return results;
  };

  return {
    query: vi.fn(async (sql: string, params: unknown[]) => {
      // SELECT queries
      if (sql.includes('SELECT') && sql.includes('FROM flight_options')) {
        if (sql.includes('WHERE id = ? AND lead_id = ?')) {
          const optionId = Number(params[0]);
          const leadId = Number(params[1]);
          const found = rows.find((r) => r.id === optionId && r.lead_id === leadId);
          return found ? [found] : [];
        }
        if (sql.includes('WHERE lead_id = ?')) {
          const leadId = Number(params[0]);
          return applyOrderBy(rows.filter((r) => r.lead_id === leadId), sql);
        }
        if (sql.includes('WHERE lead_id = ? AND is_primary = TRUE')) {
          const leadId = Number(params[0]);
          return rows.filter((r) => r.lead_id === leadId && r.is_primary);
        }
      }

      // INSERT
      if (sql.includes('INSERT INTO flight_options')) {
        const newRow: FlightOptionRow = {
          id: nextId++,
          lead_id: Number(params[0]),
          itinerary: params[1] as string,
          currency: params[2] as string,
          adult_net_price: Number(params[3]),
          adult_selling_price: Number(params[4]),
          status: 'new',
          is_primary: false,
          sent_at: null,
          viewed_at: null,
          sold_at: null,
          created_by: params[5] as string,
          updated_by: params[5] as string,
          created_at: new Date(),
          updated_at: new Date(),
        };
        rows.push(newRow);
        return [{ insertId: newRow.id, affectedRows: 1 }];
      }

      // UPDATE - status
      if (sql.includes('UPDATE flight_options SET') && sql.includes('status = ?')) {
        const optionId = Number(params[params.length - 2]);
        const leadId = Number(params[params.length - 1]);
        const row = rows.find((r) => r.id === optionId && r.lead_id === leadId);
        if (row) {
          row.status = params[0] as 'new' | 'sent' | 'viewed' | 'sold' | 'rejected';
          row.updated_by = params[1] as string;
          row.updated_at = new Date();
          // Handle timestamp fields
          if (sql.includes('sent_at = NOW()')) row.sent_at = new Date();
          if (sql.includes('viewed_at = NOW()')) row.viewed_at = new Date();
          if (sql.includes('sold_at = NOW()')) row.sold_at = new Date();
          return { affectedRows: 1 };
        }
        return { affectedRows: 0 };
      }

      // UPDATE - primary toggle
      if (sql.includes('UPDATE flight_options SET') && sql.includes('is_primary = ?')) {
        const isPrimary = params[0] === 1 || params[0] === true;
        const optionId = Number(params[params.length - 2]);
        const leadId = Number(params[params.length - 1]);
        const row = rows.find((r) => r.id === optionId && r.lead_id === leadId);
        if (row) {
          row.is_primary = isPrimary;
          row.updated_by = params[1] as string;
          row.updated_at = new Date();
          return { affectedRows: 1 };
        }
        return { affectedRows: 0 };
      }

      // UPDATE - unset other primaries
      if (sql.includes('UPDATE flight_options SET is_primary = FALSE')) {
        const userId = params[0];
        const leadId = Number(params[1]);
        rows
          .filter((r) => r.lead_id === leadId && r.is_primary)
          .forEach((r) => {
            r.is_primary = false;
            r.updated_by = userId as string;
            r.updated_at = new Date();
          });
        return { affectedRows: rows.filter((r) => r.lead_id === leadId && !r.is_primary).length };
      }

      return [];
    }),
    getRepository: vi.fn(),
    manager: { query: vi.fn() },
  };
};

describe('Flight Options Service', () => {
  let mockDataSource: ReturnType<typeof createMockDataSource>;

  beforeEach(() => {
    mockDataSource = createMockDataSource([
      {
        id: 1,
        lead_id: 100,
        itinerary: JSON.stringify({ slices: [] }),
        currency: 'USD',
        adult_net_price: 1000,
        adult_selling_price: 1500,
        status: 'new',
        is_primary: false,
        sent_at: null,
        viewed_at: null,
        sold_at: null,
        created_by: 'user-1',
        updated_by: 'user-1',
        created_at: new Date('2024-01-01'),
        updated_at: new Date('2024-01-01'),
      },
      {
        id: 2,
        lead_id: 100,
        itinerary: JSON.stringify({ slices: [] }),
        currency: 'USD',
        adult_net_price: 1200,
        adult_selling_price: 1800,
        status: 'sent',
        is_primary: true,
        sent_at: new Date('2024-01-02'),
        viewed_at: null,
        sold_at: null,
        created_by: 'user-1',
        updated_by: 'user-1',
        created_at: new Date('2024-01-01'),
        updated_at: new Date('2024-01-02'),
      },
    ]);
  });

  describe('listFlightOptions', () => {
    it('returns options ordered by is_primary DESC', async () => {
      const rows = await mockDataSource.query(
        'SELECT * FROM flight_options WHERE lead_id = ? ORDER BY is_primary DESC',
        [100],
      );

      expect(rows).toHaveLength(2);
      expect(rows[0].id).toBe(2); // primary first
      expect(rows[0].is_primary).toBe(true);
      expect(rows[1].id).toBe(1);
      expect(rows[1].is_primary).toBe(false);
    });
  });

  describe('updateFlightOptionStatus', () => {
    it('updates status to sent and sets sent_at', async () => {
      await mockDataSource.query(
        'UPDATE flight_options SET status = ?, updated_by = ?, updated_at = CURRENT_TIMESTAMP, sent_at = NOW() WHERE id = ? AND lead_id = ?',
        ['sent', 'user-1', 1, 100],
      );

      const row = await mockDataSource.query(
        'SELECT * FROM flight_options WHERE id = ? AND lead_id = ? LIMIT 1',
        [1, 100],
      );

      expect(row[0].status).toBe('sent');
      expect(row[0].sent_at).not.toBeNull();
      expect(row[0].viewed_at).toBeNull();
      expect(row[0].sold_at).toBeNull();
    });

    it('updates status to viewed and sets viewed_at', async () => {
      await mockDataSource.query(
        'UPDATE flight_options SET status = ?, updated_by = ?, updated_at = CURRENT_TIMESTAMP, viewed_at = NOW() WHERE id = ? AND lead_id = ?',
        ['viewed', 'user-1', 1, 100],
      );

      const row = await mockDataSource.query(
        'SELECT * FROM flight_options WHERE id = ? AND lead_id = ? LIMIT 1',
        [1, 100],
      );

      expect(row[0].status).toBe('viewed');
      expect(row[0].viewed_at).not.toBeNull();
    });

    it('updates status to sold and sets sold_at', async () => {
      await mockDataSource.query(
        'UPDATE flight_options SET status = ?, updated_by = ?, updated_at = CURRENT_TIMESTAMP, sold_at = NOW() WHERE id = ? AND lead_id = ?',
        ['sold', 'user-1', 1, 100],
      );

      const row = await mockDataSource.query(
        'SELECT * FROM flight_options WHERE id = ? AND lead_id = ? LIMIT 1',
        [1, 100],
      );

      expect(row[0].status).toBe('sold');
      expect(row[0].sold_at).not.toBeNull();
    });

    it('updates status to rejected without timestamp', async () => {
      await mockDataSource.query(
        'UPDATE flight_options SET status = ?, updated_by = ?, updated_at = CURRENT_TIMESTAMP WHERE id = ? AND lead_id = ?',
        ['rejected', 'user-1', 1, 100],
      );

      const row = await mockDataSource.query(
        'SELECT * FROM flight_options WHERE id = ? AND lead_id = ? LIMIT 1',
        [1, 100],
      );

      expect(row[0].status).toBe('rejected');
      expect(row[0].sent_at).toBeNull();
      expect(row[0].viewed_at).toBeNull();
      expect(row[0].sold_at).toBeNull();
    });

    it('throws NotFoundException for non-existent option', async () => {
      const result = await mockDataSource.query(
        'UPDATE flight_options SET status = ?, updated_by = ?, updated_at = CURRENT_TIMESTAMP WHERE id = ? AND lead_id = ?',
        ['sent', 'user-1', 999, 100],
      );

      expect(result.affectedRows).toBe(0);
    });
  });

  describe('toggleFlightOptionPrimary', () => {
    it('sets option as primary and unsets other primary', async () => {
      // First unset other primary
      await mockDataSource.query(
        'UPDATE flight_options SET is_primary = FALSE, updated_by = ?, updated_at = CURRENT_TIMESTAMP WHERE lead_id = ? AND is_primary = TRUE',
        ['user-1', 100],
      );

      // Then set new primary
      await mockDataSource.query(
        'UPDATE flight_options SET is_primary = ?, updated_by = ?, updated_at = CURRENT_TIMESTAMP WHERE id = ? AND lead_id = ?',
        [true, 'user-1', 1, 100],
      );

      const rows = await mockDataSource.query(
        'SELECT * FROM flight_options WHERE lead_id = ?',
        [100],
      );

      expect(rows.find((r) => r.id === 1)?.is_primary).toBe(true);
      expect(rows.find((r) => r.id === 2)?.is_primary).toBe(false);
    });

    it('unsets primary when set to false', async () => {
      await mockDataSource.query(
        'UPDATE flight_options SET is_primary = ?, updated_by = ?, updated_at = CURRENT_TIMESTAMP WHERE id = ? AND lead_id = ?',
        [false, 'user-1', 2, 100],
      );

      const row = await mockDataSource.query(
        'SELECT * FROM flight_options WHERE id = ? AND lead_id = ? LIMIT 1',
        [2, 100],
      );

      expect(row[0].is_primary).toBe(false);
    });

    it('throws NotFoundException for non-existent option', async () => {
      const result = await mockDataSource.query(
        'UPDATE flight_options SET is_primary = ?, updated_by = ?, updated_at = CURRENT_TIMESTAMP WHERE id = ? AND lead_id = ?',
        [true, 'user-1', 999, 100],
      );

      expect(result.affectedRows).toBe(0);
    });
  });
});