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

import * as z from "zod/v4";
import { tokensSchema } from "../auth/auth.model";
import type { InvitationTokens } from "../auth/auth.model";
import { workspaceNestedSchema } from "../workspace/workspace-nested.model";
import { projectNestedSchema, projectLinkNestedSchema } from "../project/project-nested.model";
import { projectInvitationNestedSchema } from "../project-invitations/project-invitation-nested.model";
import { workspaceInvitationNestedSchema } from "../workspace-invitations/workspace-invitation-nested.model";
import { optionalNullable } from "../base/schema-utils";
import { fileValueSchema } from "../base/misc.model";
import type { FileValue } from "../base/misc.model";

export const userNestedSchema = z.object({
  id: z.string(),
  username: z.string(),
  fullName: z.string().max(256),
  color: z.int(),
  email: z.email(),
  avatar: z.string().apply(optionalNullable),
});
export type UserNested = z.infer<typeof userNestedSchema>;

export const userSchema = userNestedSchema.extend({
  lang: z.string(),
  autoSaveMessageIsRead: z.boolean(),
});
export type User = z.infer<typeof userSchema>;

export const deleteUserEventContentSchema = z.object({
  userId: userSchema.shape.id,
});

export const updateUserEventContentSchema = z.object({
  user: userSchema,
});

export const verificationInfoSchema = z.object({
  auth: tokensSchema,
  workspaceInvitation: workspaceInvitationNestedSchema.apply(optionalNullable),
  projectInvitation: projectInvitationNestedSchema.apply(optionalNullable),
});
export type VerificationInfo = z.infer<typeof verificationInfoSchema>;

const workspaceForDeleteWithProjectsNestedSchema = workspaceNestedSchema.extend({
  projects: z.array(projectLinkNestedSchema),
});

export const userDeleteInfoSchema = z.object({
  onlyOwnerCollectiveWorkspaces: z.array(workspaceNestedSchema),
  onlyOwnerCollectiveProjects: z.array(projectNestedSchema),
  onlyMemberWorkspaces: z.array(workspaceForDeleteWithProjectsNestedSchema),
  onlyMemberProjects: z.array(projectNestedSchema),
});
export type UserDeleteInfo = z.infer<typeof userDeleteInfoSchema>;

export type SendVerifyUserValidator = Pick<User, "email"> & InvitationTokens;

export type CreateUserPayload = Pick<User, "fullName"> &
  SendVerifyUserValidator & {
    password: string;
    acceptTermsOfService: boolean;
    acceptPrivacyPolicy: boolean;
    color?: number;
    lang: string;
  };

export type UpdateUserPayload = Partial<
  Pick<User, "fullName" | "lang"> & {
    password: string;
    avatar?: FileValue;
    autoSaveMessageIsRead?: boolean;
  }
>;

export const USER_FULL_NAME_MAX_LENGTH = 50;

export const updateUserProfilePayloadSchema = userSchema.pick({ fullName: true, lang: true }).extend({
  fullName: z.string().min(1).max(USER_FULL_NAME_MAX_LENGTH),
  avatar: fileValueSchema.optional(),
});
export type UpdateUserProfilePayload = z.infer<typeof updateUserProfilePayloadSchema>;
