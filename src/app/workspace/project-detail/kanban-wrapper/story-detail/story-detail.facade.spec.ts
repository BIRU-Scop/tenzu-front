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

import { TestBed } from "@angular/core/testing";
import { Router } from "@angular/router";
import { beforeEach, describe, expect, it, Mock, vi } from "vitest";

import { StoryDetailFacade } from "./story-detail.facade";
import { makeProjectDetail } from "@tenzu/repository/project/project.factories";
import { ProjectRepositoryService } from "@tenzu/repository/project/project-repository.service";
import { makeStoryDetail } from "@tenzu/repository/story/story.factories";
import { StoryRepositoryService } from "@tenzu/repository/story/story-repository.service";
import { makeWorkflow } from "@tenzu/repository/workflow/workflow.factories";
import { WorkflowRepositoryService } from "@tenzu/repository/workflow/workflow-repository.service";
import { testingProviders } from "@tenzu/utils/testing/testings-providers";

describe(StoryDetailFacade.name, () => {
  let storyDetailFacade: StoryDetailFacade;
  let navigateByUrl: Mock<Router["navigateByUrl"]>;

  beforeEach(() => {
    TestBed.configureTestingModule({ providers: [testingProviders] });
    storyDetailFacade = TestBed.inject(StoryDetailFacade);
    navigateByUrl = vi.spyOn(TestBed.inject(Router), "navigateByUrl").mockResolvedValue(true);
  });

  it("navigateToKanban calls router.navigateByUrl with /workspace/workspace-1/project/project-1/kanban/main", async () => {
    TestBed.inject(ProjectRepositoryService).setEntityDetail(
      makeProjectDetail({ id: "project-1", workspaceId: "workspace-1" }),
    );
    TestBed.inject(WorkflowRepositoryService).setEntityDetail(makeWorkflow({ slug: "main" }));

    await storyDetailFacade.navigateToKanban();

    expect(navigateByUrl).toHaveBeenCalledExactlyOnceWith("/workspace/workspace-1/project/project-1/kanban/main");
  });

  it("navigateToKanban calls router.navigateByUrl with the slug of the workflow of the story detail without a workflow detail", async () => {
    TestBed.inject(ProjectRepositoryService).setEntityDetail(
      makeProjectDetail({ id: "project-1", workspaceId: "workspace-1" }),
    );
    TestBed.inject(StoryRepositoryService).setEntityDetail(makeStoryDetail());

    await storyDetailFacade.navigateToKanban();

    expect(navigateByUrl).toHaveBeenCalledExactlyOnceWith(
      "/workspace/workspace-1/project/project-1/kanban/my-workflow",
    );
  });

  it("navigateToKanban does not call router.navigateByUrl without a workflow detail and a story detail", async () => {
    TestBed.inject(ProjectRepositoryService).setEntityDetail(makeProjectDetail());

    await storyDetailFacade.navigateToKanban();

    expect(navigateByUrl).not.toHaveBeenCalled();
  });

  it("navigateToKanban does not call router.navigateByUrl without a project detail", async () => {
    TestBed.inject(WorkflowRepositoryService).setEntityDetail(makeWorkflow());

    await storyDetailFacade.navigateToKanban();

    expect(navigateByUrl).not.toHaveBeenCalled();
  });

  it("reloadProject calls projectRepositoryService.getRequest with the id of the project detail", async () => {
    const projectRepositoryService = TestBed.inject(ProjectRepositoryService);
    const projectDetail = makeProjectDetail({ id: "project-1" });
    projectRepositoryService.setEntityDetail(projectDetail);
    const getRequest = vi.spyOn(projectRepositoryService, "getRequest").mockResolvedValue(projectDetail);

    await storyDetailFacade.reloadProject();

    expect(getRequest).toHaveBeenCalledExactlyOnceWith({ projectId: "project-1" });
  });

  it("reloadProject does not call projectRepositoryService.getRequest without a project detail", async () => {
    const getRequest = vi.spyOn(TestBed.inject(ProjectRepositoryService), "getRequest");

    await storyDetailFacade.reloadProject();

    expect(getRequest).not.toHaveBeenCalled();
  });
});
