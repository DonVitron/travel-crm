#!/usr/bin/env node
/**
 * Development Seed Script
 *
 * Creates sample data for local development:
 * - Admin user (if not exists)
 * - Test agents
 * - Sample pool leads with flight details
 *
 * SAFETY: Only runs against databases named *_dev or *_test
 * NEVER runs against production database.
 */

import 'dotenv/config';
import { DataSource } from 'typeorm';
import bcrypt from 'bcryptjs';
import { fileURLToPath } from 'node:url';
import { dirname, join } from 'node:path';

const currentDirectory = dirname(fileURLToPath(import.meta.url));

// Safety check: only allow dev/test databases
const dbName = process.env.DB_DATABASE ?? 'travel_crm_dev';
const isDevOrTest = dbName.endsWith('_dev') || dbName.endsWith('_test') || dbName === 'travel_crm_dev' || dbName === 'travel_crm_test';

if (!isDevOrTest) {
  console.error('❌ SAFETY ERROR: Seed script can only run against development or test databases.');
  console.error(`   Current database: ${dbName}`);
  console.error('   Allowed patterns: *_dev, *_test, travel_crm_dev, travel_crm_test');
  process.exit(1);
}

console.log('🌱 Starting development seed...');
console.log(`   Database: ${dbName}`);
console.log(`   Host: ${process.env.DB_HOST ?? 'localhost'}`);
console.log(`   Port: ${process.env.DB_PORT ?? '3306'}`);

const dataSource = new DataSource({
  type: 'mysql',
  host: process.env.DB_HOST ?? 'localhost',
  port: Number(process.env.DB_PORT ?? 3306),
  username: process.env.DB_USERNAME ?? 'root',
  password: process.env.DB_PASSWORD ?? '',
  database: dbName,
  synchronize: false,
  logging: ['error', 'warn'],
});

async function seed() {
  try {
    await dataSource.initialize();
    console.log('✅ Database connected');

    // Check if admin user exists
    const existingAdmin = await dataSource.query(
      `SELECT id FROM users WHERE email = ? LIMIT 1`,
      ['admin@business-sky.com'],
    ) as Array<{ id: number }>;

    let adminId: number;

    if (existingAdmin.length > 0) {
      adminId = existingAdmin[0].id;
      console.log(`✅ Admin user already exists (id: ${adminId})`);
    } else {
      // Create admin user
      const passwordHash = await bcrypt.hash('AdminPass123!', 12);
      const result = await dataSource.query(
        `INSERT INTO users (
          email,
          password_hash,
          smtp_password_encrypted,
          full_name,
          phone,
          role,
          status,
          department,
          is_manager,
          created_at,
          updated_at
        ) VALUES (?, ?, ?, ?, ?, 'admin', 'active', ?, 1, NOW(), NOW())`,
        [
          'admin@business-sky.com',
          passwordHash,
          '', // smtp_password_encrypted
          'System Administrator',
          null,
          'admin',
        ],
      );
      adminId = Number(result.insertId);
      console.log(`✅ Created admin user (id: ${adminId})`);
    }

    // Check/create test agents
    const agents = [
      { email: 'agent1@business-sky.com', name: 'Sarah Mitchell', department: 'flights', isManager: false },
      { email: 'agent2@business-sky.com', name: 'James Chen', department: 'flights', isManager: false },
      { email: 'manager@business-sky.com', name: 'Maria Rodriguez', department: 'flights', isManager: true },
    ];

    const agentIds: number[] = [];

    for (const agent of agents) {
      const existing = await dataSource.query(
        `SELECT id FROM users WHERE email = ? LIMIT 1`,
        [agent.email],
      ) as Array<{ id: number }>;

      if (existing.length > 0) {
        agentIds.push(existing[0].id);
        console.log(`✅ Agent ${agent.name} already exists (id: ${existing[0].id})`);
      } else {
        const passwordHash = await bcrypt.hash('AgentPass123!', 12);
        const result = await dataSource.query(
          `INSERT INTO users (
            email,
            password_hash,
            smtp_password_encrypted,
            full_name,
            phone,
            role,
            status,
            department,
            is_manager,
            created_at,
            updated_at
          ) VALUES (?, ?, ?, ?, ?, 'agent', 'active', ?, ?, NOW(), NOW())`,
          [
            agent.email,
            passwordHash,
            '', // smtp_password_encrypted
            agent.name,
            null,
            agent.department,
            agent.isManager ? 1 : 0,
          ],
        );
        const agentId = Number(result.insertId);
        agentIds.push(agentId);
        console.log(`✅ Created agent ${agent.name} (id: ${agentId})`);
      }
    }

    // Create sample pool leads
    const sampleLeads = [
      {
        customerName: 'John Anderson',
        customerEmail: 'john.anderson@example.com',
        customerPhone: '+1-555-0101',
        workflowStatus: 'new',
        source: 'website',
        notes: 'Looking for business class to Tokyo. Flexible dates in March.',
        flightDetails: {
          adults: 1,
          children: 0,
          infants: 0,
          cabinClass: 'business',
          segments: [
            {
              segmentNumber: 1,
              originType: 'airport',
              originCode: 'LAX',
              originName: 'Los Angeles International',
              destinationType: 'airport',
              destinationCode: 'NRT',
              destinationName: 'Tokyo Narita',
              departureDate: '2025-03-15',
            },
            {
              segmentNumber: 2,
              originType: 'airport',
              originCode: 'NRT',
              originName: 'Tokyo Narita',
              destinationType: 'airport',
              destinationCode: 'LAX',
              destinationName: 'Los Angeles International',
              departureDate: '2025-03-22',
            },
          ],
        },
      },
      {
        customerName: 'Emma Thompson',
        customerEmail: 'emma.thompson@example.com',
        customerPhone: '+1-555-0102',
        workflowStatus: 'new',
        source: 'website',
        notes: 'Family of 4 to London. Need economy with good connection times.',
        flightDetails: {
          adults: 2,
          children: 2,
          infants: 0,
          cabinClass: 'economy',
          segments: [
            {
              segmentNumber: 1,
              originType: 'airport',
              originCode: 'JFK',
              originName: 'John F Kennedy International',
              destinationType: 'airport',
              destinationCode: 'LHR',
              destinationName: 'London Heathrow',
              departureDate: '2025-04-10',
            },
            {
              segmentNumber: 2,
              originType: 'airport',
              originCode: 'LHR',
              originName: 'London Heathrow',
              destinationType: 'airport',
              destinationCode: 'JFK',
              destinationName: 'John F Kennedy International',
              departureDate: '2025-04-20',
            },
          ],
        },
      },
      {
        customerName: 'Michael Chen',
        customerEmail: 'michael.chen@example.com',
        customerPhone: '+1-555-0103',
        workflowStatus: 'new',
        source: 'website',
        notes: 'Multi-city: NYC -> Paris -> Rome -> NYC. First class preferred.',
        flightDetails: {
          adults: 1,
          children: 0,
          infants: 0,
          cabinClass: 'first',
          segments: [
            {
              segmentNumber: 1,
              originType: 'airport',
              originCode: 'JFK',
              originName: 'John F Kennedy International',
              destinationType: 'airport',
              destinationCode: 'CDG',
              destinationName: 'Paris Charles de Gaulle',
              departureDate: '2025-05-01',
            },
            {
              segmentNumber: 2,
              originType: 'airport',
              originCode: 'CDG',
              originName: 'Paris Charles de Gaulle',
              destinationType: 'airport',
              destinationCode: 'FCO',
              destinationName: 'Rome Fiumicino',
              departureDate: '2025-05-08',
            },
            {
              segmentNumber: 3,
              originType: 'airport',
              originCode: 'FCO',
              originName: 'Rome Fiumicino',
              destinationType: 'airport',
              destinationCode: 'JFK',
              destinationName: 'John F Kennedy International',
              departureDate: '2025-05-15',
            },
          ],
        },
      },
      {
        customerName: 'Lisa Wang',
        customerEmail: 'lisa.wang@example.com',
        customerPhone: '+1-555-0104',
        workflowStatus: 'new',
        source: 'website',
        notes: 'Round trip to Sydney. Premium economy. Traveling with infant.',
        flightDetails: {
          adults: 2,
          children: 0,
          infants: 1,
          cabinClass: 'premium_economy',
          segments: [
            {
              segmentNumber: 1,
              originType: 'airport',
              originCode: 'SFO',
              originName: 'San Francisco International',
              destinationType: 'airport',
              destinationCode: 'SYD',
              destinationName: 'Sydney Kingsford Smith',
              departureDate: '2025-06-01',
            },
            {
              segmentNumber: 2,
              originType: 'airport',
              originCode: 'SYD',
              originName: 'Sydney Kingsford Smith',
              destinationType: 'airport',
              destinationCode: 'SFO',
              destinationName: 'San Francisco International',
              departureDate: '2025-06-15',
            },
          ],
        },
      },
      {
        customerName: 'David Park',
        customerEmail: 'david.park@example.com',
        customerPhone: '+1-555-0105',
        workflowStatus: 'new',
        source: 'website',
        notes: 'One-way to Vancouver. Economy. Need cheapest option.',
        flightDetails: {
          adults: 1,
          children: 0,
          infants: 0,
          cabinClass: 'economy',
          segments: [
            {
              segmentNumber: 1,
              originType: 'airport',
              originCode: 'SEA',
              originName: 'Seattle-Tacoma International',
              destinationType: 'airport',
              destinationCode: 'YVR',
              destinationName: 'Vancouver International',
              departureDate: '2025-02-20',
            },
          ],
        },
      },
    ];

    for (const lead of sampleLeads) {
      // Check if lead already exists (by email)
      const existing = await dataSource.query(
        `SELECT id FROM leads WHERE customer_email = ? LIMIT 1`,
        [lead.customerEmail],
      ) as Array<{ id: number }>;

      if (existing.length > 0) {
        console.log(`⏭️  Lead for ${lead.customerEmail} already exists, skipping`);
        continue;
      }

      // Create client first (or find existing)
      const clientResult = await dataSource.query(
        `INSERT INTO clients (full_name, email, phone, phone_normalized)
         VALUES (?, ?, ?, ?)
         ON DUPLICATE KEY UPDATE id=LAST_INSERT_ID(id)`,
        [
          lead.customerName,
          lead.customerEmail,
          lead.customerPhone,
          lead.customerPhone?.replace(/[^0-9+]/g, '') || null,
        ],
      );
      const clientId = Number(clientResult.insertId);

      // Insert lead
      const leadResult = await dataSource.query(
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
          notes,
          created_at
        ) VALUES (
          NULL, NULL, NULL, ?, ?, ?, ?, ?, ?, ?, NOW()
        )`,
        [
          clientId,
          lead.customerName,
          lead.customerEmail,
          lead.customerPhone,
          lead.workflowStatus,
          lead.source,
          lead.notes,
        ],
      );
      const leadId = Number(leadResult.insertId);

      // Insert flight details
      if (lead.flightDetails) {
        const fd = lead.flightDetails;
        await dataSource.query(
          `INSERT INTO lead_flight_details (
            lead_id,
            adults,
            children,
            infants,
            cabin_class
          ) VALUES (?, ?, ?, ?, ?)`,
          [leadId, fd.adults, fd.children, fd.infants, fd.cabinClass],
        );

        for (const segment of fd.segments) {
          await dataSource.query(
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
              segment.segmentNumber,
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

      // Record creation activity
      await dataSource.query(
        `INSERT INTO lead_activity_log (lead_id, event_type, old_value, new_value, user_id, created_at)
         VALUES (?, 'creation', NULL, 'Created from website form', 0, NOW())`,
        [leadId],
      );

      console.log(`✅ Created pool lead: ${lead.customerName} (${lead.customerEmail}) - id: ${leadId}`);
    }

    console.log('\n🎉 Development seed completed successfully!');
    console.log('\n📋 Login credentials:');
    console.log('   Admin: admin@business-sky.com / AdminPass123!');
    console.log('   Agent 1: agent1@business-sky.com / AgentPass123!');
    console.log('   Agent 2: agent2@business-sky.com / AgentPass123!');
    console.log('   Manager: manager@business-sky.com / AgentPass123!');

  } catch (error) {
    console.error('❌ Seed failed:', error);
    process.exit(1);
  } finally {
    await dataSource.destroy();
  }
}

seed();