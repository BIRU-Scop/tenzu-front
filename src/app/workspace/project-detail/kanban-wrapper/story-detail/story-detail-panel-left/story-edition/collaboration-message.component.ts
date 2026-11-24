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

import { Component, computed, effect, ElementRef, input, output, signal, viewChild } from "@angular/core";
import { MatIcon } from "@angular/material/icon";
import { TranslocoDirective } from "@jsverse/transloco";
import { ButtonComponent } from "@tenzu/shared/components/ui/button/button.component";
import { CollaborationStep } from "@tenzu/utils/doc-provider/doc-provider.model";

export const CONNECTING_MESSAGE_DELAY_MS = 1000;

@Component({
  selector: "app-collaboration-message",
  imports: [ButtonComponent, MatIcon, TranslocoDirective],
  template: `
    <div role="status" tabindex="-1" #region *transloco="let t">
      @if (collaborationMessageKey(); as _collaborationMessageKey) {
        <p class="mat-body-medium mat-bg-secondary-container mat-corner-medium flex items-center gap-2 p-3">
          <mat-icon aria-hidden="true">info</mat-icon>
          {{ t(_collaborationMessageKey) }}
          @if (step() === "failed" && isOnline()) {
            <app-button
              level="tertiary"
              translocoKey="workflow.detail_story.collaboration.reconnect"
              (click)="onReconnect()"
            />
          }
        </p>
      }
    </div>
  `,
})
export class CollaborationMessageComponent {
  step = input.required<CollaborationStep>();
  isOnline = input.required<boolean>();
  hasClosedOnce = input.required<boolean>();
  hasModifyPermission = input.required<boolean>();
  reconnect = output<void>();

  private readonly region = viewChild.required<ElementRef<HTMLElement>>("region");
  private readonly hasConnectingDelayElapsed = signal(false);

  collaborationMessageKey = computed<string | null>(() => {
    switch (this.step()) {
      case "connecting":
        if (!this.isOnline()) {
          return "workflow.detail_story.collaboration.offline";
        }
        if (this.hasClosedOnce()) {
          return "workflow.detail_story.collaboration.reconnecting";
        }
        return this.hasConnectingDelayElapsed() ? "workflow.detail_story.collaboration.connecting" : null;
      case "failed":
        return this.isOnline()
          ? "workflow.detail_story.collaboration.failed"
          : "workflow.detail_story.collaboration.offline";
      case "rejected":
        return null;
      case "connected":
        return this.hasModifyPermission() ? null : "workflow.detail_story.collaboration.no_modify_permission";
    }
  });

  constructor() {
    effect((onCleanup) => {
      if (this.step() !== "connecting" || this.hasClosedOnce()) {
        return;
      }
      this.hasConnectingDelayElapsed.set(false);
      const timeout = setTimeout(() => this.hasConnectingDelayElapsed.set(true), CONNECTING_MESSAGE_DELAY_MS);
      onCleanup(() => clearTimeout(timeout));
    });
  }

  focus(): void {
    this.region().nativeElement.focus();
  }

  isFocused(): boolean {
    return document.activeElement === this.region().nativeElement;
  }

  onReconnect(): void {
    this.focus();
    this.reconnect.emit();
  }
}
