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

import { applicationConfig, Meta, moduleMetadata, StoryObj } from "@storybook/angular-vite";
import { Component, importProvidersFrom, inject, OnInit } from "@angular/core";
import { provideHttpClient } from "@angular/common/http";
import { provideRouter } from "@angular/router";
import { provideTranslocoScope } from "@jsverse/transloco";
import { JwtModule } from "@auth0/angular-jwt";
import { StoryCardComponent } from "../../app/workspace/project-detail/kanban-wrapper/project-kanban/story-card/story-card.component";
import { ProjectMembershipEntitiesStore } from "@tenzu/repository/project-membership/project-membership-entities.store";
import { StoryTagEntitiesSummaryStore } from "@tenzu/repository/story-tag/story-tag-entities.store";
import { makeStoryTagWithCount } from "@tenzu/repository/story-tag/story-tag.factories";
import { withConfigApp, withTransloco } from "../storybook-providers";
import { StoryDetail } from "@tenzu/repository/story/story.model";

const members = [
  {
    id: "m1",
    projectId: "p1",
    roleId: "r1",
    user: { id: "u1", username: "ggray", fullName: "Gigi Gray", color: 1, email: "gigi@example.com" },
  },
  {
    id: "m2",
    projectId: "p1",
    roleId: "r1",
    user: { id: "u2", username: "ayilmaz", fullName: "Ayla Yilmaz", color: 3, email: "ayla@example.com" },
  },
  {
    id: "m3",
    projectId: "p1",
    roleId: "r1",
    user: { id: "u3", username: "bmartin", fullName: "Bea Martin", color: 2, email: "bea@example.com" },
  },
  {
    id: "m4",
    projectId: "p1",
    roleId: "r1",
    user: { id: "u4", username: "cdupont", fullName: "Cyril Dupont", color: 4, email: "cyril@example.com" },
  },
];

@Component({
  selector: "app-story-card-storybook",
  standalone: true,
  imports: [StoryCardComponent],
  template: `
    <div class="flex flex-col gap-12">
      <section class="flex flex-col gap-4">
        <h1>Default - title on 2 lines, two assignees</h1>
        <ul class="flex flex-row flex-wrap gap-4 items-start">
          <li class="w-60 h-[102px]">
            <app-story-card class="block w-56" [story]="twoLineStory" [hasModifyPermission]="true" />
          </li>
        </ul>
      </section>

      <section class="flex flex-col gap-4">
        <h1>Title length</h1>
        <ul class="flex flex-row flex-wrap gap-4 items-start">
          <li class="w-60 h-[102px]">
            <app-story-card class="block w-56" [story]="shortStory" [hasModifyPermission]="true" />
          </li>
          <li class="w-60 h-[102px]">
            <app-story-card class="block w-56" [story]="twoLineStory" [hasModifyPermission]="true" />
          </li>
          <li class="w-60 h-[102px]">
            <app-story-card class="block w-56" [story]="longStory" [hasModifyPermission]="true" />
          </li>

          <li class="w-60 h-[102px]">
            <app-story-card class="block w-56" [story]="blockedVariant(shortStory)" [hasModifyPermission]="true" />
          </li>
          <li class="w-60 h-[102px]">
            <app-story-card class="block w-56" [story]="blockedVariant(twoLineStory)" [hasModifyPermission]="true" />
          </li>
          <li class="w-60 h-[102px]">
            <app-story-card class="block w-56" [story]="blockedVariant(longStory)" [hasModifyPermission]="true" />
          </li>
        </ul>
      </section>

      <section class="flex flex-col gap-4">
        <h1>Assignees - variations</h1>
        <ul class="flex flex-row flex-wrap gap-4 items-start">
          <li class="w-60 h-[102px]">
            <app-story-card class="block w-56" [story]="oneAssigneeStory" [hasModifyPermission]="true" />
          </li>
          <li class="w-60 h-[102px]">
            <app-story-card class="block w-56" [story]="manyAssigneesStory" [hasModifyPermission]="true" />
          </li>

          <li class="w-60 h-[102px]">
            <app-story-card
              class="block w-56"
              [story]="blockedVariant(oneAssigneeStory)"
              [hasModifyPermission]="true"
            />
          </li>
          <li class="w-60 h-[102px]">
            <app-story-card
              class="block w-56"
              [story]="blockedVariant(manyAssigneesStory)"
              [hasModifyPermission]="true"
            />
          </li>
        </ul>
      </section>

      <section class="flex flex-col gap-4">
        <h1>Tags - read-only chips, overflow badge</h1>
        <ul class="flex flex-row flex-wrap gap-4 items-start">
          <li class="w-60">
            <app-story-card class="block w-56" [story]="taggedStory" [hasModifyPermission]="true" />
          </li>
          <li class="w-60">
            <app-story-card class="block w-56" [story]="manyTagsStory" [hasModifyPermission]="true" />
          </li>

          <li class="w-60">
            <app-story-card class="block w-56" [story]="blockedVariant(taggedStory)" [hasModifyPermission]="true" />
          </li>
          <li class="w-60">
            <app-story-card class="block w-56" [story]="blockedVariant(manyTagsStory)" [hasModifyPermission]="true" />
          </li>
        </ul>
      </section>

      <section class="flex flex-col gap-4">
        <h1>No assignees</h1>
        <div class="flex flex-row flex-wrap gap-8 items-start">
          <div class="flex flex-col gap-2">
            <h2 class="text-sm">With modify permission</h2>
            <div class="w-60 h-[102px]">
              <app-story-card class="block w-56" [story]="noAssigneeStory" [hasModifyPermission]="true" />
            </div>
          </div>
          <div class="flex flex-col gap-2">
            <h2 class="text-sm">Read-only</h2>
            <div class="w-60 h-[102px]">
              <app-story-card class="block w-56" [story]="noAssigneeStory" [hasModifyPermission]="false" />
            </div>
          </div>
        </div>
      </section>
    </div>
  `,
})
class StoryStoryCardStorybookComponent implements OnInit {
  private readonly membershipStore = inject(ProjectMembershipEntitiesStore);
  private readonly tagsStore = inject(StoryTagEntitiesSummaryStore);

  readonly shortStory = { ref: 12, title: "Short title", projectId: "p1", assigneeIds: ["u1"], tagIds: [] };
  readonly twoLineStory = {
    ref: 235,
    title: "Card User story sur 2 lignes",
    projectId: "p1",
    assigneeIds: ["u1", "u2"],
    tagIds: [],
  };
  readonly longStory = {
    ref: 999,
    title:
      "A very long story title that will be clamped to two visible lines and the rest gets truncated with an ellipsis",
    projectId: "p1",
    assigneeIds: ["u1", "u2"],
    tagIds: [],
  };
  readonly oneAssigneeStory = {
    ref: 42,
    title: "Single assignee story",
    projectId: "p1",
    assigneeIds: ["u1"],
    tagIds: [],
  };
  readonly manyAssigneesStory = {
    ref: 88,
    title: "Many assignees story",
    projectId: "p1",
    assigneeIds: ["u1", "u2", "u3", "u4"],
    tagIds: [],
  };
  readonly noAssigneeStory = { ref: 7, title: "No assignees yet", projectId: "p1", assigneeIds: [], tagIds: [] };
  readonly taggedStory = {
    ref: 51,
    title: "Two tags story",
    projectId: "p1",
    assigneeIds: ["u1"],
    tagIds: ["tag-1", "tag-2"],
  };
  // 5 tags, MAX_VISIBLE_TAGS = 3 -> "+2" badge listing the hidden labels.
  readonly manyTagsStory = {
    ref: 52,
    title: "Many tags story",
    projectId: "p1",
    assigneeIds: [],
    tagIds: ["tag-1", "tag-2", "tag-3", "tag-4", "tag-5"],
  };

  ngOnInit() {
    this.membershipStore.setAllEntities(members);
    this.tagsStore.setAllEntities(
      ["bug", "feature", "urgent", "backend", "design"].map((label, index) =>
        makeStoryTagWithCount({ id: `tag-${index + 1}`, label, color: index + 1 }),
      ),
    );
  }

  blockedVariant(story: Partial<StoryDetail>): Partial<StoryDetail> {
    return { ...story, blocked: true };
  }
}

type Story = StoryObj<StoryStoryCardStorybookComponent>;

const meta: Meta<StoryStoryCardStorybookComponent> = {
  component: StoryStoryCardStorybookComponent,
  title: "Components/StoryCard",
  decorators: [
    withTransloco,
    withConfigApp,
    moduleMetadata({}),
    applicationConfig({
      providers: [
        provideHttpClient(),
        provideRouter([{ path: "**", children: [] }]),
        provideTranslocoScope("workflow"),
        importProvidersFrom(
          JwtModule.forRoot({
            config: { tokenGetter: () => null, allowedDomains: ["localhost"] },
          }),
        ),
      ],
    }),
  ],
};

export default meta;

export const Compositions: Story = {
  render: (args) => ({
    props: args,
    template: `<app-story-card-storybook />`,
  }),
};
