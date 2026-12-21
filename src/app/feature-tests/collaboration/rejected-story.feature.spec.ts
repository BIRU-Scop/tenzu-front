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

import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";

import { afterTheBackoff, CollaborationHarness, connectedStoryEdition, restoreTimers } from "./collaboration-harness";
import { CollaborationCloseCode } from "@tenzu/utils/doc-provider/doc-provider.model";
import { translation } from "@tenzu/utils/testing/translation";
import { WebSocketMock } from "@tenzu/utils/testing/websocket";

describe("rejected story", () => {
  let harness: CollaborationHarness;

  beforeEach(async () => {
    vi.useFakeTimers({ toFake: ["setTimeout", "clearTimeout", "setInterval", "clearInterval", "Date"] });
    harness = await connectedStoryEdition();
  });

  afterEach(() => {
    restoreTimers();
    vi.unstubAllGlobals();
  });

  it("StoryEditionComponent does not reconnect when the WebSocket is closed with 4403", async () => {
    harness.server().close(CollaborationCloseCode.FORBIDDEN);
    await afterTheBackoff();

    expect(WebSocketMock.instances).toHaveLength(1);
  });

  it("StoryEditionComponent navigates to /workspace/workspace-1/project/project-1/kanban/main when the WebSocket is closed with 4403", async () => {
    harness.server().close(CollaborationCloseCode.FORBIDDEN);
    await harness.whenStable();

    expect(harness.router.url).toBe("/workspace/workspace-1/project/project-1/kanban/main");
  });

  it.each<{ code: CollaborationCloseCode; key: string }>([
    { code: CollaborationCloseCode.FORBIDDEN, key: "forbidden" },
    { code: CollaborationCloseCode.NOT_FOUND, key: "not_found" },
    { code: CollaborationCloseCode.INVALID_ID, key: "invalid_id" },
  ])(
    "StoryEditionComponent renders the rejected.$key notification when the WebSocket is closed with $code",
    async ({ code, key }) => {
      harness.server().close(code);

      expect(await harness.notificationText()).toBe(translation(`workflow.detail_story.collaboration.rejected.${key}`));
    },
  );
});
