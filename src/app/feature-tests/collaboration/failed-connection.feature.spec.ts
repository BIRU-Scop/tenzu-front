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
  collaborationHarness,
  connectedStoryEdition,
  restoreTimers,
} from "./collaboration-harness";
import { ABNORMAL_CLOSURE } from "@tenzu/utils/doc-provider/doc-provider.factories";
import { MAX_FAILED_ATTEMPTS } from "@tenzu/utils/doc-provider/doc-provider.model";
import { translation } from "@tenzu/utils/testing/translation";
import { getByRole } from "@tenzu/utils/testing/aria-role";
import { buttonFilterByText, getEnabledButtonNames } from "@tenzu/utils/testing/button-harness";
import { WebSocketMock } from "@tenzu/utils/testing/websocket";

describe("failed connection", () => {
  beforeEach(() => {
    vi.useFakeTimers({ toFake: ["setTimeout", "clearTimeout", "setInterval", "clearInterval", "Date"] });
  });

  afterEach(() => {
    restoreTimers();
    vi.unstubAllGlobals();
    vi.restoreAllMocks();
  });

  const setIsOnline = (isOnline: boolean): void => {
    vi.spyOn(navigator, "onLine", "get").mockReturnValue(isOnline);
    window.dispatchEvent(new Event(isOnline ? "online" : "offline"));
  };

  const failedConnection = async ({ isOffline = false } = {}): Promise<CollaborationHarness> => {
    const harness = await connectedStoryEdition();
    if (isOffline) {
      setIsOnline(false);
    }
    harness.server().close(ABNORMAL_CLOSURE);
    for (let failedAttempts = 0; failedAttempts < MAX_FAILED_ATTEMPTS; failedAttempts++) {
      await afterTheBackoff();
      harness.server().close(ABNORMAL_CLOSURE);
    }
    await afterTheBackoff();
    await harness.whenStable();
    return harness;
  };

  const clickReconnect = async ({ loader, whenStable }: CollaborationHarness): Promise<void> => {
    const reconnectButton = await loader.getHarness(
      buttonFilterByText(translation("workflow.detail_story.collaboration.reconnect")),
    );
    await reconnectButton.click();
    await whenStable();
  };

  it("StoryEditionComponent sets aria-readonly to true on the textbox when the WebSocket is closed with 1006", async () => {
    const { server, whenStable, textbox } = await connectedStoryEdition();

    server().close(ABNORMAL_CLOSURE);
    await whenStable();

    expect(textbox().getAttribute("aria-readonly")).toBe("true");
  });

  it("StoryEditionComponent renders the reconnecting message when the WebSocket is closed with 1006", async () => {
    const { server, whenStable, statusText } = await connectedStoryEdition();

    server().close(ABNORMAL_CLOSURE);
    await whenStable();

    expect(statusText()).toBe(translation("workflow.detail_story.collaboration.reconnecting"));
  });

  it("StoryEditionComponent focuses the textbox when the connection is synchronized after a close with 1006", async () => {
    const { server, whenStable, textbox, openTheWebSocket, synchronizeTheConnection } = await connectedStoryEdition();
    textbox().focus();
    server().close(ABNORMAL_CLOSURE);
    await whenStable();
    await afterTheBackoff();

    await openTheWebSocket();
    await synchronizeTheConnection();

    expect(document.activeElement).toBe(textbox());
  });

  it("StoryEditionComponent renders the failed message when MAX_FAILED_ATTEMPTS opened WebSockets are closed with 1006 before any sync", async () => {
    const { server, whenStable, statusText, openTheWebSocket } = await collaborationHarness();

    for (let failedAttempts = 0; failedAttempts < MAX_FAILED_ATTEMPTS; failedAttempts++) {
      await openTheWebSocket();
      server().close(ABNORMAL_CLOSURE);
      await afterTheBackoff();
    }
    await whenStable();
    expect(statusText()).toContain(translation("workflow.detail_story.collaboration.failed"));
  });

  it("StoryEditionComponent does not reconnect when MAX_FAILED_ATTEMPTS attempts fail", async () => {
    await failedConnection();
    const { length } = WebSocketMock.instances;

    await afterTheBackoff();

    expect(WebSocketMock.instances).toHaveLength(length);
  });

  it("StoryEditionComponent renders the failed message when MAX_FAILED_ATTEMPTS attempts fail", async () => {
    const { statusText } = await failedConnection();

    expect(statusText()).toContain(translation("workflow.detail_story.collaboration.failed"));
  });

  it("StoryEditionComponent enables the Reconnect button when MAX_FAILED_ATTEMPTS attempts fail", async () => {
    const { loader } = await failedConnection();

    expect(await getEnabledButtonNames(loader)).toEqual([translation("workflow.detail_story.collaboration.reconnect")]);
  });

  it("StoryEditionComponent reconnects when Reconnect is clicked after a failed connection", async () => {
    const harness = await failedConnection();
    const { length } = WebSocketMock.instances;

    await clickReconnect(harness);

    expect(WebSocketMock.instances).toHaveLength(length + 1);
  });

  it("StoryEditionComponent focuses the element with role status when Reconnect is clicked after a failed connection", async () => {
    const harness = await failedConnection();

    await clickReconnect(harness);

    expect(document.activeElement).toBe(getByRole(harness.fixture.nativeElement, "status"));
  });

  it("StoryEditionComponent renders the reconnecting message when Reconnect is clicked after a failed connection", async () => {
    const harness = await failedConnection();

    await clickReconnect(harness);

    expect(harness.statusText()).toBe(translation("workflow.detail_story.collaboration.reconnecting"));
  });

  it("StoryEditionComponent focuses the textbox when the connection is synchronized after Reconnect is clicked", async () => {
    const harness = await failedConnection();
    await clickReconnect(harness);

    await harness.openTheWebSocket();
    await harness.synchronizeTheConnection();

    expect(document.activeElement).toBe(harness.textbox());
  });

  it("StoryEditionComponent renders the offline message when the WebSocket is closed with 1006 while the browser is offline", async () => {
    const { server, whenStable, statusText } = await connectedStoryEdition();
    setIsOnline(false);

    server().close(ABNORMAL_CLOSURE);
    await whenStable();

    expect(statusText()).toBe(translation("workflow.detail_story.collaboration.offline"));
  });

  it("StoryEditionComponent renders the offline message when MAX_FAILED_ATTEMPTS attempts fail while the browser is offline", async () => {
    const { statusText } = await failedConnection({ isOffline: true });

    expect(statusText()).toBe(translation("workflow.detail_story.collaboration.offline"));
  });

  it("StoryEditionComponent reconnects when the browser is online after a failed connection", async () => {
    const { whenStable } = await failedConnection({ isOffline: true });
    const { length } = WebSocketMock.instances;

    setIsOnline(true);
    await whenStable();

    expect(WebSocketMock.instances).toHaveLength(length + 1);
  });
});
