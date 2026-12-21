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

import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import { ComponentFixture, TestBed } from "@angular/core/testing";
import { inputBinding, outputBinding, signal } from "@angular/core";
import { HarnessLoader } from "@angular/cdk/testing";
import { TestbedHarnessEnvironment } from "@angular/cdk/testing/testbed";

import { CollaborationMessageComponent, CONNECTING_MESSAGE_DELAY_MS } from "./collaboration-message.component";
import { CollaborationStep } from "@tenzu/utils/doc-provider/doc-provider.model";
import { testingProviders } from "@tenzu/utils/testing/testings-providers";
import { translation } from "@tenzu/utils/testing/translation";
import { buttonFilterByText, getEnabledButtonNames } from "@tenzu/utils/testing/button-harness";
import { getByRole, getTextByRole } from "@tenzu/utils/testing/aria-role";

describe(CollaborationMessageComponent.name, () => {
  let fixture: ComponentFixture<CollaborationMessageComponent>;
  let loader: HarnessLoader;
  const step = signal<CollaborationStep>("connecting");
  const isOnline = signal(true);
  const hasClosedOnce = signal(false);
  const hasModifyPermission = signal(true);
  const reconnectMock = vi.fn();

  const getCollaborationMessage = (): HTMLElement => getByRole(fixture.nativeElement, "status");

  const clickReconnect = async (): Promise<void> => {
    const reconnectButton = await loader.getHarness(
      buttonFilterByText(translation("workflow.detail_story.collaboration.reconnect")),
    );
    await reconnectButton.click();
  };

  beforeEach(async () => {
    vi.useFakeTimers({ toFake: ["setTimeout", "clearTimeout"] });
    step.set("connecting");
    isOnline.set(true);
    hasClosedOnce.set(false);
    hasModifyPermission.set(true);
    reconnectMock.mockClear();
    TestBed.configureTestingModule({ providers: [testingProviders] });
    fixture = TestBed.createComponent(CollaborationMessageComponent, {
      bindings: [
        inputBinding("step", step),
        inputBinding("isOnline", isOnline),
        inputBinding("hasClosedOnce", hasClosedOnce),
        inputBinding("hasModifyPermission", hasModifyPermission),
        outputBinding("reconnect", reconnectMock),
      ],
    });
    loader = TestbedHarnessEnvironment.loader(fixture);
    await fixture.whenStable();
  });

  afterEach(() => {
    vi.useRealTimers();
  });

  it.each<{
    step: CollaborationStep;
    isOnline: boolean;
    hasClosedOnce: boolean;
    hasModifyPermission: boolean;
    message: string;
  }>([
    { step: "connecting", isOnline: false, hasClosedOnce: false, hasModifyPermission: true, message: "offline" },
    { step: "connecting", isOnline: false, hasClosedOnce: true, hasModifyPermission: true, message: "offline" },
    { step: "connecting", isOnline: true, hasClosedOnce: true, hasModifyPermission: true, message: "reconnecting" },
    { step: "failed", isOnline: true, hasClosedOnce: true, hasModifyPermission: true, message: "failed" },
    { step: "failed", isOnline: false, hasClosedOnce: true, hasModifyPermission: true, message: "offline" },
    {
      step: "connected",
      isOnline: true,
      hasClosedOnce: false,
      hasModifyPermission: false,
      message: "no_modify_permission",
    },
    {
      step: "connected",
      isOnline: true,
      hasClosedOnce: true,
      hasModifyPermission: false,
      message: "no_modify_permission",
    },
  ])(
    "collaborationMessageKey returns the $message key in $step with isOnline $isOnline, hasClosedOnce $hasClosedOnce and hasModifyPermission $hasModifyPermission",
    async (row) => {
      step.set(row.step);
      isOnline.set(row.isOnline);
      hasClosedOnce.set(row.hasClosedOnce);
      hasModifyPermission.set(row.hasModifyPermission);
      await fixture.whenStable();

      expect(fixture.componentInstance.collaborationMessageKey()).toBe(
        `workflow.detail_story.collaboration.${row.message}`,
      );
    },
  );

  it.each<{ step: CollaborationStep; hasClosedOnce: boolean; hasModifyPermission: boolean }>([
    { step: "connected", hasClosedOnce: false, hasModifyPermission: true },
    { step: "connected", hasClosedOnce: true, hasModifyPermission: true },
    { step: "rejected", hasClosedOnce: true, hasModifyPermission: true },
    { step: "rejected", hasClosedOnce: true, hasModifyPermission: false },
  ])(
    "collaborationMessageKey returns null in $step with hasClosedOnce $hasClosedOnce and hasModifyPermission $hasModifyPermission",
    async (row) => {
      step.set(row.step);
      hasClosedOnce.set(row.hasClosedOnce);
      hasModifyPermission.set(row.hasModifyPermission);
      await fixture.whenStable();

      expect(fixture.componentInstance.collaborationMessageKey()).toBeNull();
    },
  );

  it("collaborationMessageKey returns null in connecting with hasClosedOnce false before CONNECTING_MESSAGE_DELAY_MS", () => {
    vi.advanceTimersByTime(CONNECTING_MESSAGE_DELAY_MS - 1);

    expect(fixture.componentInstance.collaborationMessageKey()).toBeNull();
  });

  it("collaborationMessageKey returns the connecting key in connecting with hasClosedOnce false after CONNECTING_MESSAGE_DELAY_MS", () => {
    vi.advanceTimersByTime(CONNECTING_MESSAGE_DELAY_MS);

    expect(fixture.componentInstance.collaborationMessageKey()).toBe("workflow.detail_story.collaboration.connecting");
  });

  it("collaborationMessageKey renders its translation in the element with role status", async () => {
    hasClosedOnce.set(true);
    await fixture.whenStable();

    expect(getTextByRole(fixture.nativeElement, "status")).toBe(
      translation("workflow.detail_story.collaboration.reconnecting"),
    );
  });

  it.each<{ step: CollaborationStep; isOnline: boolean; buttonKeys: string[] }>([
    { step: "failed", isOnline: true, buttonKeys: ["workflow.detail_story.collaboration.reconnect"] },
    { step: "failed", isOnline: false, buttonKeys: [] },
    { step: "connecting", isOnline: true, buttonKeys: [] },
    { step: "connected", isOnline: true, buttonKeys: [] },
    { step: "rejected", isOnline: true, buttonKeys: [] },
  ])("step $step enables the buttons $buttonKeys when isOnline is $isOnline", async (row) => {
    step.set(row.step);
    isOnline.set(row.isOnline);

    expect(await getEnabledButtonNames(loader)).toEqual(row.buttonKeys.map((buttonKey) => translation(buttonKey)));
  });

  it("onReconnect focuses the element with role status", async () => {
    step.set("failed");

    await clickReconnect();

    expect(document.activeElement).toBe(getCollaborationMessage());
  });

  it("onReconnect emits reconnect", async () => {
    step.set("failed");

    await clickReconnect();

    expect(reconnectMock).toHaveBeenCalledOnce();
  });

  it("isFocused returns true when the element with role status has the focus", () => {
    fixture.componentInstance.focus();

    expect(fixture.componentInstance.isFocused()).toBe(true);
  });

  it("isFocused returns false when the element with role status does not have the focus", () => {
    expect(fixture.componentInstance.isFocused()).toBe(false);
  });
});
