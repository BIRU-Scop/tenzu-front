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

import { afterEach, describe, expect, it } from "vitest";

import { getUserColorHex } from "./user-color";

describe(getUserColorHex.name, () => {
  afterEach(() => {
    document.body.style.removeProperty("--color-1-background");
  });

  it("getUserColorHex returns #1f2d5a when --color-1-background is light-dark(#1f2d5a, #a9bdff)", () => {
    document.body.style.setProperty("--color-1-background", "light-dark(#1f2d5a, #a9bdff)");

    expect(getUserColorHex(1)).toBe("#1f2d5a");
  });
});
