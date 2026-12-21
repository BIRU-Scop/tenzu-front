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

import { Component, inject, input, linkedSignal, output } from "@angular/core";
import { FormsModule, ReactiveFormsModule } from "@angular/forms";
import {
  MatDialogActions,
  MatDialogClose,
  MatDialogContent,
  MatDialogRef,
  MatDialogTitle,
} from "@angular/material/dialog";
import { TranslocoDirective } from "@jsverse/transloco";
import { StoryDetail } from "@tenzu/repository/story/story.model";
import { ButtonCancelComponent } from "@tenzu/shared/components/ui/button/button-cancel.component";
import { ButtonSaveComponent } from "@tenzu/shared/components/ui/button/button-save.component";
import { FormFooterComponent } from "@tenzu/shared/components/ui/form-footer/form-footer.component";
import { form, FormField, FormRoot } from "@angular/forms/signals";
import { MatFormField, MatInput, MatLabel } from "@angular/material/input";

export type BlockStoryPayload = Pick<StoryDetail, "blockedReason">;

@Component({
  selector: "app-block-story-dialog",
  imports: [
    MatDialogContent,
    MatDialogActions,
    MatDialogClose,
    ReactiveFormsModule,
    TranslocoDirective,
    ButtonCancelComponent,
    ButtonSaveComponent,
    FormFooterComponent,
    FormRoot,
    FormsModule,
    MatDialogTitle,
    MatFormField,
    MatInput,
    MatLabel,
    FormField,
  ],
  template: `
    <ng-container *transloco="let t">
      <div class="flex flex-row">
        <h2 matDialogTitle>
          {{ t("workflow.detail_story.block.action") }}
        </h2>
      </div>
      <mat-dialog-content>
        <mat-dialog-content>
          <form [formRoot]="blockForm" class="flex flex-col gap-4">
            <mat-form-field>
              <mat-label>{{ t("workflow.detail_story.block.reason_form_label") }}</mat-label>
              <input matInput [formField]="blockForm.blockedReason" cdkFocusInitial />
            </mat-form-field>
          </form>
        </mat-dialog-content>
      </mat-dialog-content>
      <mat-dialog-actions>
        <app-form-footer>
          <app-button-cancel appFormFooterSecondaryAction mat-dialog-close />
          <app-button-save (click)="submit()" />
        </app-form-footer>
      </mat-dialog-actions>
    </ng-container>
  `,
  styles: ``,
})
export class BlockStoryDialogComponent {
  protected dialogRef = inject<MatDialogRef<BlockStoryDialogComponent>>(MatDialogRef);

  story = input<StoryDetail>();
  saved = output<BlockStoryPayload>();

  protected formModel = linkedSignal<BlockStoryPayload>(() => ({
    blockedReason: this.story()?.blockedReason ?? "",
  }));
  protected blockForm = form(this.formModel);

  protected submit() {
    this.saved.emit(this.formModel());
    this.dialogRef.close();
  }
}
