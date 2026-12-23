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

import { Component, input } from "@angular/core";
import { HttpTestingController, TestRequest } from "@angular/common/http/testing";
import { ComponentFixture, TestBed } from "@angular/core/testing";
import { HarnessLoader } from "@angular/cdk/testing";
import { TestbedHarnessEnvironment } from "@angular/cdk/testing/testbed";
import { MatDialogHarness } from "@angular/material/dialog/testing";
import { MatInputHarness } from "@angular/material/input/testing";
import { beforeEach, describe, expect, it } from "vitest";

import StoryDetailComponent from "../../workspace/project-detail/kanban-wrapper/story-detail/story-detail.component";
import { StoryDetailPanelLeftComponent } from "../../workspace/project-detail/kanban-wrapper/story-detail/story-detail-panel-left/story-detail-panel-left.component";
import { StoryDetailPanelRightComponent } from "../../workspace/project-detail/kanban-wrapper/story-detail/story-detail-panel-right/story-detail-panel-right.component";
import { ConfigAppService } from "@tenzu/repository/config-app/config-app.service";
import { makeRole } from "@tenzu/repository/membership/membership.factories";
import { ProjectPermissions } from "@tenzu/repository/permission/permission.model";
import { ProjectDetail } from "@tenzu/repository/project/project.model";
import { makeProjectDetail } from "@tenzu/repository/project/project.factories";
import { ProjectRepositoryService } from "@tenzu/repository/project/project-repository.service";
import { StoryDetail } from "@tenzu/repository/story/story.model";
import { makeStoryDetail } from "@tenzu/repository/story/story.factories";
import { StoryRepositoryService } from "@tenzu/repository/story/story-repository.service";
import { buttonFilterByAriaLabel, buttonFilterByText } from "@tenzu/utils/testing/button-harness";
import { testingProviders } from "@tenzu/utils/testing/testings-providers";
import { translation } from "@tenzu/utils/testing/translation";

@Component({ selector: "app-story-detail-panel-left", template: "" })
class StoryDetailPanelLeftStubComponent {
  story = input<StoryDetail>();
  project = input<ProjectDetail>();
}

@Component({ selector: "app-story-detail-panel-right", template: "" })
class StoryDetailPanelRightStubComponent {
  story = input<StoryDetail>();
  project = input<ProjectDetail>();
  hasModifyPermission = input<boolean>();
}

describe("block story", () => {
  let fixture: ComponentFixture<StoryDetailComponent>;
  let loader: HarnessLoader;
  let documentRootLoader: HarnessLoader;
  let httpMock: HttpTestingController;
  let apiUrl: string;

  beforeEach(() => {
    TestBed.configureTestingModule({ providers: [testingProviders] });

    TestBed.overrideComponent(StoryDetailComponent, {
      remove: { imports: [StoryDetailPanelLeftComponent, StoryDetailPanelRightComponent] },
      add: { imports: [StoryDetailPanelLeftStubComponent, StoryDetailPanelRightStubComponent] },
    });
    TestBed.inject(ProjectRepositoryService).setEntityDetail(
      makeProjectDetail({
        id: "project-1",
        userRole: makeRole({ permissions: [ProjectPermissions.VIEW_STORY, ProjectPermissions.MODIFY_STORY] }),
      }),
    );
    TestBed.inject(StoryRepositoryService).setEntityDetail(makeStoryDetail({ projectId: "project-1", ref: 42 }));
    fixture = TestBed.createComponent(StoryDetailComponent);
    loader = TestbedHarnessEnvironment.loader(fixture);
    documentRootLoader = TestbedHarnessEnvironment.documentRootLoader(fixture);
    httpMock = TestBed.inject(HttpTestingController);
    apiUrl = TestBed.inject(ConfigAppService).apiUrl();
  });

  const openBlockStoryDialog = async (): Promise<MatDialogHarness> => {
    const blockButton = await loader.getHarness(
      buttonFilterByAriaLabel(translation("workflow.detail_story.block.action")),
    );
    await blockButton.click();
    return documentRootLoader.getHarness(MatDialogHarness);
  };

  const saveBlockStoryDialog = async (blockedReason: string): Promise<TestRequest> => {
    const dialog = await openBlockStoryDialog();
    await (await dialog.getHarness(MatInputHarness)).setValue(blockedReason);
    await (await dialog.getHarness(buttonFilterByText(translation("commons.save")))).click();
    return httpMock.expectOne({ url: `${apiUrl}/projects/project-1/stories/42`, method: "PATCH" });
  };

  it("clicking the block button opens the block story dialog", async () => {
    const dialog = await openBlockStoryDialog();

    expect(await dialog.getTitleText()).toBe(translation("workflow.detail_story.block.action"));
  });

  it("saving the block story dialog sends one PATCH of the story with blocked true and the blockedReason", async () => {
    const patch = await saveBlockStoryDialog("Waiting for the design");

    expect(patch.request.body).toEqual({ blocked: true, blockedReason: "Waiting for the design", version: 1 });
  });

  it("renders the unblock button after the PATCH of the story is answered with blocked true", async () => {
    const patch = await saveBlockStoryDialog("Waiting for the design");

    patch.flush({
      data: makeStoryDetail({
        projectId: "project-1",
        ref: 42,
        blocked: true,
        blockedReason: "Waiting for the design",
      }),
    });
    await fixture.whenStable();

    expect(
      await loader.hasHarness(buttonFilterByAriaLabel(translation("workflow.detail_story.block.reverse_action"))),
    ).toBe(true);
  });

  it("confirming the unblock button sends one PATCH of the story with blocked false", async () => {
    TestBed.inject(StoryRepositoryService).setEntityDetail(
      makeStoryDetail({ projectId: "project-1", ref: 42, blocked: true, blockedReason: "Waiting for the design" }),
    );
    const unblockButton = await loader.getHarness(
      buttonFilterByAriaLabel(translation("workflow.detail_story.block.reverse_action")),
    );
    await unblockButton.click();
    const dialog = await documentRootLoader.getHarness(MatDialogHarness);

    await (
      await dialog.getHarness(buttonFilterByText(translation("directives.confirm_popup_component.confirmAction")))
    ).click();

    const patch = httpMock.expectOne({ url: `${apiUrl}/projects/project-1/stories/42`, method: "PATCH" });
    expect(patch.request.body).toEqual({ blocked: false, version: 1 });
  });
});
