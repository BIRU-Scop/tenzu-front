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

import * as z from "zod/v4";

export enum CollaborationCloseCode {
  INVALID_ID = 4400,
  UNAUTHENTICATED = 4401,
  FORBIDDEN = 4403,
  NOT_FOUND = 4404,
  MODIFY_PERMISSION_LOST = 4490,
}

export const onlineUserSchema = z.object({
  id: z.string(),
  name: z.string(),
  colorAvatar: z.int().positive(),
});
export type OnlineUser = z.infer<typeof onlineUserSchema>;

export type CollaborationStep = "connecting" | "connected" | "rejected" | "failed";

// redefine TokenRepositoryService type to avoid a import and future cycle dependencies
export type TokenRepository = {
  getAccessToken(): Promise<string | null>;
  hasUsableRefresh(): boolean;
  rotate(): Promise<{ access: string }>;
};

export const MAX_FAILED_ATTEMPTS = 10;
