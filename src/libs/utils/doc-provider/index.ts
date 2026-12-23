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

import { debug } from "@tenzu/utils/functions/logging";
import * as Y from "yjs";
import { WebsocketProvider } from "y-websocket";
import { computed, signal } from "@angular/core";
import { CloseState, closeTransition } from "./close-transition";
import { CollaborationCloseCode, OnlineUser, onlineUserSchema, TokenRepository } from "./doc-provider.model";
import { getUserColorHex } from "./user-color";

export class WsDocProvider {
  provider: WebsocketProvider;
  onlineUsers = signal<OnlineUser[]>([]);

  private readonly state = signal<CloseState>({ step: "connecting", failedAttempts: 0 });
  private readonly writableIsOnline = signal(navigator.onLine);
  private readonly writableCloseCode = signal<number | null>(null);
  private readonly writableHasClosedOnce = signal(false);
  readonly step = computed(() => this.state().step);
  readonly failedAttempts = computed(() => this.state().failedAttempts);
  readonly isOnline = this.writableIsOnline.asReadonly();
  readonly closeCode = this.writableCloseCode.asReadonly();
  readonly hasClosedOnce = this.writableHasClosedOnce.asReadonly();

  private readonly tokenRepositoryService: TokenRepository;
  private readonly reportedClientIds = new Set<number>();

  constructor({
    serverUrl,
    roomName,
    tokenRepositoryService,
  }: {
    serverUrl: string;
    roomName: string;
    tokenRepositoryService: TokenRepository;
  }) {
    this.tokenRepositoryService = tokenRepositoryService;
    this.provider = new WebsocketProvider(serverUrl, roomName, new Y.Doc(), {
      connect: false,
      // the BroadcastChannel of y-websocket would sync two tabs without the server
      disableBc: true,
      shouldReconnect: () => true,
    });
    this.provider.on("status", this.onStatus);
    this.provider.on("connection-close", this.onConnectionClose);
    this.provider.on("sync", this.onSync);
    this.provider.awareness.on("change", this.onAwarenessChange);
    window.addEventListener("online", this.onOnline);
    window.addEventListener("offline", this.onOffline);
    window.addEventListener("pagehide", this.onPageHide, { once: true });
  }

  connect(): void {
    this.state.set({ step: "connecting", failedAttempts: 0 });
    this.provider.connect();
  }

  onStatus = async ({ status }: { status: "connected" | "disconnected" | "connecting" }): Promise<void> => {
    if (status !== "connected") {
      return;
    }
    const webSocket = this.provider.ws;
    const token = await this.getToken();

    if (webSocket === null || webSocket.readyState !== webSocket.OPEN) {
      return;
    }
    if (token !== null) {
      webSocket.send(JSON.stringify({ command: "signin", token }));
    } else if (!this.tokenRepositoryService.hasUsableRefresh()) {
      this.state.set({ ...this.state(), step: "rejected" });
      this.provider.disconnect();
    }
  };

  onConnectionClose = (event: CloseEvent | null): void => {
    const code = event?.code ?? null;
    const state = closeTransition(this.state(), code);
    debug("yjs", "connection closed", { code, step: state.step });
    this.writableCloseCode.set(code);
    this.writableHasClosedOnce.set(true);
    this.state.set(state);
    if (state.step === "rejected" || state.step === "failed") {
      // stops the backoff of y-websocket
      this.provider.shouldConnect = false;
    }
  };

  onSync = (isSynced: boolean): void => {
    if (isSynced) {
      this.state.set({ step: "connected", failedAttempts: 0 });
    }
  };

  onAwarenessChange = (): void => {
    const onlineUsers = new Map<string, OnlineUser>();
    this.provider.awareness.getStates().forEach((state, clientId) => {
      if (!state["user"]) {
        return;
      }
      const isAnotherClient = clientId !== this.provider.awareness.clientID;
      // safeParse: a throw here would stop the listeners of y-prosemirror
      const { success, data, error } = onlineUserSchema.safeParse(state["user"]);
      if (!success) {
        if (isAnotherClient) {
          delete state["user"];
          if (!this.reportedClientIds.has(clientId)) {
            this.reportedClientIds.add(clientId);
            reportError(error);
          }
        }
        return;
      }
      if (isAnotherClient) {
        state["user"] = { ...data, color: getUserColorHex(data.colorAvatar) };
      }
      if (!onlineUsers.has(data.id)) {
        onlineUsers.set(data.id, data);
      }
    });
    this.onlineUsers.set([...onlineUsers.values()]);
  };

  onPageHide = (): void => {
    this.cleanUp();
  };

  onOnline = (): void => {
    this.writableIsOnline.set(true);
    if (this.step() === "connecting" || this.step() === "failed") {
      this.connect();
    }
  };

  onOffline = (): void => {
    this.writableIsOnline.set(false);
  };

  cleanUp(): void {
    this.provider.off("status", this.onStatus);
    this.provider.off("connection-close", this.onConnectionClose);
    this.provider.off("sync", this.onSync);
    window.removeEventListener("online", this.onOnline);
    window.removeEventListener("offline", this.onOffline);
    window.removeEventListener("pagehide", this.onPageHide);
    this.provider.awareness.off("change", this.onAwarenessChange);
    this.provider.destroy();
    this.provider.doc.destroy();
  }

  private async getToken(): Promise<string | null> {
    if (this.closeCode() !== CollaborationCloseCode.UNAUTHENTICATED) {
      return this.tokenRepositoryService.getAccessToken();
    }
    if (!this.tokenRepositoryService.hasUsableRefresh()) {
      return null;
    }
    try {
      return (await this.tokenRepositoryService.rotate()).access;
    } catch {
      debug("yjs", "rotate failed");
      return null;
    }
  }
}
