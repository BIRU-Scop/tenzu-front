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

import { Component, inject, input, inputBinding, output, outputBinding } from "@angular/core";
import { TranslocoDirective } from "@jsverse/transloco";
import { MatIcon } from "@angular/material/icon";
import { MatIconAnchor, MatIconButton } from "@angular/material/button";
import { MatTooltip } from "@angular/material/tooltip";
import { StoryDetail } from "@tenzu/repository/story/story.model";
import { Router, RouterLink } from "@angular/router";
import { ChooseWorkflowDialogComponent } from "./choose-workflow-dialog/choose-workflow-dialog.component";
import { matDialogConfig } from "@tenzu/utils/mat-config";
import { StoryDetailFacade } from "../story-detail.facade";
import { RelativeDialogService } from "@tenzu/utils/services/relative-dialog/relative-dialog.service";
import { NotificationService } from "@tenzu/utils/services/notification";
import { WorkspaceRepositoryService } from "@tenzu/repository/workspace/workspace-repository.service";
import { StoryDisplayMode } from "../../kanban-wrapper.store";
import { KanbanWrapperService } from "../../kanban-wrapper.service";
import { MatMenu, MatMenuItem, MatMenuTrigger } from "@angular/material/menu";
import { ButtonDeleteComponent } from "@tenzu/shared/components/ui/button/button-delete.component";
import { ConfirmDirective } from "@tenzu/directives/confirm";
import { HasPermissionDirective } from "@tenzu/directives/permission.directive";
import { ProjectPermissions } from "@tenzu/repository/permission/permission.model";
import { ProjectDetail } from "@tenzu/repository/project/project.model";
import { ButtonCloseComponent } from "@tenzu/shared/components/ui/button/button-close.component";
import { ButtonComponent } from "@tenzu/shared/components/ui/button/button.component";
import { IconName } from "@tenzu/shared/components/ui/ui.types";
import { BlockStoryDialogComponent, BlockStoryPayload } from "./block-story-dialog/block-story-dialog.component";

@Component({
  selector: "app-story-detail-menu",
  standalone: true,
  imports: [
    TranslocoDirective,
    MatIcon,
    MatIconAnchor,
    MatIconButton,
    MatTooltip,
    RouterLink,
    MatMenuTrigger,
    MatMenu,
    MatMenuItem,
    ButtonDeleteComponent,
    ConfirmDirective,
    HasPermissionDirective,
    ButtonCloseComponent,
    ButtonComponent,
  ],
  template: `
    @let _story = story();
    @let _project = project();
    <div class="flex flex-row p-4 justify-between" *transloco="let t">
      <div class="flex flex-row gap-1 place-items-center">
        <span class="text-on-surface-variant mat-title-small">{{ t("workflow.detail_story.workflow") }}</span>
        <span class="text-on-surface mat-title-medium">{{ _story.workflow.name }}</span>
        @if (hasModifyPermission()) {
          <button
            mat-icon-button
            class="icon-sm"
            type="button"
            [attr.aria-label]="t('workflow.detail_story.change_workflow')"
            (click)="openChooseWorkflowDialog($event)"
            [matTooltip]="t('workflow.detail_story.change_workflow')"
          >
            <mat-icon>edit</mat-icon>
          </button>
        }
        <span class="text-on-surface-variant mat-title-small">/</span>
        <span class="text-on-surface-variant mat-title-small">{{ t("workflow.detail_story.story") }}</span>
        <span class="text-on-surface mat-title-medium">#{{ _story.ref }}</span>
      </div>

      <div class="flex-grow"></div>

      <div class="flex flex-row gap-4 place-items-center">
        <div class="flex flex-row gap-2 place-items-center">
          <a
            mat-icon-button
            class="tertiary-button"
            type="button"
            [attr.aria-label]="t('workflow.detail_story.story_previous')"
            [matTooltip]="t('workflow.detail_story.story_previous')"
            [disabled]="!_story.prev"
            [routerLink]="[
              '/workspace',
              workspaceService.entityDetail()?.id,
              'project',
              _story.projectId,
              'story',
              _story.prev?.ref,
            ]"
          >
            <mat-icon>arrow_back</mat-icon>
          </a>
          <a
            mat-icon-button
            class="tertiary-button"
            type="button"
            [attr.aria-label]="t('workflow.detail_story.story_next')"
            [matTooltip]="t('workflow.detail_story.story_next')"
            [disabled]="!_story.next"
            [routerLink]="[
              '/workspace',
              workspaceService.entityDetail()?.id,
              'project',
              _story.projectId,
              'story',
              _story.next?.ref,
            ]"
          >
            <mat-icon>arrow_forward</mat-icon>
          </a>
          @if (hasModifyPermission()) {
            @if (_story.blocked) {
              <app-button
                level="error"
                iconName="lock"
                [iconOnly]="true"
                translocoKey="workflow.detail_story.block.reverse_action"
                appConfirm
                [data]="{
                  deleteAction: false,
                  title: t('workflow.detail_story.block.reverse_action'),
                }"
                (popupConfirm)="unblockStory.emit()"
              />
            } @else {
              <app-button
                level="tertiary"
                iconName="lock_open_right"
                [iconOnly]="true"
                translocoKey="workflow.detail_story.block.action"
                (click)="openBlockStoryDialog($event)"
              />
            }
          }
          <app-button
            level="tertiary"
            [matMenuTriggerFor]="storyViewMenu"
            [iconName]="storyViewIconMap[kanbanWrapperService.storyDisplayMode()]"
            [iconOnly]="true"
            translocoKey="workflow.change_mode_view.aria_label"
          />

          <mat-menu #storyViewMenu="matMenu">
            <button mat-menu-item type="button" (click)="setStoryView('modalView')">
              <mat-icon>capture</mat-icon>
              <span>{{ t("workflow.change_mode_view.modal_view") }}</span>
            </button>

            <button mat-menu-item type="button" (click)="setStoryView('fullView')">
              <mat-icon>fullscreen</mat-icon>
              <span>{{ t("workflow.change_mode_view.full_view") }}</span>
            </button>

            <button mat-menu-item type="button" (click)="setStoryView('sideView')">
              <mat-icon>view_sidebar</mat-icon>
              <span>{{ t("workflow.change_mode_view.side_view") }}</span>
            </button>
          </mat-menu>
          <ng-container
            *appHasPermission="{
              actualEntity: _project,
              requiredPermission: ProjectPermissions.DELETE_STORY,
            }"
          >
            <app-button-delete
              [translocoKey]="'workflow.detail_story.delete_story'"
              [iconOnly]="true"
              appConfirm
              [data]="{
                deleteAction: true,
                title: t('workflow.detail_story.confirm_delete_story'),
                message: t('workflow.detail_story.confirm_delete_story_message'),
              }"
              (popupConfirm)="deleteStory.emit()"
            />
          </ng-container>
        </div>
        @if (canBeClosed()) {
          <app-button-close [iconOnly]="true" (click)="closed.emit()" />
        }
      </div>
    </div>
  `,
  styles: ``,
})
export class StoryDetailMenuComponent {
  storyViewIconMap: Record<StoryDisplayMode, IconName> = {
    modalView: "capture",
    fullView: "fullscreen",
    sideView: "view_sidebar",
  };

  relativeDialog = inject(RelativeDialogService);
  notificationService = inject(NotificationService);
  storyDetailFacade = inject(StoryDetailFacade);
  workspaceService = inject(WorkspaceRepositoryService);
  router = inject(Router);
  kanbanWrapperService = inject(KanbanWrapperService);

  canBeClosed = input(false);
  hasModifyPermission = input(false);
  story = input.required<StoryDetail>();
  project = input.required<ProjectDetail>();

  deleteStory = output<void>();
  unblockStory = output<void>();
  closed = output<void>();

  protected setStoryView(storyView: StoryDisplayMode) {
    this.kanbanWrapperService.setStoryDisplayMode(storyView);
  }
  openChooseWorkflowDialog(event: MouseEvent): void {
    const story = this.story();
    const dialogRef = this.relativeDialog.open(ChooseWorkflowDialogComponent, event?.target, {
      ...matDialogConfig,
      relativeXPosition: "right",
      data: {
        currentWorkflowId: story?.workflow.id,
      },
    });
    dialogRef.afterClosed().subscribe(async (newWorkflowId: string) => {
      if (newWorkflowId && newWorkflowId !== story?.workflow.id) {
        const patchedStory = await this.storyDetailFacade.changeWorkflowSelectedStory({
          workflowId: newWorkflowId,
        });
        this.storyDetailFacade.storyRepositoryService.deleteEntitySummary(story.ref);
        if (patchedStory) {
          this.notificationService.success({ title: "notification.action.changes_saved" });
        }
      }
    });
  }
  openBlockStoryDialog(event: MouseEvent): void {
    this.relativeDialog.open(BlockStoryDialogComponent, event?.target, {
      ...matDialogConfig,
      relativeXPosition: "auto",
      minWidth: "min(560px, 90vw)",
      bindings: [
        inputBinding("story", this.story),
        outputBinding<BlockStoryPayload>("saved", (payload) => {
          void this.storyDetailFacade.patchSelectedStory({ ...payload, blocked: true });
        }),
      ],
    });
  }

  protected readonly ProjectPermissions = ProjectPermissions;
}
