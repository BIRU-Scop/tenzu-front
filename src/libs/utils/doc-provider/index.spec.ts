/*
 * Copyright (C) 2025-2026 BIRU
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

import { WsDocProvider } from "./index";
import {
  ABNORMAL_CLOSURE,
  makeAwarenessMessage,
  makeCloseEvent,
  makeOnlineUser,
  makeSigninMessage,
  makeSyncStep2Message,
  setCollaborationStep,
} from "./doc-provider.factories";
import { CollaborationCloseCode, CollaborationStep, MAX_FAILED_ATTEMPTS, TokenRepository } from "./doc-provider.model";
import { WebSocketMock } from "@tenzu/utils/testing/websocket";

describe(WsDocProvider.name, () => {
  let wsDocProvider: WsDocProvider;
  let tokenRepositoryServiceMock: { [Key in keyof TokenRepository]: Mock<TokenRepository[Key]> };

  const makeWsDocProvider = (): WsDocProvider => {
    wsDocProvider = new WsDocProvider({
      serverUrl: "ws://localhost/collaboration",
      roomName: "project-1/42",
      tokenRepositoryService: tokenRepositoryServiceMock,
    });
    return wsDocProvider;
  };

  const webSocket = (): WebSocketMock => WebSocketMock.instances[WebSocketMock.instances.length - 1];
  const server = (): WebSocketMock["server"] => webSocket().server;
  const afterTheBackoff = (): Promise<unknown> => vi.advanceTimersByTimeAsync(wsDocProvider.provider.maxBackoffTime);
  const sentTexts = (): unknown[] => webSocket().sent.filter((data) => typeof data === "string");

  const openWebSocket = async (): Promise<void> => {
    server().open();
    await vi.advanceTimersByTimeAsync(0);
  };
  const openedWsDocProvider = async (): Promise<WsDocProvider> => {
    makeWsDocProvider().connect();
    await openWebSocket();
    return wsDocProvider;
  };
  const connectedWsDocProvider = async (): Promise<WsDocProvider> => {
    await openedWsDocProvider();
    server().send(makeSyncStep2Message());
    return wsDocProvider;
  };

  const wsDocProviderAtStep = (step: CollaborationStep): WsDocProvider => {
    makeWsDocProvider();
    setCollaborationStep(wsDocProvider, step);
    return wsDocProvider;
  };

  beforeEach(() => {
    vi.useFakeTimers();
    vi.stubGlobal("WebSocket", WebSocketMock);
    tokenRepositoryServiceMock = {
      getAccessToken: vi.fn<TokenRepository["getAccessToken"]>().mockResolvedValue("access-token"),
      hasUsableRefresh: vi.fn<TokenRepository["hasUsableRefresh"]>().mockReturnValue(true),
      rotate: vi.fn<TokenRepository["rotate"]>().mockResolvedValue({ access: "rotated-token" }),
    };
  });

  afterEach(() => {
    wsDocProvider.cleanUp();
    WebSocketMock.reset();
    vi.unstubAllGlobals();
    vi.useRealTimers();
  });

  describe("connect", () => {
    it("connect creates a WebSocket with no token in its url", () => {
      makeWsDocProvider().connect();

      expect(webSocket().url).not.toContain("token");
    });

    it("connect sets step to connecting", () => {
      const wsDocProviderNotConnecting = wsDocProviderAtStep("failed");
      wsDocProviderNotConnecting.connect();

      expect(wsDocProvider.step()).toBe("connecting");
    });

    it("connect sets failedAttempts to 0", () => {
      const wsDocProviderNotConnecting = wsDocProviderAtStep("failed");
      wsDocProviderNotConnecting.connect();
      expect(wsDocProvider.failedAttempts()).toBe(0);
    });
  });

  describe("onStatus", () => {
    it("onStatus connected sends the signin with the token of getAccessToken", async () => {
      await openedWsDocProvider();

      expect(sentTexts()).toEqual([makeSigninMessage("access-token")]);
    });

    it("onStatus connected sends the signin with the access of rotate when closeCode is 4401", async () => {
      makeWsDocProvider().onConnectionClose(makeCloseEvent(CollaborationCloseCode.UNAUTHENTICATED));
      wsDocProvider.connect();

      await openWebSocket();

      expect(sentTexts()).toEqual([makeSigninMessage("rotated-token")]);
    });

    it("onStatus connected does not call rotate when closeCode is 4401 without a usable refresh", async () => {
      tokenRepositoryServiceMock.hasUsableRefresh.mockReturnValue(false);

      makeWsDocProvider().onConnectionClose(makeCloseEvent(CollaborationCloseCode.UNAUTHENTICATED));
      wsDocProvider.connect();

      await openWebSocket();

      expect(tokenRepositoryServiceMock.rotate).not.toHaveBeenCalled();
    });

    it("onStatus connected sets step to rejected when getAccessToken returns null without a usable refresh", async () => {
      tokenRepositoryServiceMock.getAccessToken.mockResolvedValue(null);
      tokenRepositoryServiceMock.hasUsableRefresh.mockReturnValue(false);

      await openedWsDocProvider();

      expect(wsDocProvider.step()).toBe("rejected");
    });

    it.each<{ signal: "failedAttempts" | "closeCode"; value: number | null }>([
      { signal: "failedAttempts", value: 0 },
      { signal: "closeCode", value: null },
    ])(
      "onStatus connected keeps $signal at $value when getAccessToken returns null without a usable refresh",
      async ({ signal, value }) => {
        tokenRepositoryServiceMock.getAccessToken.mockResolvedValue(null);
        tokenRepositoryServiceMock.hasUsableRefresh.mockReturnValue(false);

        await openedWsDocProvider();

        expect(wsDocProvider[signal]()).toBe(value);
      },
    );

    it("onStatus connected sets readyState of the WebSocket to CLOSED when getAccessToken returns null without a usable refresh", async () => {
      tokenRepositoryServiceMock.getAccessToken.mockResolvedValue(null);
      tokenRepositoryServiceMock.hasUsableRefresh.mockReturnValue(false);

      await openedWsDocProvider();

      expect(webSocket().readyState).toBe(WebSocketMock.CLOSED);
    });

    it("onStatus connected sets step to rejected when rotate rejects without a usable refresh", async () => {
      tokenRepositoryServiceMock.rotate.mockRejectedValue(new Error("refresh refused"));
      tokenRepositoryServiceMock.hasUsableRefresh.mockReturnValueOnce(true).mockReturnValue(false);

      makeWsDocProvider().onConnectionClose(makeCloseEvent(CollaborationCloseCode.UNAUTHENTICATED));
      wsDocProvider.connect();

      await openWebSocket();

      expect(wsDocProvider.step()).toBe("rejected");
    });

    it("onStatus connected sends no signin when getAccessToken returns null with a usable refresh", async () => {
      tokenRepositoryServiceMock.getAccessToken.mockResolvedValue(null);
      tokenRepositoryServiceMock.hasUsableRefresh.mockReturnValue(true);

      await openedWsDocProvider();

      expect(sentTexts()).toEqual([]);
    });

    it("onStatus connected keeps step at connecting when getAccessToken returns null with a usable refresh", async () => {
      tokenRepositoryServiceMock.getAccessToken.mockResolvedValue(null);
      tokenRepositoryServiceMock.hasUsableRefresh.mockReturnValue(true);

      await openedWsDocProvider();

      expect(wsDocProvider.step()).toBe("connecting");
    });

    it("onStatus connected sends no signin on a WebSocket closed before getAccessToken resolves", async () => {
      const { promise, resolve } = Promise.withResolvers<string | null>();
      tokenRepositoryServiceMock.getAccessToken.mockReturnValue(promise);
      await openedWsDocProvider();

      server().close(ABNORMAL_CLOSURE);
      resolve("access-token");
      await vi.advanceTimersByTimeAsync(0);

      expect(sentTexts()).toEqual([]);
    });

    it("onStatus disconnected sends no second signin", async () => {
      await openedWsDocProvider();

      await wsDocProvider.onStatus({ status: "disconnected" });

      expect(sentTexts()).toEqual([makeSigninMessage("access-token")]);
    });
  });

  describe("onConnectionClose", () => {
    it("onConnectionClose with 4403 sets step to rejected when step is connected", () => {
      wsDocProviderAtStep("connected").onConnectionClose(makeCloseEvent(CollaborationCloseCode.FORBIDDEN));

      expect(wsDocProvider.step()).toBe("rejected");
    });

    it.each<{ event: CloseEvent | null; closeCode: number | null }>([
      { event: makeCloseEvent(CollaborationCloseCode.FORBIDDEN), closeCode: CollaborationCloseCode.FORBIDDEN },
      { event: null, closeCode: null },
    ])("onConnectionClose sets closeCode to $closeCode", ({ event, closeCode }) => {
      makeWsDocProvider();
      wsDocProvider.onConnectionClose(makeCloseEvent(CollaborationCloseCode.MODIFY_PERMISSION_LOST));

      wsDocProvider.onConnectionClose(event);

      expect(wsDocProvider.closeCode()).toBe(closeCode);
    });

    it("onConnectionClose sets hasClosedOnce to true", () => {
      makeWsDocProvider();
      expect(wsDocProvider.hasClosedOnce()).toBe(false);

      wsDocProvider.onConnectionClose(makeCloseEvent(ABNORMAL_CLOSURE));

      expect(wsDocProvider.hasClosedOnce()).toBe(true);
    });

    it.each<{ code: number; instances: number }>([
      { code: ABNORMAL_CLOSURE, instances: 2 },
      { code: CollaborationCloseCode.FORBIDDEN, instances: 1 },
    ])(
      "onConnectionClose leaves $instances WebSocket after maxBackoffTime from connected with $code",
      async ({ code, instances }) => {
        await connectedWsDocProvider();

        server().close(code);
        await afterTheBackoff();

        expect(WebSocketMock.instances).toHaveLength(instances);
      },
    );

    it("onConnectionClose leaves MAX_FAILED_ATTEMPTS WebSocket after maxBackoffTime when step is failed", async () => {
      makeWsDocProvider().connect();

      for (let failedAttempts = 0; failedAttempts < MAX_FAILED_ATTEMPTS; failedAttempts++) {
        server().close(ABNORMAL_CLOSURE);
        await afterTheBackoff();
      }

      expect(WebSocketMock.instances).toHaveLength(MAX_FAILED_ATTEMPTS);
    });
  });

  describe("onSync", () => {
    it("onSync true sets step to connected", () => {
      makeWsDocProvider().onSync(true);

      expect(wsDocProvider.step()).toBe("connected");
    });

    it("onSync false keeps step at connecting", () => {
      makeWsDocProvider().onSync(false);

      expect(wsDocProvider.step()).toBe("connecting");
    });

    it("onSync true sets failedAttempts to 0", () => {
      wsDocProviderAtStep("connecting").onConnectionClose(makeCloseEvent(ABNORMAL_CLOSURE));

      wsDocProvider.onSync(true);

      expect(wsDocProvider.failedAttempts()).toBe(0);
    });
  });

  describe("onOnline", () => {
    it("onOnline sets isOnline to true", () => {
      makeWsDocProvider().onOffline();

      wsDocProvider.onOnline();

      expect(wsDocProvider.isOnline()).toBe(true);
    });

    it.each<{ from: CollaborationStep; connectCalls: number }>([
      { from: "connecting", connectCalls: 1 },
      { from: "failed", connectCalls: 1 },
      { from: "connected", connectCalls: 0 },
      { from: "rejected", connectCalls: 0 },
    ])("onOnline makes $connectCalls calls to connect from $from", ({ from, connectCalls }) => {
      const connect = vi.spyOn(wsDocProviderAtStep(from), "connect");

      wsDocProvider.onOnline();

      expect(connect).toHaveBeenCalledTimes(connectCalls);
    });
  });

  describe("onOffline", () => {
    it("onOffline sets isOnline to false", () => {
      makeWsDocProvider().onOffline();

      expect(wsDocProvider.isOnline()).toBe(false);
    });
  });

  describe("onAwarenessChange", () => {
    const COLOR_2_BACKGROUND = "#1f2d5a";
    const invalidUser = makeOnlineUser({ id: "user-3", colorAvatar: 0 });
    let reportErrorMock: Mock<typeof reportError>;

    const otherClientStates = (): Record<string, unknown>[] =>
      [...wsDocProvider.provider.awareness.getStates()]
        .filter(([clientId]) => clientId !== wsDocProvider.provider.awareness.clientID)
        .map(([, state]) => state);

    beforeEach(() => {
      reportErrorMock = vi.fn<typeof reportError>();
      vi.stubGlobal("reportError", reportErrorMock);
      document.body.style.setProperty("--color-2-background", COLOR_2_BACKGROUND);
    });

    afterEach(() => {
      document.body.style.removeProperty("--color-2-background");
    });

    it("onAwarenessChange sets onlineUsers to one online user per id", async () => {
      const firstUser = makeOnlineUser({ id: "user-1" });
      const secondUser = makeOnlineUser({ id: "user-2" });
      await connectedWsDocProvider();

      server().send(makeAwarenessMessage({ user: firstUser }));
      server().send(makeAwarenessMessage({ user: firstUser }));
      server().send(makeAwarenessMessage({ user: secondUser }));

      expect(wsDocProvider.onlineUsers()).toEqual([firstUser, secondUser]);
    });

    it("onAwarenessChange sets the user of another client to its id, name, colorAvatar and the color of getUserColorHex", async () => {
      const onlineUser = makeOnlineUser({ id: "user-2", colorAvatar: 2 });
      await connectedWsDocProvider();

      server().send(
        makeAwarenessMessage({
          user: { ...onlineUser, color: "red; background: url(x)", avatarUrl: "https://attacker.test/avatar.png" },
        }),
      );

      expect(otherClientStates()).toEqual([{ user: { ...onlineUser, color: COLOR_2_BACKGROUND } }]);
    });

    it("onAwarenessChange deletes the user of another client when colorAvatar is 0", async () => {
      await connectedWsDocProvider();

      server().send(makeAwarenessMessage({ user: invalidUser }));

      expect(otherClientStates()).toEqual([{}]);
    });

    it("onAwarenessChange sets onlineUsers to the other online users when colorAvatar is 0", async () => {
      const onlineUser = makeOnlineUser({ id: "user-2" });
      await connectedWsDocProvider();

      server().send(makeAwarenessMessage({ user: onlineUser }));
      server().send(makeAwarenessMessage({ user: invalidUser }));

      expect(wsDocProvider.onlineUsers()).toEqual([onlineUser]);
    });

    it("onAwarenessChange keeps the user of the local client as it is", () => {
      const localUser = { ...makeOnlineUser({ colorAvatar: 2 }), color: "#000000" };
      const { awareness } = makeWsDocProvider().provider;

      awareness.setLocalStateField("user", localUser);

      expect(awareness.getLocalState()?.["user"]).toEqual(localUser);
    });

    it("onAwarenessChange does not call reportError when colorAvatar is 0 for the local client", () => {
      makeWsDocProvider().provider.awareness.setLocalStateField("user", invalidUser);

      expect(reportErrorMock).not.toHaveBeenCalled();
    });

    it("onAwarenessChange does not call reportError when a state has no user", async () => {
      await connectedWsDocProvider();

      server().send(makeAwarenessMessage({ cursor: null }));

      expect(reportErrorMock).not.toHaveBeenCalled();
    });

    it("onAwarenessChange calls reportError once when colorAvatar is 0 twice for the same clientID", () => {
      const { awareness } = makeWsDocProvider().provider;
      const otherClientId = awareness.clientID + 1;

      awareness.getStates().set(otherClientId, { user: invalidUser });
      wsDocProvider.onAwarenessChange();
      awareness.getStates().set(otherClientId, { user: invalidUser });
      wsDocProvider.onAwarenessChange();

      expect(reportErrorMock).toHaveBeenCalledOnce();
    });
  });

  describe("cleanUp", () => {
    it("cleanUp creates no WebSocket after maxBackoffTime", async () => {
      makeWsDocProvider().connect();
      server().close(ABNORMAL_CLOSURE);

      wsDocProvider.cleanUp();
      await afterTheBackoff();

      expect(WebSocketMock.instances).toHaveLength(1);
    });
  });
});
