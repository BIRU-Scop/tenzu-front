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

import { Client, ClientConfig, QueryResultRow } from "pg";

export const TENZU_DATABASE = "tenzu";
export const PUBLIC_SCHEMA = "public";
export const TEMPLATE_SCHEMA = "e2e_schema";

const CLIENT_CONFIG: ClientConfig = {
  database: TENZU_DATABASE,
  host: process.env["TENZU_E2E_DB__HOST"] ?? "localhost",
  port: Number(process.env["TENZU_DB__PORT"] ?? 5432),
  user: process.env["TENZU_DB__USER"] ?? "tenzu",
  password: process.env["TENZU_DB__PASSWORD"] ?? "tenzu",
};

export async function query<Row extends QueryResultRow>(text: string, values?: unknown[]): Promise<Row[]> {
  const client = new Client(CLIENT_CONFIG);
  await client.connect();
  try {
    const result = await client.query<Row>(text, values);
    return result.rows;
  } finally {
    await client.end();
  }
}
