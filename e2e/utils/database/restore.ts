/*
 * Copyright (C) 2026 BIRU
 *
 * This file is part of Tenzu.
 *
 * Tenzu is free software: you can redistribute it and/or modify it
 * under the terms of the GNU Affero General Public License as published
 * by the Free Software Foundation, either version 3 of the License, or (at your option) any later version.
 *
 * This program is distributed in the hope that it will be useful,
 * but WITHOUT ANY WARRANTY; without even the implied warranty of
 * MERCHANTABILITY or FITNESS FOR A PARTICULAR PURPOSE.
 * See the GNU Affero General Public License for more details.
 *
 * You should have received a copy of the GNU Affero General Public License
 * along with this program. If not, see <https://www.gnu.org/licenses/>.
 *
 * You can contact BIRU at ask@biru.sh
 *
 */

import { PUBLIC_SCHEMA, query, TEMPLATE_SCHEMA, TENZU_DATABASE } from "./postgres";

const DEV_ENV_DIRECTORY = "tenzu-back/buildrun/docker/docker-compose/dev-env";

export class MissingSchemaError extends Error {
  constructor() {
    super(
      `schema ${TEMPLATE_SCHEMA} does not exist in ${TENZU_DATABASE}: run \`task create-e2e-schema\` in ${DEV_ENV_DIRECTORY}`,
    );
    this.name = "MissingSchemaError";
  }
}

export class OutdatedTemplateError extends Error {
  constructor(onlyInTenzu: string[], onlyInTemplate: string[]) {
    const sentences = ["django_migrations differ"];
    if (onlyInTenzu.length > 0) {
      sentences.push(
        `Only in ${TENZU_DATABASE}: ${onlyInTenzu.join(", ")} (template is outdated: run \`task create-e2e-schema\` in ${DEV_ENV_DIRECTORY})`,
      );
    }
    if (onlyInTemplate.length > 0) {
      sentences.push(
        `Only in ${TEMPLATE_SCHEMA}: ${onlyInTemplate.join(", ")} (${TENZU_DATABASE} is behind: run \`task migrate\`, or \`task create-e2e-schema\` if that migration is no longer on your branch)`,
      );
    }
    super(sentences.join(". "));
    this.name = "OutdatedTemplateError";
  }
}

// language=PostgreSQL
const RESTORE_SQL = `
BEGIN;
-- A connection holding a transaction on tenzu fails the restore here instead of blocking the suite.
SET LOCAL lock_timeout = '5s';
-- Before replica: the ON DELETE CASCADE of procrastinate_events is a trigger, off under replica.
-- A job in doing and procrastinate_workers stay: procrastinate_finish_job_v1 raises on a missing row.
DELETE FROM procrastinate_jobs WHERE status = 'todo';
-- Rows come from a consistent copy, in no particular order: foreign key and trigger checks off for the copy.
SET LOCAL session_replication_role = replica;
DO $$
DECLARE
  tables text;
  public_table record;
  serial_column record;
BEGIN
  SELECT string_agg(format('${PUBLIC_SCHEMA}.%I', tablename), ', ') INTO tables
    FROM pg_tables WHERE schemaname = '${PUBLIC_SCHEMA}' AND tablename NOT LIKE 'procrastinate%';
  -- One TRUNCATE for all of them: TRUNCATE refuses a table referenced by a table outside the statement.
  EXECUTE 'TRUNCATE TABLE ' || tables;
  FOR public_table IN SELECT tablename FROM pg_tables WHERE schemaname = '${PUBLIC_SCHEMA}' AND tablename NOT LIKE 'procrastinate%' LOOP
    EXECUTE format('INSERT INTO ${PUBLIC_SCHEMA}.%I SELECT * FROM ${TEMPLATE_SCHEMA}.%I', public_table.tablename, public_table.tablename);
  END LOOP;
  -- The template has rows, not sequences (CREATE TABLE … AS TABLE).
  FOR serial_column IN SELECT c.table_name, c.column_name, pg_get_serial_sequence(format('${PUBLIC_SCHEMA}.%I', c.table_name), c.column_name) AS sequence
           FROM information_schema.columns c
           WHERE c.table_schema = '${PUBLIC_SCHEMA}' AND c.table_name NOT LIKE 'procrastinate%'
             AND pg_get_serial_sequence(format('${PUBLIC_SCHEMA}.%I', c.table_name), c.column_name) IS NOT NULL LOOP
    EXECUTE format('SELECT setval(%L, coalesce((SELECT max(%I) FROM ${PUBLIC_SCHEMA}.%I), 0) + 1, false)', serial_column.sequence, serial_column.column_name, serial_column.table_name);
  END LOOP;
END $$;
COMMIT;
`;

interface MigrationRow {
  app: string;
  name: string;
}

async function readMigrationLabels(schema: typeof PUBLIC_SCHEMA | typeof TEMPLATE_SCHEMA): Promise<string[]> {
  const rows = await query<MigrationRow>(`SELECT app, name FROM ${schema}.django_migrations ORDER BY app, name`);
  return rows.map((row) => `${row.app}.${row.name}`);
}

export async function checkTemplate(): Promise<void> {
  const namespaces = await query("SELECT 1 FROM pg_namespace WHERE nspname = $1", [TEMPLATE_SCHEMA]);
  if (namespaces.length === 0) {
    throw new MissingSchemaError();
  }
  const tenzuMigrations = await readMigrationLabels(PUBLIC_SCHEMA);
  const templateMigrations = await readMigrationLabels(TEMPLATE_SCHEMA);
  const onlyInTenzu = tenzuMigrations.filter((migration) => !templateMigrations.includes(migration));
  const onlyInTemplate = templateMigrations.filter((migration) => !tenzuMigrations.includes(migration));
  if (onlyInTenzu.length > 0 || onlyInTemplate.length > 0) {
    throw new OutdatedTemplateError(onlyInTenzu, onlyInTemplate);
  }
}

export async function restoreDatabase(): Promise<void> {
  await query(RESTORE_SQL);
}
