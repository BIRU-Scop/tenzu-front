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

import { CollaborationCloseCode, CollaborationStep, MAX_FAILED_ATTEMPTS } from "./doc-provider.model";

export type CloseState = {
  step: CollaborationStep;
  failedAttempts: number;
};

export function closeTransition(state: CloseState, code: number | null): CloseState {
  if (state.step === "rejected" || state.step === "failed") {
    return state;
  }
  switch (code) {
    case CollaborationCloseCode.INVALID_ID:
    case CollaborationCloseCode.FORBIDDEN:
    case CollaborationCloseCode.NOT_FOUND:
      return { ...state, step: "rejected" };
  }
  if (state.step === "connected") {
    return { ...state, step: "connecting" };
  }
  const failedAttempts = state.failedAttempts + 1;
  return { step: failedAttempts >= MAX_FAILED_ATTEMPTS ? "failed" : "connecting", failedAttempts };
}
