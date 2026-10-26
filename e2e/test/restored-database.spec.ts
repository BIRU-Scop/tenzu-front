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
import { expect } from "@playwright/test";
import { test } from "../fixtures/restored-database";

const WORKSPACE_NAME = "Custom workspace";
const RENAMED_WORKSPACE_NAME = "Custom workspace renamed";

test.describe("restored database", () => {
  test.describe.configure({ mode: "serial" });

  test("renaming Custom workspace shows Custom workspace renamed in the workspace list", async ({ page }) => {
    await page.goto("/");
    await page.getByRole("link", { name: WORKSPACE_NAME, exact: true }).click();
    await page.getByRole("link", { name: /settings/i }).click();
    await page.getByRole("textbox", { name: /^name$/i }).fill(RENAMED_WORKSPACE_NAME);
    const renameResponse = page.waitForResponse(
      (response) => response.request().method() === "PATCH" && response.url().includes("/workspaces/"),
    );
    await page.getByRole("button", { name: /save/i }).click();
    expect((await renameResponse).ok()).toBe(true);

    await page.goto("/");
    await expect(page.getByRole("link", { name: RENAMED_WORKSPACE_NAME, exact: true })).toBeVisible();
    await expect(page.getByRole("link", { name: WORKSPACE_NAME, exact: true })).toHaveCount(0);
  });

  test("opening the workspace list shows Custom workspace in place of Custom workspace renamed", async ({ page }) => {
    await page.goto("/");

    await expect(page.getByRole("link", { name: WORKSPACE_NAME, exact: true })).toBeVisible();
    await expect(page.getByRole("link", { name: RENAMED_WORKSPACE_NAME, exact: true })).toHaveCount(0);
  });
});
