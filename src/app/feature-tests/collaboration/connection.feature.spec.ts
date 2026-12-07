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
import { HttpStatusCode } from "@angular/common/http";

import {
  afterTheBackoff,
  CollaborationHarness,
  collaborationHarness,
  connectedStoryEdition,
  projectWithoutModifyStory,
  restoreTimers,
} from "./collaboration-harness";
import { CONNECTING_MESSAGE_DELAY_MS } from "../../workspace/project-detail/kanban-wrapper/story-detail/story-detail-panel-left/story-edition/collaboration-message.component";
import { HOUR_MS, makeTokens } from "@tenzu/repository/auth/auth.factories";
import { makeSigninMessage } from "@tenzu/utils/doc-provider/doc-provider.factories";
import { CollaborationCloseCode } from "@tenzu/utils/doc-provider/doc-provider.model";
import { translation } from "@tenzu/utils/testing/translation";
import { WebSocketMock } from "@tenzu/utils/testing/websocket";

describe("connection", () => {
  beforeEach(() => {
    vi.useFakeTimers({ toFake: ["setTimeout", "clearTimeout", "setInterval", "clearInterval", "Date"] });
  });

  afterEach(() => {
    restoreTimers();
    vi.unstubAllGlobals();
  });

  const tokens = makeTokens({ username: "1user" });
  const rotatedTokens = makeTokens({ username: "1user", accessExp: new Date(Date.now() + 2 * HOUR_MS) });

  const storyEditionWithExpiredAccessToken = (): Promise<CollaborationHarness> =>
    collaborationHarness({
      tokens: makeTokens({ username: "1user", accessExp: new Date(Date.now() - HOUR_MS) }),
    });

  // the next WebSocket is open after a close with 4401: the refresh is pending
  const unauthenticatedStoryEdition = async (): Promise<CollaborationHarness> => {
    const harness = await connectedStoryEdition();
    harness.server().close(CollaborationCloseCode.UNAUTHENTICATED);
    await afterTheBackoff();
    await harness.openTheWebSocket();
    return harness;
  };

  const storyEditionWithRefreshRefused = async (): Promise<CollaborationHarness> => {
    const harness = await unauthenticatedStoryEdition();
    await harness.flushRefresh(HttpStatusCode.Unauthorized);
    return harness;
  };

  it("StoryEditionComponent sends the signin with the access token when the WebSocket opens", async () => {
    const harness = await collaborationHarness({ tokens });

    await harness.openTheWebSocket();

    expect(harness.sentTexts()).toEqual([makeSigninMessage(tokens.access)]);
  });

  it("StoryEditionComponent sends the signin with the rotated access token when the WebSocket opens with an expired access token", async () => {
    const harness = await storyEditionWithExpiredAccessToken();

    await harness.openTheWebSocket();
    await harness.flushRefresh(rotatedTokens);

    expect(harness.sentTexts()).toEqual([makeSigninMessage(rotatedTokens.access)]);
  });

  it("StoryEditionComponent renders no message while the WebSocket is connecting before CONNECTING_MESSAGE_DELAY_MS", async () => {
    const { statusText } = await collaborationHarness();

    expect(statusText()).toBe("");
  });

  it("StoryEditionComponent renders the connecting message while the WebSocket is connecting after CONNECTING_MESSAGE_DELAY_MS", async () => {
    const { statusText, fixture } = await collaborationHarness();

    vi.advanceTimersByTime(CONNECTING_MESSAGE_DELAY_MS);
    await fixture.whenStable();

    expect(statusText()).toBe(translation("workflow.detail_story.collaboration.connecting"));
  });

  it("StoryEditionComponent sets aria-readonly to true on the textbox when the WebSocket opens", async () => {
    const harness = await collaborationHarness();

    await harness.openTheWebSocket();

    expect(harness.textbox().getAttribute("aria-readonly")).toBe("true");
  });

  it("StoryEditionComponent renders no message when the connection is synchronized for a userRole with MODIFY_STORY", async () => {
    const { statusText } = await connectedStoryEdition();

    expect(statusText()).toBe("");
  });

  it("StoryEditionComponent sets aria-readonly to false on the textbox when the connection is synchronized for a userRole with MODIFY_STORY", async () => {
    const { textbox } = await connectedStoryEdition();

    expect(textbox().getAttribute("aria-readonly")).toBe("false");
  });

  it("StoryEditionComponent sets aria-readonly to true on the textbox when the connection is synchronized for a userRole without MODIFY_STORY", async () => {
    const { textbox } = await connectedStoryEdition({ project: projectWithoutModifyStory });

    expect(textbox().getAttribute("aria-readonly")).toBe("true");
  });

  it("StoryEditionComponent renders the no_modify_permission message when the connection is synchronized for a userRole without MODIFY_STORY", async () => {
    const { statusText } = await connectedStoryEdition({ project: projectWithoutModifyStory });

    expect(statusText()).toBe(translation("workflow.detail_story.collaboration.no_modify_permission"));
  });

  it("StoryEditionComponent sends the signin with the rotated access token when the WebSocket opens after a close with 4401", async () => {
    const harness = await unauthenticatedStoryEdition();

    await harness.flushRefresh(rotatedTokens);

    expect(harness.sentTexts()).toEqual([makeSigninMessage(rotatedTokens.access)]);
  });

  it("StoryEditionComponent sends no signin when the refresh fails with Unauthorized", async () => {
    const { sentTexts } = await storyEditionWithRefreshRefused();

    expect(sentTexts()).toEqual([]);
  });

  it("StoryEditionComponent does not reconnect when the refresh fails with Unauthorized", async () => {
    await storyEditionWithRefreshRefused();

    await afterTheBackoff();

    expect(WebSocketMock.instances).toHaveLength(2);
  });

  it("StoryEditionComponent renders no message when the refresh fails with Unauthorized", async () => {
    const { statusText } = await storyEditionWithRefreshRefused();

    expect(statusText()).toBe("");
  });

  it("StoryEditionComponent sends no signin when the refresh fails with InternalServerError", async () => {
    const harness = await unauthenticatedStoryEdition();

    await harness.flushRefresh(HttpStatusCode.InternalServerError);

    expect(harness.sentTexts()).toEqual([]);
  });

  it("StoryEditionComponent sends the signin with the rotated access token when the WebSocket opens after the refresh failed with InternalServerError", async () => {
    const harness = await unauthenticatedStoryEdition();
    await harness.flushRefresh(HttpStatusCode.InternalServerError);
    harness.server().close(CollaborationCloseCode.UNAUTHENTICATED);
    await afterTheBackoff();

    await harness.openTheWebSocket();
    await harness.flushRefresh(rotatedTokens);

    expect(harness.sentTexts()).toEqual([makeSigninMessage(rotatedTokens.access)]);
  });

  it("StoryEditionComponent sends no signin without tokens", async () => {
    const harness = await collaborationHarness({ tokens: null });

    await harness.openTheWebSocket();

    expect(harness.sentTexts()).toEqual([]);
  });

  it("StoryEditionComponent does not reconnect without tokens", async () => {
    const harness = await collaborationHarness({ tokens: null });
    await harness.openTheWebSocket();

    await afterTheBackoff();

    expect(WebSocketMock.instances).toHaveLength(1);
  });

  it("StoryEditionComponent renders no message without tokens", async () => {
    const harness = await collaborationHarness({ tokens: null });

    await harness.openTheWebSocket();

    expect(harness.statusText()).toBe("");
  });
});
