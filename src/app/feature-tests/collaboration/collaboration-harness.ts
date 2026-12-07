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

import { TestBed } from "@angular/core/testing";
import { Component, inputBinding, signal } from "@angular/core";
import { provideRouter, Router } from "@angular/router";
import { HttpStatusCode, provideHttpClient, withInterceptors } from "@angular/common/http";
import { HttpTestingController, provideHttpClientTesting, TestRequest } from "@angular/common/http/testing";
import { TestbedHarnessEnvironment } from "@angular/cdk/testing/testbed";
import { MatInputHarness } from "@angular/material/input/testing";
import { MatSnackBarHarness } from "@angular/material/snack-bar/testing";
import { vi } from "vitest";

import { StoryEditionComponent } from "../../workspace/project-detail/kanban-wrapper/story-detail/story-detail-panel-left/story-edition/story-edition.component";
import { httpInterceptor } from "@tenzu/utils/interceptors";
import { Tokens } from "@tenzu/repository/auth/auth.model";
import { makeTokens } from "@tenzu/repository/auth/auth.factories";
import { TokenRepositoryService } from "@tenzu/repository/auth/token/token-repository.service";
import { ConfigAppService } from "@tenzu/repository/config-app/config-app.service";
import { makeRole } from "@tenzu/repository/membership/membership.factories";
import { ProjectPermissions } from "@tenzu/repository/permission/permission.model";
import { ProjectDetail } from "@tenzu/repository/project/project.model";
import { makeProjectDetail } from "@tenzu/repository/project/project.factories";
import { ProjectRepositoryService } from "@tenzu/repository/project/project-repository.service";
import { ProjectMembership } from "@tenzu/repository/project-membership/project-membership.model";
import { ProjectMembershipRepositoryService } from "@tenzu/repository/project-membership/project-membership-repository.service";
import { StoryDetail } from "@tenzu/repository/story/story.model";
import { makeStoryDetail } from "@tenzu/repository/story/story.factories";
import { StoryRepositoryService } from "@tenzu/repository/story/story-repository.service";
import { makeUser } from "@tenzu/repository/user/user.factories";
import { UserStore } from "@tenzu/repository/user/user.store";
import { makeWorkflow } from "@tenzu/repository/workflow/workflow.factories";
import { WorkflowRepositoryService } from "@tenzu/repository/workflow/workflow-repository.service";
import { testingProviders } from "@tenzu/utils/testing/testings-providers";
import { getByRole, getTextByRole, queryByRole } from "@tenzu/utils/testing/aria-role";
import { makeSyncStep2Message, makeTextCursor } from "@tenzu/utils/doc-provider/doc-provider.factories";
import { WebSocketMock } from "@tenzu/utils/testing/websocket";

export type CollaborationHarness = Awaited<ReturnType<typeof collaborationHarness>>;

@Component({ template: "" })
class PageComponent {}

// the longest delay of retryWhenErrors before httpInterceptor retries a 5xx
const RETRY_MAX_DELAY_MS = 400;
// maxBackoffTime of y-websocket
const MAX_BACKOFF_TIME_MS = 2500;

export function afterTheBackoff(): Promise<unknown> {
  return vi.advanceTimersByTimeAsync(MAX_BACKOFF_TIME_MS);
}

export function afterTheSelectionDraw(): void {
  vi.advanceTimersByTime(0);
}

export function restoreTimers(): void {
  afterTheSelectionDraw();
  vi.useRealTimers();
}

type CollaborationHarnessOptions = {
  tokens?: Tokens | null;
  project?: ProjectDetail;
  projectMemberships?: ProjectMembership[];
};

const nextFrame = (): Promise<void> => new Promise((resolve) => requestAnimationFrame(() => resolve()));

async function waitForAriaReadonly(root: HTMLElement, ariaReadonly: "true" | "false"): Promise<void> {
  while (queryByRole(root, "textbox")?.getAttribute("aria-readonly") !== ariaReadonly) {
    await nextFrame();
  }
}

export const projectWithoutModifyStory = makeProjectDetail({
  id: "project-1",
  workspaceId: "workspace-1",
  userRole: makeRole({ permissions: [] }),
});

export async function connectedStoryEdition(options: CollaborationHarnessOptions = {}): Promise<CollaborationHarness> {
  const harness = await collaborationHarness(options);
  await harness.openTheWebSocket();
  await harness.synchronizeTheConnection();
  return harness;
}

export async function collaborationHarness({
  tokens = makeTokens({ username: "1user" }),
  project = makeProjectDetail({
    id: "project-1",
    workspaceId: "workspace-1",
    userRole: makeRole({ permissions: [ProjectPermissions.MODIFY_STORY] }),
  }),
  projectMemberships = [],
}: CollaborationHarnessOptions = {}) {
  localStorage.clear();
  WebSocketMock.reset();
  vi.stubGlobal("WebSocket", WebSocketMock);
  TestBed.configureTestingModule({
    providers: [
      testingProviders,
      provideHttpClient(withInterceptors([httpInterceptor])),
      provideHttpClientTesting(),
      provideRouter([{ path: "**", component: PageComponent }]),
    ],
  });
  const tokenRepositoryService = TestBed.inject(TokenRepositoryService);
  if (tokens) {
    tokenRepositoryService.set(tokens);
  }
  const story = makeStoryDetail({ projectId: "project-1", ref: 42 });
  const projectRepositoryService = TestBed.inject(ProjectRepositoryService);
  projectRepositoryService.setEntityDetail(project);
  TestBed.inject(ProjectMembershipRepositoryService).upsertMultipleEntitiesSummary(projectMemberships);
  TestBed.inject(StoryRepositoryService).setEntityDetail(story);
  TestBed.inject(WorkflowRepositoryService).setEntityDetail(makeWorkflow({ slug: "main" }));
  const user = makeUser({ username: "1user" });
  await TestBed.inject(UserStore).patchMe(user);
  const fixture = TestBed.createComponent(StoryEditionComponent, {
    bindings: [
      inputBinding("project", () => projectRepositoryService.entityDetail() ?? project),
      inputBinding("story", signal(story)),
      inputBinding("user", signal(user)),
    ],
  });
  const loader = TestbedHarnessEnvironment.loader(fixture);
  const httpMock = TestBed.inject(HttpTestingController);
  const apiUrl = TestBed.inject(ConfigAppService).apiUrl();
  await fixture.whenStable();
  await waitForAriaReadonly(fixture.nativeElement, "true");

  const lastWebSocket = (): WebSocketMock => {
    const webSocket = WebSocketMock.instances.at(-1);
    if (!webSocket) {
      throw new Error("no WebSocket created");
    }
    return webSocket;
  };

  const textbox = (): HTMLElement => getByRole(fixture.nativeElement, "textbox");

  const whenStable = async (): Promise<void> => {
    await fixture.whenStable();
    await waitForAriaReadonly(fixture.nativeElement, `${!fixture.componentInstance.canEdit()}`);
  };

  const pendingPatches: TestRequest[] = [];
  const patches = (): TestRequest[] => {
    pendingPatches.push(...httpMock.match({ url: `${apiUrl}/projects/project-1/stories/42`, method: "PATCH" }));
    return [...pendingPatches];
  };

  return {
    fixture,
    loader,
    router: TestBed.inject(Router),
    async setProject(projectDetail: ProjectDetail): Promise<void> {
      projectRepositoryService.setEntityDetail(projectDetail);
      await whenStable();
    },
    server: () => lastWebSocket().server,
    sentTexts: () => lastWebSocket().sent.filter((data) => typeof data === "string"),
    async openTheWebSocket(): Promise<void> {
      lastWebSocket().server.open();
      await whenStable();
    },
    async synchronizeTheConnection(): Promise<void> {
      lastWebSocket().server.send(makeSyncStep2Message());
      await whenStable();
    },
    statusText: () => getTextByRole(fixture.nativeElement, "status"),
    textbox,
    avatarInitials: () =>
      [...(fixture.nativeElement as HTMLElement).querySelectorAll("app-avatar")].map(
        (avatar) => avatar.textContent?.trim() ?? "",
      ),
    async insertText(text: string): Promise<void> {
      textbox().focus();
      document.execCommand("insertText", false, text);
      while (textbox().textContent !== text) {
        await nextFrame();
      }
    },
    textCursor: () =>
      makeTextCursor(fixture.componentInstance.wsDocProvider()!.provider.doc.getXmlFragment("document-store")),
    selectionStyle: () =>
      (fixture.nativeElement as HTMLElement).querySelector(".ProseMirror-yjs-selection")?.getAttribute("style") ?? null,
    getTitleInput: () => loader.getHarness(MatInputHarness),
    async notificationText(): Promise<string> {
      const documentRootLoader = TestbedHarnessEnvironment.documentRootLoader(fixture);
      let snackBar = await documentRootLoader.getHarnessOrNull(MatSnackBarHarness);
      while (snackBar === null) {
        await nextFrame();
        snackBar = await documentRootLoader.getHarnessOrNull(MatSnackBarHarness);
      }
      return (await (await snackBar.host()).text({ exclude: "mat-icon" })).trim();
    },
    async flushRefresh(response: Tokens | HttpStatusCode): Promise<void> {
      while (tokenRepositoryService.step() === "rotating") {
        for (const refresh of httpMock.match(`${apiUrl}/auth/token/refresh`)) {
          if (typeof response === "number") {
            refresh.flush(null, { status: response, statusText: HttpStatusCode[response] });
            vi.advanceTimersByTime(RETRY_MAX_DELAY_MS);
          } else {
            refresh.flush(response);
          }
        }
        await nextFrame();
      }
      await fixture.whenStable();
    },
    projectRequests: (): TestRequest[] => httpMock.match({ url: `${apiUrl}/projects/project-1`, method: "GET" }),
    async flushProject(projectDetail: ProjectDetail): Promise<void> {
      httpMock.expectOne({ url: `${apiUrl}/projects/project-1`, method: "GET" }).flush({ data: projectDetail });
      await whenStable();
    },
    patches,
    patchTitles: (): unknown[] => patches().map((patch) => patch.request.body.title),
    async flushPatch(response: StoryDetail | HttpStatusCode): Promise<void> {
      const [patch] = patches();
      pendingPatches.shift();
      if (typeof response === "number") {
        patch.flush(null, { status: response, statusText: HttpStatusCode[response] });
      } else {
        patch.flush({ data: response });
      }
      while (fixture.componentInstance.isSaving()) {
        await nextFrame();
      }
      await fixture.whenStable();
    },
    whenStable,
  };
}
