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

import { afterEach, beforeEach, describe, expect, it, Mock, vi } from "vitest";

import { CollaborationHarness, connectedStoryEdition } from "./collaboration-harness";
import { makeAwarenessMessage, makeOnlineUser } from "@tenzu/utils/doc-provider/doc-provider.factories";
import { OnlineUser } from "@tenzu/utils/doc-provider/doc-provider.model";
import { makeProjectMembership } from "@tenzu/repository/project-membership/project-membership.factories";
import { makeUserNested } from "@tenzu/repository/user/user.factories";

describe("presence", () => {
  let harness: CollaborationHarness;
  let reportErrorMock: Mock<typeof reportError>;
  const COLOR_2_BACKGROUND = "#1f2d5a";
  // #1f2d5a70
  const COLOR_2_SELECTION_STYLE = "background-color: rgba(31, 45, 90, 0.44);";
  const validUser = {
    ...makeOnlineUser({ id: "user-2", name: "Second User", colorAvatar: 2 }),
    color: "#ff0000",
  };
  let validState: { user: typeof validUser; cursor: unknown };
  let invalidState: { user: OnlineUser; cursor: unknown };

  const afterTheSelectionDraw = (): void => {
    vi.advanceTimersByTime(0);
  };

  beforeEach(async () => {
    vi.useFakeTimers({ toFake: ["setTimeout", "clearTimeout", "setInterval", "clearInterval", "Date"] });
    reportErrorMock = vi.fn<typeof reportError>();
    vi.stubGlobal("reportError", reportErrorMock);
    document.documentElement.style.setProperty("--color-2-background", COLOR_2_BACKGROUND);
    harness = await connectedStoryEdition({
      projectMemberships: [
        makeProjectMembership({ id: "membership-1", user: makeUserNested({ id: "user-1", fullName: "John Doe" }) }),
        makeProjectMembership({
          id: "membership-2",
          user: makeUserNested({ id: "user-2", fullName: "Second User", color: 2 }),
        }),
        makeProjectMembership({ id: "membership-3", user: makeUserNested({ id: "user-3", fullName: "Third User" }) }),
      ],
    });
    await harness.insertText("Hello");
    validState = { user: validUser, cursor: harness.textCursor() };
    invalidState = {
      user: makeOnlineUser({ id: "user-3", name: "Third User", colorAvatar: 0 }),
      cursor: harness.textCursor(),
    };
  });

  afterEach(() => {
    afterTheSelectionDraw();
    document.documentElement.style.removeProperty("--color-2-background");
    vi.useRealTimers();
    vi.unstubAllGlobals();
  });

  it("StoryEditionComponent renders the avatar of a member when the server sends an awareness state with its id", async () => {
    harness.server().send(makeAwarenessMessage(validState));
    await harness.whenStable();

    expect(harness.avatarInitials()).toEqual(["JD", "SU"]);
  });

  it("StoryEditionComponent sets the style of the selection to --color-2-background when the server sends an awareness state with colorAvatar 2 and color #ff0000", () => {
    harness.server().send(makeAwarenessMessage(validState));
    afterTheSelectionDraw();

    expect(harness.selectionStyle()).toBe(COLOR_2_SELECTION_STYLE);
  });

  it("StoryEditionComponent renders no avatar of a member when the server sends an awareness state with its id and colorAvatar 0", async () => {
    harness.server().send(makeAwarenessMessage(validState));

    harness.server().send(makeAwarenessMessage(invalidState));
    await harness.whenStable();

    expect(harness.avatarInitials()).toEqual(["JD", "SU"]);
  });

  it("StoryEditionComponent calls reportError once when the server sends the awareness state of another client after an awareness state with colorAvatar 0", () => {
    harness.server().send(makeAwarenessMessage(invalidState));
    harness.server().send(makeAwarenessMessage(validState));

    expect(reportErrorMock).toHaveBeenCalledOnce();
  });
});
