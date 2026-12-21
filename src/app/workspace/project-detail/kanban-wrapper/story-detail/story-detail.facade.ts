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

import { inject, Service } from "@angular/core";
import { ProjectRepositoryService } from "@tenzu/repository/project/project-repository.service";
import { Router } from "@angular/router";
import { WorkflowRepositoryService } from "@tenzu/repository/workflow/workflow-repository.service";
import { StoryRepositoryService } from "@tenzu/repository/story/story-repository.service";
import { StoryDetail } from "@tenzu/repository/story/story.model";

@Service()
export class StoryDetailFacade {
  projectRepositoryService = inject(ProjectRepositoryService);
  workflowRepositoryService = inject(WorkflowRepositoryService);
  storyRepositoryService = inject(StoryRepositoryService);
  router = inject(Router);

  async patchSelectedStory(data: Partial<StoryDetail>) {
    const project = this.projectRepositoryService.entityDetail();
    const story = this.storyRepositoryService.entityDetail();
    if (project && story) {
      return this.storyRepositoryService.patchRequest(
        story.ref,
        {
          ...data,
          version: story.version,
        },
        { projectId: project.id, ref: story.ref },
      );
    }
    throw new Error("No story to update");
  }

  async changeWorkflowSelectedStory(data: Partial<StoryDetail>) {
    const project = this.projectRepositoryService.entityDetail();
    const story = this.storyRepositoryService.entityDetail();
    if (project && story) {
      const payload = {
        ...data,
        version: story.version,
      };
      delete payload.statusId;
      return this.storyRepositoryService.patchRequest(
        story.ref,
        { ...payload },
        { projectId: project.id, ref: story.ref },
      );
    }
    return undefined;
  }

  async deleteSelectedStory() {
    const project = this.projectRepositoryService.entityDetail();
    const story = this.storyRepositoryService.entityDetail();
    const workflow = this.workflowRepositoryService.entityDetail();
    if (project && story && workflow) {
      await this.storyRepositoryService.deleteRequest(story, { projectId: project.id, ref: story.ref });
      await this.navigateToKanban();
    }
  }

  async navigateToKanban(): Promise<void> {
    const project = this.projectRepositoryService.entityDetail();
    // the workflow detail is loaded after the story detail
    const workflow =
      this.workflowRepositoryService.entityDetail() ?? this.storyRepositoryService.entityDetail()?.workflow;
    if (project && workflow) {
      await this.router.navigateByUrl(
        `/workspace/${project.workspaceId}/project/${project.id}/kanban/${workflow.slug}`,
      );
    }
  }

  async reloadProject(): Promise<void> {
    const projectDetail = this.projectRepositoryService.entityDetail();
    if (projectDetail) {
      await this.projectRepositoryService.getRequest({ projectId: projectDetail.id });
    }
  }
}
