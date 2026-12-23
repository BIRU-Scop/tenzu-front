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

import { Component, inject } from "@angular/core";
import { ButtonComponent } from "@tenzu/shared/components/ui/button/button.component";
import { MatIcon } from "@angular/material/icon";
import { TranslocoDirective } from "@jsverse/transloco";
import { UserStore } from "@tenzu/repository/user/user.store";

@Component({
  imports: [ButtonComponent, MatIcon, TranslocoDirective],
  selector: "app-auto-save-message",
  styles: ``,
  template: `
    @if (!userStore.myUser().autoSaveMessageIsRead) {
      <div role="note" *transloco="let t">
        <p
          class="mat-body-medium mat-bg-secondary-container mat-text-secondary mat-corner-sm flex items-center gap-2 p-3"
        >
          <mat-icon aria-hidden="true" class="shrink-0" [class]="'tertiary'">info</mat-icon>
          {{ t("workflow.detail_story.collaboration.understand.label") }}
          <app-button
            class="ml-auto"
            level="tertiary"
            translocoKey="workflow.detail_story.collaboration.understand.button"
            (click)="read()"
          />
        </p>
      </div>
    }
  `,
})
export class AutoSaveMessageComponent {
  userStore = inject(UserStore);
  async read() {
    await this.userStore.patchMeRequest({
      autoSaveMessageIsRead: true,
    });
  }
}
