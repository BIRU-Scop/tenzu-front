/*
 * Copyright (C) 2025-2026 BIRU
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

import { afterEach, beforeEach, describe, expect, it, Mocked, vi } from "vitest";
import { ComponentFixture, TestBed } from "@angular/core/testing";
import { Component, ErrorHandler, input, inputBinding, output, signal } from "@angular/core";
import { By } from "@angular/platform-browser";
import { HarnessLoader } from "@angular/cdk/testing";
import { TestbedHarnessEnvironment } from "@angular/cdk/testing/testbed";
import { MatFormFieldHarness } from "@angular/material/form-field/testing";
import { MatInputHarness } from "@angular/material/input/testing";
import { MatProgressSpinnerHarness } from "@angular/material/progress-spinner/testing";

import { StoryEditionComponent, TITLE_SAVE_DELAY_MS } from "./story-edition.component";
import { StoryDetailFacade } from "../../story-detail.facade";
import { EditorCollaborationComponent } from "@tenzu/shared/components/editor";
import { WsDocProvider } from "@tenzu/utils/doc-provider";
import { CollaborationCloseCode, CollaborationStep } from "@tenzu/utils/doc-provider/doc-provider.model";
import {
  ABNORMAL_CLOSURE,
  makeCloseEvent,
  makeOnlineUser,
  setCollaborationStep,
} from "@tenzu/utils/doc-provider/doc-provider.factories";
import { ProjectMembershipRepositoryService } from "@tenzu/repository/project-membership/project-membership-repository.service";
import { makeProjectMembership } from "@tenzu/repository/project-membership/project-membership.factories";
import { TokenRepositoryService } from "@tenzu/repository/auth/token/token-repository.service";
import { makeTokens } from "@tenzu/repository/auth/auth.factories";
import { StoryAttachmentRepositoryService } from "@tenzu/repository/story-attachment/story-attachment-repository.service";
import { makeProjectDetail } from "@tenzu/repository/project/project.factories";
import { makeRole } from "@tenzu/repository/membership/membership.factories";
import { ProjectPermissions } from "@tenzu/repository/permission/permission.model";
import { makeStoryDetail } from "@tenzu/repository/story/story.factories";
import { StoryDetail } from "@tenzu/repository/story/story.model";
import { makeUser, makeUserNested } from "@tenzu/repository/user/user.factories";
import { User } from "@tenzu/repository/user/user.model";
import { NotificationService } from "@tenzu/utils/services/notification";
import { testingProviders } from "@tenzu/utils/testing/testings-providers";
import { mockService } from "@tenzu/utils/testing/mocks";
import { translation } from "@tenzu/utils/testing/translation";
import { getByRole } from "@tenzu/utils/testing/aria-role";
import { WebSocketMock } from "@tenzu/utils/testing/websocket";

@Component({ selector: "app-editor-collaboration-block", template: "", host: { tabindex: "-1" } })
class EditorCollaborationStubComponent {
  wsDocProvider = input.required<WsDocProvider>();
  user = input.required<User>();
  uploadFile = input.required<unknown>();
  readonly = input(false);
  ariaLabel = input.required<string>();
  fileDeleted = output<string>();
  focusEditor = vi.fn();
}

describe(StoryEditionComponent.name, () => {
  let fixture: ComponentFixture<StoryEditionComponent>;
  let loader: HarnessLoader;
  let storyDetailFacadeMock: Mocked<StoryDetailFacade>;
  let notificationServiceMock: Mocked<NotificationService>;
  let errorHandlerMock: Mocked<ErrorHandler>;
  const story = signal(makeStoryDetail());
  const projectWithModifyStory = makeProjectDetail({
    id: "project-1",
    userRole: makeRole({ permissions: [ProjectPermissions.MODIFY_STORY] }),
  });
  const projectWithoutModifyStory = makeProjectDetail({ id: "project-1", userRole: makeRole({ permissions: [] }) });
  const project = signal(projectWithModifyStory);

  const getTitleInput = (): Promise<MatInputHarness> => loader.getHarness(MatInputHarness);

  const getEditorStub = (): EditorCollaborationStubComponent =>
    fixture.debugElement.query(By.directive(EditorCollaborationStubComponent)).componentInstance;

  const getEditorElement = (): HTMLElement =>
    fixture.debugElement.query(By.directive(EditorCollaborationStubComponent)).nativeElement;

  const getCollaborationMessage = (): HTMLElement => getByRole(fixture.nativeElement, "status");

  const setStep = (step: CollaborationStep): void => {
    setCollaborationStep(fixture.componentInstance.wsDocProvider()!, step);
  };

  const server = (): WebSocketMock["server"] => WebSocketMock.instances[WebSocketMock.instances.length - 1].server;

  const setTitle = async (title: string): Promise<void> => {
    fixture.componentInstance.storyModel.set({ title });
    await fixture.whenStable();
  };

  const setHasModifyPermission = async (hasModifyPermission: boolean): Promise<void> => {
    project.set(hasModifyPermission ? projectWithModifyStory : projectWithoutModifyStory);
    await fixture.whenStable();
  };

  beforeEach(async () => {
    vi.stubGlobal("WebSocket", WebSocketMock);
    story.set(makeStoryDetail({ projectId: "project-1", ref: 42, title: "Title" }));
    project.set(projectWithModifyStory);
    storyDetailFacadeMock = mockService(StoryDetailFacade);
    notificationServiceMock = mockService(NotificationService);
    errorHandlerMock = { handleError: vi.fn() };
    TestBed.configureTestingModule({
      providers: [
        testingProviders,
        { provide: StoryDetailFacade, useValue: storyDetailFacadeMock },
        { provide: StoryAttachmentRepositoryService, useValue: mockService(StoryAttachmentRepositoryService) },
        { provide: NotificationService, useValue: notificationServiceMock },
        { provide: ErrorHandler, useValue: errorHandlerMock },
      ],
    });
    TestBed.overrideComponent(StoryEditionComponent, {
      remove: { imports: [EditorCollaborationComponent] },
      add: { imports: [EditorCollaborationStubComponent] },
    });
    TestBed.inject(TokenRepositoryService).set(makeTokens({ access: "access-token" }));
    fixture = TestBed.createComponent(StoryEditionComponent, {
      bindings: [
        inputBinding("project", project),
        inputBinding("story", story),
        inputBinding("user", signal(makeUser())),
      ],
    });
    loader = TestbedHarnessEnvironment.loader(fixture);
    await fixture.whenStable();
  });

  afterEach(() => {
    fixture.destroy();
    vi.useRealTimers();
    WebSocketMock.reset();
    vi.restoreAllMocks();
    vi.unstubAllGlobals();
  });

  it("StoryEditionComponent calls cleanUp on its WsDocProvider when destroyed", () => {
    const cleanUp = vi.spyOn(WsDocProvider.prototype, "cleanUp");

    fixture.destroy();

    expect(cleanUp).toHaveBeenCalledOnce();
  });

  it("StoryEditionComponent creates a new WsDocProvider when the ref of story changes", async () => {
    const wsDocProvider = fixture.componentInstance.wsDocProvider();

    story.set({ ...story(), ref: 43 });
    await fixture.whenStable();

    expect(fixture.componentInstance.wsDocProvider()).not.toBe(wsDocProvider);
  });

  it("StoryEditionComponent calls cleanUp on its WsDocProvider when the ref of story changes", async () => {
    const cleanUp = vi.spyOn(WsDocProvider.prototype, "cleanUp");

    story.set({ ...story(), ref: 43 });
    await fixture.whenStable();

    expect(cleanUp).toHaveBeenCalledOnce();
  });

  it("StoryEditionComponent keeps its WsDocProvider when story changes without changing its ref", async () => {
    const wsDocProvider = fixture.componentInstance.wsDocProvider();

    story.set({ ...story(), totalComments: 1 });
    await fixture.whenStable();

    expect(fixture.componentInstance.wsDocProvider()).toBe(wsDocProvider);
  });

  it("storyModel keeps the typed title when story changes without changing its title", async () => {
    setStep("connected");
    await (await getTitleInput()).setValue("New title");

    story.set({ ...story(), totalComments: 1 });

    expect(await (await getTitleInput()).getValue()).toBe("New title");
  });

  it("storyModel takes the title of story when the title of story changes", async () => {
    setStep("connected");
    await (await getTitleInput()).setValue("New title");

    story.set({ ...story(), title: "Renamed title" });

    expect(await (await getTitleInput()).getValue()).toBe("Renamed title");
  });

  it.each<{ step: CollaborationStep; hasModifyPermission: boolean; canEdit: boolean }>([
    { step: "connecting", hasModifyPermission: true, canEdit: false },
    { step: "connecting", hasModifyPermission: false, canEdit: false },
    { step: "connected", hasModifyPermission: true, canEdit: true },
    { step: "connected", hasModifyPermission: false, canEdit: false },
    { step: "rejected", hasModifyPermission: true, canEdit: false },
    { step: "rejected", hasModifyPermission: false, canEdit: false },
    { step: "failed", hasModifyPermission: true, canEdit: false },
    { step: "failed", hasModifyPermission: false, canEdit: false },
  ])(
    "canEdit returns $canEdit in $step with hasModifyPermission $hasModifyPermission",
    async ({ step, hasModifyPermission, canEdit }) => {
      await setHasModifyPermission(hasModifyPermission);

      setStep(step);

      expect(fixture.componentInstance.canEdit()).toBe(canEdit);
    },
  );

  it.each<{ step: CollaborationStep; canEdit: boolean; readonly: boolean }>([
    { step: "connecting", canEdit: false, readonly: true },
    { step: "connected", canEdit: true, readonly: false },
  ])("canEdit $canEdit sets readonly to $readonly on the editor", async ({ step, readonly }) => {
    setStep(step);
    await fixture.whenStable();

    expect(getEditorStub().readonly()).toBe(readonly);
  });

  it.each<{ code: CollaborationCloseCode; key: string }>([
    { code: CollaborationCloseCode.FORBIDDEN, key: "forbidden" },
    { code: CollaborationCloseCode.NOT_FOUND, key: "not_found" },
    { code: CollaborationCloseCode.INVALID_ID, key: "invalid_id" },
  ])("step rejected calls notificationService.error with the rejected.$key title with $code", async ({ code, key }) => {
    fixture.componentInstance.wsDocProvider()!.onConnectionClose(makeCloseEvent(code));
    await fixture.whenStable();

    expect(notificationServiceMock.error).toHaveBeenCalledExactlyOnceWith({
      title: `workflow.detail_story.collaboration.rejected.${key}`,
    });
  });

  it.each<{ step: CollaborationStep; navigateToKanbanCalls: number }>([
    { step: "rejected", navigateToKanbanCalls: 1 },
    { step: "failed", navigateToKanbanCalls: 0 },
  ])(
    "step $step makes $navigateToKanbanCalls calls to storyDetailFacade.navigateToKanban",
    async ({ step, navigateToKanbanCalls }) => {
      setStep(step);
      await fixture.whenStable();

      expect(storyDetailFacadeMock.navigateToKanban).toHaveBeenCalledTimes(navigateToKanbanCalls);
    },
  );

  it("step rejected does not call notificationService.error with closeCode null", async () => {
    const tokenRepositoryService = TestBed.inject(TokenRepositoryService);
    vi.spyOn(tokenRepositoryService, "getAccessToken").mockResolvedValue(null);
    vi.spyOn(tokenRepositoryService, "hasUsableRefresh").mockReturnValue(false);

    server().open();
    await fixture.whenStable();

    expect(notificationServiceMock.error).not.toHaveBeenCalled();
  });

  it.each<{ code: number; reloadProjectCalls: number }>([
    { code: CollaborationCloseCode.MODIFY_PERMISSION_LOST, reloadProjectCalls: 1 },
    { code: CollaborationCloseCode.UNAUTHENTICATED, reloadProjectCalls: 0 },
    { code: ABNORMAL_CLOSURE, reloadProjectCalls: 0 },
  ])(
    "closeCode $code makes $reloadProjectCalls calls to storyDetailFacade.reloadProject",
    async ({ code, reloadProjectCalls }) => {
      fixture.componentInstance.wsDocProvider()!.onConnectionClose(makeCloseEvent(code));
      await fixture.whenStable();

      expect(storyDetailFacadeMock.reloadProject).toHaveBeenCalledTimes(reloadProjectCalls);
    },
  );

  it("closeCode 4490 calls errorHandler.handleError with the error of storyDetailFacade.reloadProject when reloadProject fails", async () => {
    const error = new Error("reload failed");
    storyDetailFacadeMock.reloadProject.mockRejectedValue(error);

    fixture.componentInstance
      .wsDocProvider()!
      .onConnectionClose(makeCloseEvent(CollaborationCloseCode.MODIFY_PERMISSION_LOST));
    await fixture.whenStable();

    expect(errorHandlerMock.handleError).toHaveBeenCalledWith(error);
  });

  it("canEdit false focuses the element with role status when the focus is in the editor", async () => {
    setStep("connected");
    await fixture.whenStable();
    getEditorElement().focus();

    setStep("rejected");
    await fixture.whenStable();

    expect(document.activeElement).toBe(getCollaborationMessage());
  });

  it("canEdit false keeps the focus on the title input when the focus is on the title input", async () => {
    setStep("connected");
    await (await getTitleInput()).focus();

    setStep("rejected");

    expect(await (await getTitleInput()).isFocused()).toBe(true);
  });

  it("canEdit true calls focusEditor on the editor when the focus is on the element with role status", async () => {
    getCollaborationMessage().focus();

    setStep("connected");
    await fixture.whenStable();

    expect(getEditorStub().focusEditor).toHaveBeenCalledOnce();
  });

  it("canEdit true does not call focusEditor on the editor when the focus is on the title input", async () => {
    await (await getTitleInput()).focus();

    setStep("connected");
    await fixture.whenStable();

    expect(getEditorStub().focusEditor).not.toHaveBeenCalled();
  });

  it("storyModel keeps a title that is not saved when the title of story changes", async () => {
    storyDetailFacadeMock.patchSelectedStory.mockReturnValue(new Promise(() => undefined));
    setStep("connected");
    await setTitle("New title");

    story.set({ ...story(), title: "Renamed title" });

    expect(await (await getTitleInput()).getValue()).toBe("New title");
  });

  it("storyModel takes the title of story when the title of story changes with the title of story followed by a space", async () => {
    setStep("connected");
    await setTitle("Title ");

    story.set({ ...story(), title: "Renamed title" });

    expect(await (await getTitleInput()).getValue()).toBe("Renamed title");
  });

  it("storyModel takes the title of story when the ref of story changes with a title that is not saved", async () => {
    storyDetailFacadeMock.patchSelectedStory.mockReturnValue(new Promise(() => undefined));
    setStep("connected");
    await setTitle("New title");

    story.set(makeStoryDetail({ projectId: "project-1", ref: 43, title: "Other title" }));

    expect(await (await getTitleInput()).getValue()).toBe("Other title");
  });

  it("title input does not call patchSelectedStory before TITLE_SAVE_DELAY_MS", async () => {
    vi.useFakeTimers({ toFake: ["setTimeout", "clearTimeout"] });
    setStep("connected");

    await (await getTitleInput()).setValue("New title");
    await vi.advanceTimersByTimeAsync(TITLE_SAVE_DELAY_MS - 1);
    await fixture.whenStable();

    expect(storyDetailFacadeMock.patchSelectedStory).not.toHaveBeenCalled();
  });

  it("ngOnDestroy calls patchSelectedStory with a title typed before TITLE_SAVE_DELAY_MS", async () => {
    vi.useFakeTimers({ toFake: ["setTimeout", "clearTimeout"] });
    setStep("connected");
    await (await getTitleInput()).setValue("New title");

    fixture.destroy();

    expect(storyDetailFacadeMock.patchSelectedStory).toHaveBeenCalledExactlyOnceWith({ title: "New title" });
  });

  it("title input calls patchSelectedStory with the title after TITLE_SAVE_DELAY_MS", async () => {
    vi.useFakeTimers({ toFake: ["setTimeout", "clearTimeout"] });
    setStep("connected");

    await (await getTitleInput()).setValue("New title");
    await vi.advanceTimersByTimeAsync(TITLE_SAVE_DELAY_MS);
    await fixture.whenStable();

    expect(storyDetailFacadeMock.patchSelectedStory).toHaveBeenCalledExactlyOnceWith({ title: "New title" });
  });

  it("saveTitle does not call patchSelectedStory when canEdit is false", async () => {
    await setTitle("New title");

    expect(storyDetailFacadeMock.patchSelectedStory).not.toHaveBeenCalled();
  });

  it("saveTitle calls patchSelectedStory with a title set while canEdit was false when canEdit changes to true", async () => {
    await setTitle("New title");

    setStep("connected");
    await fixture.whenStable();

    expect(storyDetailFacadeMock.patchSelectedStory).toHaveBeenCalledExactlyOnceWith({ title: "New title" });
  });

  it("saveTitle does not call patchSelectedStory with an empty title", async () => {
    setStep("connected");

    await setTitle("");

    expect(storyDetailFacadeMock.patchSelectedStory).not.toHaveBeenCalled();
  });

  it("title input renders the name_required error when it is blurred with an empty title", async () => {
    setStep("connected");
    const titleInput = await getTitleInput();

    await titleInput.setValue("");
    await titleInput.blur();

    expect(await (await loader.getHarness(MatFormFieldHarness)).getTextErrors()).toEqual([
      translation("workflow.create_story.name_required"),
    ]);
  });

  it.each([{ title: "Title " }, { title: " " }])(
    'saveTitle does not call patchSelectedStory with the title "$title"',
    async ({ title }) => {
      setStep("connected");

      await setTitle(title);

      expect(storyDetailFacadeMock.patchSelectedStory).not.toHaveBeenCalled();
    },
  );

  it("saveTitle calls patchSelectedStory with the title without the whitespace around it", async () => {
    setStep("connected");

    await setTitle(" New title ");

    expect(storyDetailFacadeMock.patchSelectedStory).toHaveBeenCalledExactlyOnceWith({ title: "New title" });
  });

  it("saveTitle does not call patchSelectedStory with the title of story", async () => {
    setStep("connected");

    await fixture.componentInstance.saveTitle();

    expect(storyDetailFacadeMock.patchSelectedStory).not.toHaveBeenCalled();
  });

  it("saveTitle calls patchSelectedStory once when isSaving is true", async () => {
    storyDetailFacadeMock.patchSelectedStory.mockReturnValue(new Promise(() => undefined));
    setStep("connected");
    await setTitle("New title");

    await fixture.componentInstance.saveTitle();

    expect(storyDetailFacadeMock.patchSelectedStory).toHaveBeenCalledOnce();
  });

  it("saveTitle calls patchSelectedStory with a title set while isSaving is true", async () => {
    const patch = Promise.withResolvers<StoryDetail>();
    storyDetailFacadeMock.patchSelectedStory.mockReturnValueOnce(patch.promise);
    setStep("connected");
    await setTitle("New title");

    await setTitle("Newer title");
    patch.resolve(story());
    await fixture.whenStable();

    expect(storyDetailFacadeMock.patchSelectedStory).toHaveBeenNthCalledWith(1, { title: "New title" });
    expect(storyDetailFacadeMock.patchSelectedStory).toHaveBeenNthCalledWith(2, { title: "Newer title" });
  });

  it("saveTitle sets isSaving to false when patchSelectedStory fails", async () => {
    storyDetailFacadeMock.patchSelectedStory.mockRejectedValue(new Error("patch failed"));
    setStep("connected");
    fixture.componentInstance.storyModel.set({ title: "New title" });

    await fixture.componentInstance.saveTitle();

    expect(fixture.componentInstance.isSaving()).toBe(false);
  });

  it("saveTitle calls errorHandler.handleError with the error of patchSelectedStory when patchSelectedStory fails", async () => {
    const error = new Error("patch failed");
    storyDetailFacadeMock.patchSelectedStory.mockRejectedValue(error);
    setStep("connected");
    fixture.componentInstance.storyModel.set({ title: "New title" });

    await fixture.componentInstance.saveTitle();

    expect(errorHandlerMock.handleError).toHaveBeenCalledWith(error);
  });

  it("title input makes a second call to patchSelectedStory when it is blurred after patchSelectedStory failed", async () => {
    storyDetailFacadeMock.patchSelectedStory.mockRejectedValueOnce(new Error("patch failed"));
    setStep("connected");
    await setTitle("New title");

    await (await getTitleInput()).blur();

    expect(storyDetailFacadeMock.patchSelectedStory).toHaveBeenCalledTimes(2);
  });

  it("isSaving true renders a progress spinner with the loading aria-label", async () => {
    fixture.componentInstance.isSaving.set(true);

    const progressSpinner = await loader.getHarness(MatProgressSpinnerHarness);

    expect(await (await progressSpinner.host()).getAttribute("aria-label")).toBe(translation("commons.loading"));
  });

  it("isSaving false renders no progress spinner", async () => {
    expect(await loader.getHarnessOrNull(MatProgressSpinnerHarness)).toBeNull();
  });

  it("onlineMembers returns the user of the project membership when an online user has its id", () => {
    const user = makeUserNested({ id: "user-2", fullName: "Second User" });
    TestBed.inject(ProjectMembershipRepositoryService).upsertMultipleEntitiesSummary([makeProjectMembership({ user })]);

    fixture.componentInstance.wsDocProvider()!.onlineUsers.set([makeOnlineUser({ id: "user-2" })]);

    expect(fixture.componentInstance.onlineMembers()).toEqual([user]);
  });

  it("onlineMembers returns [] when no project membership has the id of the online user", () => {
    TestBed.inject(ProjectMembershipRepositoryService).upsertMultipleEntitiesSummary([
      makeProjectMembership({ user: makeUserNested({ id: "user-2" }) }),
    ]);

    fixture.componentInstance.wsDocProvider()!.onlineUsers.set([makeOnlineUser({ id: "user-3" })]);

    expect(fixture.componentInstance.onlineMembers()).toEqual([]);
  });
});
