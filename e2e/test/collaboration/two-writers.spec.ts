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
import { test } from "../../fixtures/fresh-session";
import { AWARENESS_ANSWER_TIMEOUT_MS, descriptionEditor, onlineAvatars, openStory } from "../../utils/collaboration";
import { OTHER_USER } from "../../utils/session";

const FIRST_SESSION_TEXT = "Hello from the first session";
const SECOND_SESSION_TEXT = "Hello from the second session";

test.describe("two writers", () => {
  test("typing in the description in two sessions then reloading shows both texts", async ({ freshSession }) => {
    const firstSession = await freshSession();
    const secondSession = await freshSession();
    await openStory(firstSession.page);
    await openStory(secondSession.page);

    await descriptionEditor(firstSession.page).pressSequentially(FIRST_SESSION_TEXT);
    await expect(descriptionEditor(secondSession.page)).toContainText(FIRST_SESSION_TEXT);
    await descriptionEditor(secondSession.page).pressSequentially(SECOND_SESSION_TEXT);
    await firstSession.page.reload();

    await expect(descriptionEditor(firstSession.page)).toContainText(FIRST_SESSION_TEXT);
    await expect(descriptionEditor(firstSession.page)).toContainText(SECOND_SESSION_TEXT);
  });

  test("opening a story where another user is online shows two avatars", async ({ freshSession }) => {
    const userSession = await freshSession();
    const otherUserSession = await freshSession(OTHER_USER);
    await openStory(userSession.page);

    await openStory(otherUserSession.page);

    await expect(onlineAvatars(otherUserSession.page)).toHaveCount(2, { timeout: AWARENESS_ANSWER_TIMEOUT_MS });
  });
});
