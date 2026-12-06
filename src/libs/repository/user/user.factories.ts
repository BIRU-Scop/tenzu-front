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

import { UpdateUserProfilePayload, User, UserNested, VerificationInfo } from "@tenzu/repository/user/user.model";
import { makeTokens } from "@tenzu/repository/auth/auth.factories";

export function makeUserNested(overrides: Partial<UserNested> = {}): UserNested {
  return {
    id: "user-1",
    username: "jdoe",
    fullName: "John Doe",
    color: 1,
    email: "john.doe@example.com",
    ...overrides,
  };
}

export function makeUser(overrides: Partial<User> = {}): User {
  return {
    ...makeUserNested(),
    lang: "en",
    autoSaveMessageIsRead: true,
    ...overrides,
  };
}

export function makeUpdateUserProfilePayload(
  overrides: Partial<UpdateUserProfilePayload> = {},
): UpdateUserProfilePayload {
  return {
    fullName: "John Doe",
    lang: "en",
    ...overrides,
  };
}

export function makeVerificationInfo(overrides: Partial<VerificationInfo> = {}): VerificationInfo {
  return {
    auth: makeTokens(),
    ...overrides,
  };
}
