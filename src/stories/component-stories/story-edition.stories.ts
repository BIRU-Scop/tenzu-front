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
import { Component, DestroyRef, importProvidersFrom, inject, signal, viewChild } from "@angular/core";
import { provideHttpClient } from "@angular/common/http";
import { provideRouter } from "@angular/router";
import { provideTranslocoScope } from "@jsverse/transloco";
import { JwtModule } from "@auth0/angular-jwt";
import { MatButton } from "@angular/material/button";
import { StoryEditionComponent } from "../../app/workspace/project-detail/kanban-wrapper/story-detail/story-detail-panel-left/story-edition/story-edition.component";
import { makeTokens } from "@tenzu/repository/auth/auth.factories";
import { TokenRepositoryService } from "@tenzu/repository/auth/token/token-repository.service";
import { makeRole } from "@tenzu/repository/membership/membership.factories";
import { ProjectPermissions } from "@tenzu/repository/permission/permission.model";
import { ProjectDetail } from "@tenzu/repository/project/project.model";
import { makeProjectDetail } from "@tenzu/repository/project/project.factories";
import { makeStoryDetail } from "@tenzu/repository/story/story.factories";
import { makeUser } from "@tenzu/repository/user/user.factories";
import {
  ABNORMAL_CLOSURE,
  setCollaborationStep,
  makeSyncStep2Message,
} from "@tenzu/utils/doc-provider/doc-provider.factories";
import { CollaborationCloseCode } from "@tenzu/utils/doc-provider/doc-provider.model";
import { WebSocketMock } from "@tenzu/utils/testing/websocket";
import { withConfigApp, withTransloco } from "../storybook-providers";

const COLLABORATION_CASES = [
  "connecting",
  "connecting_without_modify_story",
  "connected",
  "no_modify_permission",
  "title_saving",
  "rejected_forbidden",
  "rejected_not_found",
  "rejected_invalid_id",
  "rejected_without_close_code",
  "reconnecting",
  "failed",
  "offline",
] as const;
type CollaborationCase = (typeof COLLABORATION_CASES)[number];

const WITHOUT_MODIFY_STORY_CASES: CollaborationCase[] = ["connecting_without_modify_story", "no_modify_permission"];
const CONNECTING_CASES: CollaborationCase[] = ["connecting", "connecting_without_modify_story"];
const CONNECTING_DURATIONS_MS = [500, 2000];
const MOUNT_POLL_INTERVAL_MS = 10;

const BrowserWebSocket = WebSocket;

function CollaborationWebSocket(url: string | URL, protocols?: string | string[]): WebSocketMock | WebSocket {
  return url.toString().includes("/collaboration/") ? new WebSocketMock(url) : new BrowserWebSocket(url, protocols);
}
Object.assign(CollaborationWebSocket, {
  CONNECTING: BrowserWebSocket.CONNECTING,
  OPEN: BrowserWebSocket.OPEN,
  CLOSING: BrowserWebSocket.CLOSING,
  CLOSED: BrowserWebSocket.CLOSED,
});

@Component({
  selector: "app-story-edition-storybook",
  imports: [StoryEditionComponent, MatButton],
  template: `
    <div class="flex flex-col gap-8">
      <section class="flex flex-col gap-4">
        <h1>Collaboration case</h1>
        <div class="flex flex-row flex-wrap gap-2">
          @for (collaborationCase of collaborationCases; track collaborationCase) {
            <button type="button" matButton="outlined" (click)="show(collaborationCase)">
              {{ collaborationCase }}
            </button>
          }
        </div>
      </section>

      <section class="flex flex-col gap-4">
        <h1>Connecting duration</h1>
        <div class="flex flex-row flex-wrap gap-2">
          @for (connectingDurationMs of connectingDurationsMs; track connectingDurationMs) {
            <button type="button" matButton="outlined" (click)="connectAfter(connectingDurationMs)">
              connected after {{ connectingDurationMs }} ms
            </button>
          }
        </div>
      </section>

      <section class="flex flex-col gap-4">
        <h1>{{ shown() }}</h1>
        @for (mount of mounts(); track mount.id) {
          <div class="flex flex-col h-[32rem] max-w-3xl">
            <app-story-edition [project]="mount.project" [story]="story" [user]="user" />
          </div>
        }
      </section>
    </div>
  `,
})
class StoryEditionStorybookComponent {
  readonly collaborationCases = COLLABORATION_CASES;
  readonly connectingDurationsMs = CONNECTING_DURATIONS_MS;
  readonly story = makeStoryDetail({ projectId: "project-1", ref: 42, title: "Write the release notes" });
  readonly user = makeUser({ username: "1user" });
  readonly mounts = signal<{ id: number; project: ProjectDetail }[]>([]);
  readonly shown = signal("");
  readonly storyEdition = viewChild(StoryEditionComponent);
  private readonly tokenRepositoryService = inject(TokenRepositoryService);

  constructor() {
    window.WebSocket = CollaborationWebSocket as unknown as typeof WebSocket;
    inject(DestroyRef).onDestroy(() => {
      window.WebSocket = BrowserWebSocket;
    });
    void this.show("connecting");
  }

  async show(collaborationCase: CollaborationCase): Promise<void> {
    this.shown.set(collaborationCase);
    const server = await this.mount(!WITHOUT_MODIFY_STORY_CASES.includes(collaborationCase));
    const wsDocProvider = this.storyEdition()?.wsDocProvider();
    if (!server || !wsDocProvider || CONNECTING_CASES.includes(collaborationCase)) {
      return;
    }
    if (collaborationCase === "rejected_without_close_code") {
      this.tokenRepositoryService.clear();
      server.open();
      return;
    }
    server.open();
    server.send(makeSyncStep2Message());
    switch (collaborationCase) {
      case "title_saving":
        this.storyEdition()?.isSaving.set(true);
        break;
      case "rejected_forbidden":
        server.close(CollaborationCloseCode.FORBIDDEN);
        break;
      case "rejected_not_found":
        server.close(CollaborationCloseCode.NOT_FOUND);
        break;
      case "rejected_invalid_id":
        server.close(CollaborationCloseCode.INVALID_ID);
        break;
      case "reconnecting":
        server.close(ABNORMAL_CLOSURE);
        break;
      case "failed":
        server.close(ABNORMAL_CLOSURE);
        setCollaborationStep(wsDocProvider, "failed");
        break;
      case "offline":
        wsDocProvider.onOffline();
        server.close(ABNORMAL_CLOSURE);
        break;
    }
  }

  async connectAfter(connectingDurationMs: number): Promise<void> {
    this.shown.set(`connected after ${connectingDurationMs} ms`);
    const server = await this.mount(true);
    setTimeout(() => {
      server?.open();
      server?.send(makeSyncStep2Message());
    }, connectingDurationMs);
  }

  private async mount(hasModifyPermission: boolean): Promise<WebSocketMock["server"] | null> {
    WebSocketMock.reset();
    this.tokenRepositoryService.set(makeTokens({ username: "1user" }));
    const id = (this.mounts()[0]?.id ?? 0) + 1;
    const project = makeProjectDetail({
      id: "project-1",
      userRole: makeRole({ permissions: hasModifyPermission ? [ProjectPermissions.MODIFY_STORY] : [] }),
    });
    this.mounts.set([{ id, project }]);
    while (WebSocketMock.instances.length === 0) {
      await new Promise((resolve) => setTimeout(resolve, MOUNT_POLL_INTERVAL_MS));
      if (this.mounts()[0]?.id !== id) {
        return null;
      }
    }
    return WebSocketMock.instances[0].server;
  }
}

type Story = StoryObj<StoryEditionStorybookComponent>;

const meta: Meta<StoryEditionStorybookComponent> = {
  component: StoryEditionStorybookComponent,
  title: "Components/StoryEdition",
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
    template: `<app-story-edition-storybook />`,
  }),
};
