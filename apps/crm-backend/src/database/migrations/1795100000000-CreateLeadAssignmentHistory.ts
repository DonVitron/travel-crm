import type { MigrationInterface, QueryRunner } from 'typeorm';

export class CreateLeadAssignmentHistory1795100000000 implements MigrationInterface {
  name = 'CreateLeadAssignmentHistory1795100000000';

  public async up(queryRunner: QueryRunner): Promise<void> {
    await queryRunner.query(`
      CREATE TABLE lead_assignment_history (
        id BIGINT UNSIGNED NOT NULL AUTO_INCREMENT,
        lead_id BIGINT UNSIGNED NOT NULL,
        previous_agent_id BIGINT UNSIGNED NULL,
        new_agent_id BIGINT UNSIGNED NOT NULL,
        assigned_by_user_id BIGINT UNSIGNED NOT NULL,
        assignment_type ENUM('initial', 'take_lead', 'manual_reassign') NOT NULL,
        assigned_at TIMESTAMP NOT NULL DEFAULT CURRENT_TIMESTAMP,
        PRIMARY KEY (id),
        INDEX idx_lead_assignment_history_lead (lead_id),
        INDEX idx_lead_assignment_history_agent (new_agent_id),
        CONSTRAINT fk_assignment_history_lead FOREIGN KEY (lead_id) REFERENCES leads(id) ON DELETE CASCADE,
        CONSTRAINT fk_assignment_history_prev_agent FOREIGN KEY (previous_agent_id) REFERENCES users(id) ON DELETE SET NULL,
        CONSTRAINT fk_assignment_history_new_agent FOREIGN KEY (new_agent_id) REFERENCES users(id) ON DELETE CASCADE,
        CONSTRAINT fk_assignment_history_assigned_by FOREIGN KEY (assigned_by_user_id) REFERENCES users(id) ON DELETE CASCADE
      ) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci
    `);
  }

  public async down(queryRunner: QueryRunner): Promise<void> {
    await queryRunner.query('DROP TABLE IF EXISTS lead_assignment_history');
  }
}