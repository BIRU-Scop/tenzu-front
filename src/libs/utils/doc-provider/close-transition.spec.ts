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

import { describe, expect, it } from "vitest";

import { closeTransition, CloseState } from "./close-transition";
import { ABNORMAL_CLOSURE } from "./doc-provider.factories";
import { CollaborationCloseCode, CollaborationStep, MAX_FAILED_ATTEMPTS } from "./doc-provider.model";

type Row = { state: CloseState; code: number | null; expected: CloseState };

const REJECTED_CODES = [
  CollaborationCloseCode.INVALID_ID,
  CollaborationCloseCode.FORBIDDEN,
  CollaborationCloseCode.NOT_FOUND,
];
const ORDINARY_CODES = [
  null,
  ABNORMAL_CLOSURE,
  CollaborationCloseCode.UNAUTHENTICATED,
  CollaborationCloseCode.MODIFY_PERMISSION_LOST,
];
const CODES = [...ORDINARY_CODES, ...REJECTED_CODES];
const ATTEMPT_STEPS: CollaborationStep[] = ["connecting", "connected"];
const NO_ATTEMPT_STEPS: CollaborationStep[] = ["rejected", "failed"];

const ROWS: Row[] = [
  ...ORDINARY_CODES.flatMap((code): Row[] => [
    {
      state: { step: "connected", failedAttempts: 0 },
      code,
      expected: { step: "connecting", failedAttempts: 0 },
    },
    {
      state: { step: "connecting", failedAttempts: 0 },
      code,
      expected: { step: "connecting", failedAttempts: 1 },
    },
    {
      state: { step: "connecting", failedAttempts: MAX_FAILED_ATTEMPTS - 1 },
      code,
      expected: { step: "failed", failedAttempts: MAX_FAILED_ATTEMPTS },
    },
  ]),
  ...REJECTED_CODES.flatMap((code) =>
    ATTEMPT_STEPS.map((step): Row => ({
      state: { step, failedAttempts: 0 },
      code,
      expected: { step: "rejected", failedAttempts: 0 },
    })),
  ),
  ...CODES.flatMap((code) =>
    NO_ATTEMPT_STEPS.map((step): Row => ({
      state: { step, failedAttempts: MAX_FAILED_ATTEMPTS },
      code,
      expected: { step, failedAttempts: MAX_FAILED_ATTEMPTS },
    })),
  ),
];

describe("closeTransition", () => {
  it.each(ROWS)(
    "closeTransition returns { step: $expected.step, failedAttempts: $expected.failedAttempts } from { step: $state.step, failedAttempts: $state.failedAttempts } with $code",
    ({ state, code, expected }) => {
      expect(closeTransition(state, code)).toEqual(expected);
    },
  );
});
