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

import {
  Component,
  computed,
  effect,
  ElementRef,
  ErrorHandler,
  inject,
  input,
  linkedSignal,
  OnDestroy,
  Signal,
  signal,
  untracked,
  viewChild,
} from "@angular/core";
import { EditorCollaborationComponent } from "@tenzu/shared/components/editor";
import { MatError, MatFormField, MatInput } from "@angular/material/input";
import { TranslocoDirective, TranslocoService } from "@jsverse/transloco";
import { ProjectDetail } from "@tenzu/repository/project/project.model";
import { StoryDetail } from "@tenzu/repository/story/story.model";
import { debounce, form, FormField, readonly, required } from "@angular/forms/signals";
import { ConfigAppService } from "@tenzu/repository/config-app/config-app.service";
import { TokenRepositoryService } from "@tenzu/repository/auth/token/token-repository.service";
import { StoryDetailFacade } from "../../story-detail.facade";
import { StoryAttachmentRepositoryService } from "@tenzu/repository/story-attachment/story-attachment-repository.service";
import { hasEntityRequiredPermission } from "@tenzu/repository/permission/permission.service";
import { ProjectPermissions } from "@tenzu/repository/permission/permission.model";
import { NotificationService } from "@tenzu/utils/services/notification";
import { User, UserNested } from "@tenzu/repository/user/user.model";
import { ProjectMembershipRepositoryService } from "@tenzu/repository/project-membership/project-membership-repository.service";
import { AvatarComponent } from "@tenzu/shared/components/avatar";
import { WsDocProvider } from "@tenzu/utils/doc-provider";
import { CollaborationCloseCode } from "@tenzu/utils/doc-provider/doc-provider.model";
import { CollaborationMessageComponent } from "./collaboration-message.component";
import { ConfirmPopupComponent, ConfirmPopupData } from "@tenzu/directives/confirm";
import { MatDialog } from "@angular/material/dialog";
import { AsyncPipe } from "@angular/common";
import { GetBase64FromImageUrlPipe } from "@tenzu/pipes/get-base64-from-image-url.pipe";
import { AutoSaveMessageComponent } from "./auto-save-message/auto-save-message.component";
import { MatIcon } from "@angular/material/icon";

// the title is saved once the typing has stopped for this long
export const TITLE_SAVE_DELAY_MS = 1000;

const REJECTED_MESSAGE_KEYS = new Map<number | null, string>([
  [CollaborationCloseCode.FORBIDDEN, "workflow.detail_story.collaboration.rejected.forbidden"],
  [CollaborationCloseCode.NOT_FOUND, "workflow.detail_story.collaboration.rejected.not_found"],
  [CollaborationCloseCode.INVALID_ID, "workflow.detail_story.collaboration.rejected.invalid_id"],
]);

@Component({
  selector: "app-story-edition",
  imports: [
    CollaborationMessageComponent,
    EditorCollaborationComponent,
    MatError,
    MatFormField,
    MatInput,
    TranslocoDirective,
    FormField,
    AvatarComponent,
    AsyncPipe,
    GetBase64FromImageUrlPipe,
    AutoSaveMessageComponent,
    MatIcon,
  ],
  template: `
    @let _user = user();
    @let _story = story();

    <ng-container *transloco="let t">
      @if (_story.blocked) {
        <div class="rounded mat-bg-error p-1 mat-text-on-error flex items-center gap-2 mb-1">
          <mat-icon class="shrink-0">lock</mat-icon>
          <p class="min-w-0 break-words">
            {{ t("workflow.detail_story.block.reason", { reason: _story.blockedReason }) }}
          </p>
        </div>
      }
      <app-auto-save-message />
      <div class="flex flex-row gap-2 mb-2 mt-1 min-h-8 justify-end">
        @if (onlineMembers().length > 1) {
          @for (member of onlineMembers(); track member.id) {
            <app-avatar
              [name]="member.fullName"
              [color]="member.color"
              [imageData]="member.avatar | getBase64FromImageUrl: 'small' | async"
              mode="filled-circle"
            />
          }
        }
      </div>

      <div class="flex flex-col h-full gap-4">
        <mat-form-field class="title-field">
          <input
            [attr.aria-label]="t('workflow.detail_story.title')"
            matInput
            [formField]="storyForm.title"
            (blur)="saveTitle()"
          />
          @for (error of storyForm.title().errors(); track error.kind) {
            <mat-error>{{ t(error.message || "") }}</mat-error>
          }
        </mat-form-field>
        <app-collaboration-message
          [step]="step()"
          [isOnline]="isOnline()"
          [hasClosedOnce]="hasClosedOnce()"
          [hasModifyPermission]="hasModifyPermission()"
          (reconnect)="wsDocProvider()?.connect()"
        />
        @if (wsDocProvider(); as wsDocProvider) {
          <app-editor-collaboration-block
            class="overflow-auto"
            [wsDocProvider]="wsDocProvider"
            [uploadFile]="uploadFile()"
            [user]="_user"
            [readonly]="!canEdit()"
            [ariaLabel]="t('workflow.detail_story.description')"
            (fileDeleted)="deleteStoryAttachment($event)"
            #editorContainer
          />
        }
      </div>
    </ng-container>
  `,
  styles: ``,
})
export class StoryEditionComponent implements OnDestroy {
  editor = viewChild<EditorCollaborationComponent>("editorContainer");
  editorElement = viewChild<unknown, ElementRef<HTMLElement>>("editorContainer", { read: ElementRef });
  collaborationMessage = viewChild.required(CollaborationMessageComponent);
  project = input.required<ProjectDetail>();
  story = input.required<StoryDetail>();
  isSaving = signal(false);
  user = input.required<User>();
  title = computed(() => this.story().title);
  storyModel = linkedSignal<{ projectId: string; ref: number; title: string }, { title: string }>({
    source: () => ({ projectId: this.projectId(), ref: this.storyRef(), title: this.title() }),
    // a typed title that is not saved yet outlives a change of its story, never a change to another story
    computation: (source, previous) => {
      const isSameStory = previous?.source.projectId === source.projectId && previous.source.ref === source.ref;
      const hasUnsavedTitle = previous?.value.title.trim() !== previous?.source.title;
      return previous !== undefined && isSameStory && hasUnsavedTitle ? previous.value : { title: source.title };
    },
  });

  notificationService = inject(NotificationService);
  errorHandler = inject(ErrorHandler);
  configAppService = inject(ConfigAppService);
  tokenRepositoryService = inject(TokenRepositoryService);
  storyDetailFacade = inject(StoryDetailFacade);
  storyAttachmentRepositoryService = inject(StoryAttachmentRepositoryService);
  projectMembershipRepositoryService = inject(ProjectMembershipRepositoryService);
  dialog = inject(MatDialog);
  translocoService = inject(TranslocoService);

  hasModifyPermission = computed(() =>
    hasEntityRequiredPermission({
      requiredPermission: ProjectPermissions.MODIFY_STORY,
      actualEntity: this.project(),
    }),
  );
  wsDocProvider = signal<WsDocProvider | undefined>(undefined);
  step = computed(() => this.wsDocProvider()?.step() ?? "connecting");
  isOnline = computed(() => this.wsDocProvider()?.isOnline() ?? true);
  hasClosedOnce = computed(() => this.wsDocProvider()?.hasClosedOnce() ?? false);
  canEdit = computed(() => this.hasModifyPermission() && this.step() === "connected");
  storyForm = form(this.storyModel, (schemaPath) => {
    readonly(schemaPath.title, () => !this.canEdit());
    required(schemaPath.title, { message: "workflow.create_story.name_required" });
    debounce(schemaPath.title, TITLE_SAVE_DELAY_MS);
  });
  // a change of story that keeps its projectId and ref keeps the WsDocProvider
  projectId = computed(() => this.story().projectId);
  storyRef = computed(() => this.story().ref);
  onlineUsers = computed(() => this.wsDocProvider()?.onlineUsers() ?? []);
  onlineMembers = computed<UserNested[]>(() => {
    const memberMap = this.projectMembershipRepositoryService.memberMap();
    return this.onlineUsers().flatMap((onlineUser) => {
      const member: UserNested | undefined = memberMap[onlineUser.id];
      return member ? [member] : [];
    });
  });
  uploadFile = computed(() => {
    const storyAttachmentRepositoryService = this.storyAttachmentRepositoryService;
    const baseUrl = this.configAppService.apiUrl();
    return async (file: File) => {
      const attachment = await storyAttachmentRepositoryService.createAttachment(file, {
        ref: this.storyRef(),
        projectId: this.projectId(),
      });
      return `${baseUrl}/stories/attachments/${attachment.id}`;
    };
  });
  constructor() {
    effect((onCleanup) => {
      const serverUrl = `${this.configAppService.wsUrl()}/collaboration`;
      const roomName = `${this.projectId()}/${this.storyRef()}`;
      const wsDocProvider = untracked(() => {
        const wsDocProvider = new WsDocProvider({
          serverUrl,
          roomName,
          tokenRepositoryService: this.tokenRepositoryService,
        });
        wsDocProvider.connect();
        return wsDocProvider;
      });
      this.wsDocProvider.set(wsDocProvider);
      onCleanup(() => {
        wsDocProvider.cleanUp();
      });
    });
    effect(() => {
      const rejectedMessageKey =
        this.step() === "rejected" ? REJECTED_MESSAGE_KEYS.get(this.wsDocProvider()?.closeCode() ?? null) : undefined;
      if (rejectedMessageKey === undefined) {
        return;
      }
      untracked(() => {
        this.notificationService.error({ title: rejectedMessageKey });
        void this.storyDetailFacade.navigateToKanban();
      });
    });
    effect(() => {
      if (this.wsDocProvider()?.closeCode() !== CollaborationCloseCode.MODIFY_PERMISSION_LOST) {
        return;
      }
      untracked(() => void this.onModifyPermissionLost());
    });
    effect(() => {
      this.storyModel();
      // a title typed while canEdit was false is saved when canEdit changes to true
      this.canEdit();
      untracked(() => void this.saveTitle());
    });
    effect(() => {
      const canEdit = this.canEdit();
      untracked(() => {
        if (!canEdit && this.editorElement()?.nativeElement.contains(document.activeElement)) {
          this.collaborationMessage().focus();
        }
        if (canEdit && this.collaborationMessage().isFocused()) {
          this.editor()?.focusEditor();
        }
      });
    });
  }
  ngOnDestroy(): void {
    // debounce holds a typed title out of storyModel, and a destroyed input has no blur
    this.storyModel.set({ title: this.storyForm.title().controlValue() });
    void this.saveTitle();
  }

  // userRole does not wait for the role event
  private async onModifyPermissionLost(): Promise<void> {
    try {
      await this.storyDetailFacade.reloadProject();
    } catch (error) {
      this.errorHandler.handleError(error);
    }
  }

  async saveTitle(): Promise<void> {
    // the backend strips the whitespace around a title
    const title = this.storyModel().title.trim();
    if (
      this.isSaving() ||
      !this.canEdit() ||
      this.storyForm.title().invalid() ||
      title === "" ||
      title === this.title()
    ) {
      return;
    }
    this.isSaving.set(true);
    try {
      await this.storyDetailFacade.patchSelectedStory({ title });
    } catch (error) {
      // its callers, an effect and a blur, do not await it
      this.errorHandler.handleError(error);
      return;
    } finally {
      this.isSaving.set(false);
    }
    // a title typed during the PATCH
    if (this.storyModel().title.trim() !== title) {
      await this.saveTitle();
    }
  }

  deleteStoryAttachment(url: string) {
    const attachmentIdMatch = url.match(/\/stories\/attachments\/([A-Za-z0-9-]+)/);
    if (!attachmentIdMatch) {
      return;
    }

    const attachmentId = attachmentIdMatch[1];
    const storyAttachment = this.storyAttachmentRepositoryService.entityMapSummary()[attachmentId];
    if (!storyAttachment) {
      return;
    }
    const ref = this.dialog.open<ConfirmPopupComponent, Signal<ConfirmPopupData>>(ConfirmPopupComponent, {
      data: signal({
        message: this.translocoService.translate("workflow.detail_story.attachments.confirm_delete_attachment", {
          fileName: storyAttachment.name,
        }),
        deleteAction: true,
      }),
    });
    ref.afterClosed().subscribe((confirm) => {
      if (confirm) {
        this.storyAttachmentRepositoryService.deleteRequest(storyAttachment, { attachmentId: storyAttachment.id });
      }
    });
  }
}
