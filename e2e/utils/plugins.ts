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

import { existsSync, readdirSync } from "node:fs";
import { join } from "node:path";

const PLUGINS_DIRECTORY = join(__dirname, "../../src/plugins");
const STARTUP_DIALOGS_FILE = "e2e/startup-dialogs.ts";

interface PluginStartupDialogs {
  closeStartupDialogs(): Promise<void>;
}

function findStartupDialogsFiles(): string[] {
  if (!existsSync(PLUGINS_DIRECTORY)) {
    return [];
  }
  return readdirSync(PLUGINS_DIRECTORY)
    .map((plugin) => join(PLUGINS_DIRECTORY, plugin, STARTUP_DIALOGS_FILE))
    .filter((startupDialogsFile) => existsSync(startupDialogsFile));
}

export async function closePluginStartupDialogs(): Promise<void> {
  for (const startupDialogsFile of findStartupDialogsFiles()) {
    const pluginStartupDialogs: PluginStartupDialogs = await import(startupDialogsFile);
    await pluginStartupDialogs.closeStartupDialogs();
  }
}
