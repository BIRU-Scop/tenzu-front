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

type WebSocketData = string | ArrayBuffer | Uint8Array;

export class WebSocketMock {
  static instances: WebSocketMock[] = [];
  static readonly CONNECTING = 0;
  static readonly OPEN = 1;
  static readonly CLOSING = 2;
  static readonly CLOSED = 3;

  static reset(): void {
    WebSocketMock.instances = [];
  }

  // y-websocket reads the constants on the instance (ws.readyState === ws.OPEN)
  readonly CONNECTING = WebSocketMock.CONNECTING;
  readonly OPEN = WebSocketMock.OPEN;
  readonly CLOSING = WebSocketMock.CLOSING;
  readonly CLOSED = WebSocketMock.CLOSED;

  readonly url: string;
  readyState: number = WebSocketMock.CONNECTING;
  binaryType: BinaryType = "blob";
  sent: WebSocketData[] = [];
  onopen: ((event: Event) => void) | null = null;
  onmessage: ((event: MessageEvent) => void) | null = null;
  onclose: ((event: CloseEvent) => void) | null = null;
  onerror: ((event: Event) => void) | null = null;

  server = {
    open: (): void => {
      this.readyState = WebSocketMock.OPEN;
      this.onopen?.(new Event("open"));
    },
    send: (data: WebSocketData): void => {
      this.onmessage?.(new MessageEvent("message", { data: data instanceof Uint8Array ? data.slice().buffer : data }));
    },
    close: (code: number): void => {
      this.readyState = WebSocketMock.CLOSED;
      this.onclose?.(new CloseEvent("close", { code }));
    },
  };

  constructor(url: string | URL) {
    this.url = url.toString();
    WebSocketMock.instances.push(this);
  }

  send(data: WebSocketData): void {
    this.sent.push(data);
  }

  close(): void {
    this.readyState = WebSocketMock.CLOSED;
  }
}
