import type { MigrationInterface, QueryRunner } from 'typeorm';

export class UnifyLeadStatusModel1797000000000 implements MigrationInterface {
  name = 'UnifyLeadStatusModel1797000000000';

  public async up(queryRunner: QueryRunner): Promise<void> {
    // Step 1: Ensure all leads have a workflow_status based on legacy status
    // Map legacy statuses to workflow statuses:
    // new -> new
    // contacted, qualified, quoted -> processing
    // won -> sold
    // lost -> closed
    await queryRunner.query(`
      UPDATE leads
      SET workflow_status = CASE
        WHEN status = 'new' THEN 'new'
        WHEN status IN ('contacted', 'qualified', 'quoted') THEN 'processing'
        WHEN status = 'won' THEN 'sold'
        WHEN status = 'lost' THEN 'closed'
        ELSE 'new'
      END
      WHERE workflow_status IS NULL
    `);

    // Step 2: Make workflow_status NOT NULL with default 'new'
    await queryRunner.query(`
      ALTER TABLE leads
        MODIFY COLUMN workflow_status ENUM('new', 'processing', 'sold', 'closed') NOT NULL DEFAULT 'new'
    `);

    // Step 3: Drop the legacy status column and its index
    await queryRunner.query(`
      ALTER TABLE leads
        DROP KEY ix_leads_agent_status,
        DROP COLUMN status
    `);

    // Step 4: Add new index for workflow_status + agent
    await queryRunner.query(`
      ALTER TABLE leads
        ADD KEY ix_leads_agent_workflow (assigned_agent_id, workflow_status)
    `);

    // Step 5: Update close_reasons table if it exists (for closed workflow status)
    // No changes needed - close_reason_id already references lead_close_reasons

    // Step 6: Update lead_contact_attempts outcome enum if needed (reached/unreached stays)
    // No changes needed
  }

  public async down(queryRunner: QueryRunner): Promise<void> {
    // Revert: Add back legacy status column
    await queryRunner.query(`
      ALTER TABLE leads
        ADD COLUMN status ENUM('new', 'contacted', 'qualified', 'quoted', 'won', 'lost') NOT NULL DEFAULT 'new'
        AFTER customer_phone,
        ADD KEY ix_leads_agent_status (assigned_agent_id, status)
    `);

    // Backfill legacy status from workflow_status
    await queryRunner.query(`
      UPDATE leads
      SET status = CASE
        WHEN workflow_status = 'new' THEN 'new'
        WHEN workflow_status = 'processing' THEN 'contacted'
        WHEN workflow_status = 'sold' THEN 'won'
        WHEN workflow_status = 'closed' THEN 'lost'
        ELSE 'new'
      END
    `);

    // Revert workflow_status to nullable
    await queryRunner.query(`
      ALTER TABLE leads
        MODIFY COLUMN workflow_status ENUM('new', 'processing', 'sold', 'closed') NULL DEFAULT NULL,
        DROP KEY ix_leads_agent_workflow
    `);
  }
}