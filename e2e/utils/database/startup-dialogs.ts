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

import { closePluginStartupDialogs } from "../plugins";
import { PUBLIC_SCHEMA, query, TEMPLATE_SCHEMA } from "./postgres";

// language=PostgreSQL
const CLOSE_STARTUP_DIALOGS_SQL = `
BEGIN;
DELETE FROM ${TEMPLATE_SCHEMA}.feeds_feeditemreadstatus;
INSERT INTO ${TEMPLATE_SCHEMA}.feeds_feeditemreadstatus (id, read_at, feed_item_id, user_id)
  SELECT gen_random_uuid(), now(), feeds_feeditem.id, users_user.id
  FROM ${TEMPLATE_SCHEMA}.feeds_feeditem CROSS JOIN ${TEMPLATE_SCHEMA}.users_user;
COMMIT;
`;

export async function closeStartupDialogs(): Promise<void> {
  await query(CLOSE_STARTUP_DIALOGS_SQL);
  await closePluginStartupDialogs();
}

export async function openFeedDialog(): Promise<void> {
  await query(`DELETE FROM ${PUBLIC_SCHEMA}.feeds_feeditemreadstatus`);
}
