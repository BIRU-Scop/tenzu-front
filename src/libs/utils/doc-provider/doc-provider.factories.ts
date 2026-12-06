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

import * as Y from "yjs";
import * as awarenessProtocol from "y-protocols/awareness";
import * as encoding from "lib0/encoding";
import * as syncProtocol from "y-protocols/sync";
import { messageAwareness, messageSync } from "y-websocket";
import type { WsDocProvider } from "./index";
import { CollaborationCloseCode, CollaborationStep, MAX_FAILED_ATTEMPTS, OnlineUser } from "./doc-provider.model";

export const ABNORMAL_CLOSURE = 1006;

export function makeCloseEvent(code: number): CloseEvent {
  return new CloseEvent("close", { code });
}

export function setCollaborationStep(wsDocProvider: WsDocProvider, step: CollaborationStep): void {
  switch (step) {
    case "connecting":
      break;
    case "connected":
      wsDocProvider.onSync(true);
      break;
    case "rejected":
      wsDocProvider.onConnectionClose(makeCloseEvent(CollaborationCloseCode.FORBIDDEN));
      break;
    case "failed":
      for (let failedAttempts = 0; failedAttempts < MAX_FAILED_ATTEMPTS; failedAttempts++) {
        wsDocProvider.onConnectionClose(makeCloseEvent(ABNORMAL_CLOSURE));
      }
      break;
  }
}

export function makeOnlineUser(overrides: Partial<OnlineUser> = {}): OnlineUser {
  return {
    id: "user-1",
    name: "First User",
    colorAvatar: 1,
    ...overrides,
  };
}

export function makeAwarenessMessage(state: { user?: unknown; cursor?: unknown }): Uint8Array {
  const awareness = new awarenessProtocol.Awareness(new Y.Doc());
  awareness.setLocalState(state);
  const encoder = encoding.createEncoder();
  encoding.writeVarUint(encoder, messageAwareness);
  encoding.writeVarUint8Array(encoder, awarenessProtocol.encodeAwarenessUpdate(awareness, [awareness.clientID]));
  awareness.destroy();
  return encoding.toUint8Array(encoder);
}

export function makeSigninMessage(token: string): string {
  return JSON.stringify({ command: "signin", token });
}

export function makeTextCursor(fragment: Y.XmlFragment): { anchor: unknown; head: unknown } {
  const text = fragment.createTreeWalker((node) => node instanceof Y.XmlText).next().value as Y.XmlText;
  return {
    anchor: Y.relativePositionToJSON(Y.createRelativePositionFromTypeIndex(text, 0)),
    head: Y.relativePositionToJSON(Y.createRelativePositionFromTypeIndex(text, text.length)),
  };
}

export function makeSyncStep2Message(): Uint8Array {
  const encoder = encoding.createEncoder();
  encoding.writeVarUint(encoder, messageSync);
  syncProtocol.writeSyncStep2(encoder, new Y.Doc());
  return encoding.toUint8Array(encoder);
}
