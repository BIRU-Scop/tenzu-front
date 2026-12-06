/*
 * Copyright (C) 2024-2026 BIRU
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

import { expect, Locator, Page } from "@playwright/test";

const WORKSPACE_NAME = "Custom workspace";
const PROJECT_NAME = "1k Stories";
// far below the 15 s of the periodic awareness broadcast
export const AWARENESS_ANSWER_TIMEOUT_MS = 2000;

export async function openStory(page: Page): Promise<void> {
  await page.goto("/");
  await page.getByRole("link", { name: WORKSPACE_NAME, exact: true }).click();
  await page.getByRole("link", { name: PROJECT_NAME, exact: true }).click();
  await page
    .getByRole("link", { name: /^#\d+ / })
    .first()
    .click();
  // the editor is read-only until the collaboration is connected: keystrokes typed before are lost
  await expect(descriptionEditor(page)).toHaveAttribute("aria-readonly", "false");
}

export function descriptionEditor(page: Page): Locator {
  return page.getByRole("textbox", { name: "Description" });
}

export function onlineAvatars(page: Page): Locator {
  return page.locator("app-story-edition app-avatar");
}
