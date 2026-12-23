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
import { ButtonCloseComponent } from "@tenzu/shared/components/ui/button/button-close.component";
import { ButtonSaveComponent } from "@tenzu/shared/components/ui/button/button-save.component";
import { FormFooterComponent } from "@tenzu/shared/components/ui/form-footer/form-footer.component";
import { form, FormField, FormRoot, maxLength } from "@angular/forms/signals";
import { MatFormField, MatInput, MatLabel } from "@angular/material/input";
import { ButtonCancelComponent } from "@tenzu/shared/components/ui/button/button-cancel.component";

export type BlockStoryPayload = Pick<StoryDetail, "blockedReason">;

@Component({
  selector: "app-block-story-dialog",
  imports: [
    MatDialogContent,
    MatDialogActions,
    MatDialogClose,
    ReactiveFormsModule,
    TranslocoDirective,
    ButtonCloseComponent,
    ButtonSaveComponent,
    FormFooterComponent,
    FormRoot,
    FormsModule,
    MatDialogTitle,
    MatFormField,
    MatInput,
    MatLabel,
    FormField,
    ButtonCancelComponent,
  ],
  template: `
    <ng-container *transloco="let t">
      <div class="flex flex-row items-center pr-6">
        <h2 matDialogTitle class="grow">
          {{ t("workflow.detail_story.block.action") }}
        </h2>
        <app-button-close [iconOnly]="true" mat-dialog-close />
      </div>
      <mat-dialog-content>
        <form [formRoot]="blockForm" class="flex flex-col pt-2">
          <mat-form-field>
            <mat-label>{{ t("workflow.detail_story.block.reason_form_label") }}</mat-label>
            <input matInput [formField]="blockForm.blockedReason" cdkFocusInitial />
          </mat-form-field>
        </form>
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
  protected blockForm = form(this.formModel, (schemaPath) => {
    maxLength(schemaPath.blockedReason, 1000);
  });

  protected submit() {
    this.saved.emit(this.formModel());
    this.dialogRef.close();
  }
}
