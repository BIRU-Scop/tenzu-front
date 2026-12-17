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

import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";

import {
  afterTheBackoff,
  CollaborationHarness,
  connectedStoryEdition,
  projectWithoutModifyStory,
  restoreTimers,
} from "./collaboration-harness";
import { CollaborationCloseCode } from "@tenzu/utils/doc-provider/doc-provider.model";
import { translation } from "@tenzu/utils/testing/translation";
import { getByRole } from "@tenzu/utils/testing/aria-role";
import { WebSocketMock } from "@tenzu/utils/testing/websocket";

describe("modify permission lost", () => {
  let harness: CollaborationHarness;

  beforeEach(async () => {
    vi.useFakeTimers({ toFake: ["setTimeout", "clearTimeout", "setInterval", "clearInterval", "Date"] });
    harness = await connectedStoryEdition();
  });

  afterEach(() => {
    restoreTimers();
    vi.unstubAllGlobals();
  });

  const closeWithModifyPermissionLost = async (): Promise<void> => {
    harness.server().close(CollaborationCloseCode.MODIFY_PERMISSION_LOST);
    await harness.whenStable();
  };

  const synchronizeAfterTheProjectReload = async (): Promise<void> => {
    await closeWithModifyPermissionLost();
    await harness.flushProject(projectWithoutModifyStory);
    await afterTheBackoff();
    await harness.openTheWebSocket();
    await harness.synchronizeTheConnection();
  };

  it("StoryEditionComponent reconnects when the WebSocket is closed with 4490", async () => {
    await closeWithModifyPermissionLost();

    await afterTheBackoff();

    expect(WebSocketMock.instances).toHaveLength(2);
  });

  it("StoryEditionComponent sends a GET of the project when the WebSocket is closed with 4490", async () => {
    await closeWithModifyPermissionLost();

    expect(harness.projectRequests()).toHaveLength(1);
  });

  it("StoryEditionComponent renders the no_modify_permission message when the connection is synchronized after the GET of the project is answered without MODIFY_STORY", async () => {
    await synchronizeAfterTheProjectReload();

    expect(harness.statusText()).toBe(translation("workflow.detail_story.collaboration.no_modify_permission"));
  });

  it("StoryEditionComponent sets aria-readonly to true on the textbox when the connection is synchronized after the GET of the project is answered without MODIFY_STORY", async () => {
    await synchronizeAfterTheProjectReload();

    expect(harness.textbox().getAttribute("aria-readonly")).toBe("true");
  });

  it("StoryEditionComponent renders the no_modify_permission message when userRole loses MODIFY_STORY", async () => {
    await harness.setProject(projectWithoutModifyStory);

    expect(harness.statusText()).toBe(translation("workflow.detail_story.collaboration.no_modify_permission"));
  });

  it("StoryEditionComponent focuses the element with role status when userRole loses MODIFY_STORY while the focus is in the textbox", async () => {
    harness.textbox().focus();

    await harness.setProject(projectWithoutModifyStory);

    expect(document.activeElement).toBe(getByRole(harness.fixture.nativeElement, "status"));
  });
});
