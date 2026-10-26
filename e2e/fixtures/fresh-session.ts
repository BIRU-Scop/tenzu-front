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
import { Browser, BrowserContext, expect } from "@playwright/test";
import { Account, logIn, Session, USER } from "../utils/session";
import { test as base } from "./restored-database";

export const test = base.extend<{ freshSession: (account?: Account) => Promise<Session> }>({
  freshSession: async ({ browser }, use) => {
    const contexts: BrowserContext[] = [];
    await use(async (account = USER) => {
      const session = await openSession(browser, account);
      contexts.push(session.context);
      return session;
    });
    for (const context of contexts) {
      await context.close();
    }
  },
});

async function openSession(browser: Browser, account: Account): Promise<Session> {
  const context = await browser.newContext({ storageState: { cookies: [], origins: [] } });
  const page = await context.newPage();
  await page.goto("/login");
  await logIn(page, account);
  await expect(page).toHaveURL("/");
  return { context, page };
}
