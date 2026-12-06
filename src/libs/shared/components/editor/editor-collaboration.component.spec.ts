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

import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import { userEvent } from "vitest/browser";
import { ComponentFixture, TestBed } from "@angular/core/testing";
import { inputBinding, signal } from "@angular/core";

import { EditorCollaborationComponent, renderCursor } from "./editor-collaboration.component";
import { CollaborationUser } from "@blocknote/core/yjs";
import { WsDocProvider } from "@tenzu/utils/doc-provider";
import { makeOnlineUser } from "@tenzu/utils/doc-provider/doc-provider.factories";
import { makeUser } from "@tenzu/repository/user/user.factories";
import { User } from "@tenzu/repository/user/user.model";
import { testingProviders } from "@tenzu/utils/testing/testings-providers";
import { getByRole } from "@tenzu/utils/testing/aria-role";

describe(EditorCollaborationComponent.name, () => {
  let fixture: ComponentFixture<EditorCollaborationComponent>;
  let wsDocProvider: WsDocProvider;
  const readonly = signal(false);
  let button: HTMLButtonElement;

  const getTextbox = (): HTMLElement => getByRole(fixture.nativeElement, "textbox");

  const waitForAriaReadonly = (ariaReadonly: "true" | "false"): Promise<void> =>
    vi.waitFor(() => {
      expect(getTextbox().getAttribute("aria-readonly")).toBe(ariaReadonly);
    });

  const whenAutofocusReplayed = (): Promise<void> => new Promise((resolve) => setTimeout(resolve));

  const pressModZ = (): void => {
    const modifier = /Mac/.test(navigator.platform) ? "metaKey" : "ctrlKey";
    getTextbox().dispatchEvent(
      new KeyboardEvent("keydown", { key: "z", [modifier]: true, bubbles: true, cancelable: true }),
    );
  };

  const insertText = async (text: string): Promise<void> => {
    await userEvent.keyboard(text);
    await vi.waitFor(() => {
      expect(getTextbox().textContent).toBe(text);
    });
  };

  const createEditor = ({ isReadonly, user = makeUser() }: { isReadonly: boolean; user?: User }): void => {
    readonly.set(isReadonly);
    fixture = TestBed.createComponent(EditorCollaborationComponent, {
      bindings: [
        inputBinding("wsDocProvider", signal(wsDocProvider)),
        inputBinding("user", signal(user)),
        inputBinding("uploadFile", signal(undefined)),
        inputBinding("ariaLabel", signal("Description")),
        inputBinding("readonly", readonly),
      ],
    });
  };

  beforeEach(() => {
    wsDocProvider = new WsDocProvider({
      serverUrl: "ws://localhost/ws/collaboration",
      roomName: "project-1/42",
      tokenRepositoryService: { getAccessToken: vi.fn(), hasUsableRefresh: vi.fn(), rotate: vi.fn() },
    });
    TestBed.configureTestingModule({ providers: [testingProviders] });
    // an element outside of the editor that takes the focus
    button = document.createElement("button");
    document.body.append(button);
  });

  afterEach(() => {
    button.remove();
    wsDocProvider.cleanUp();
  });

  it("renders ariaLabel as the aria-label of the textbox", async () => {
    createEditor({ isReadonly: false });
    await waitForAriaReadonly("false");

    expect(getTextbox().getAttribute("aria-label")).toBe("Description");
  });

  it("createEditor set awareness user without avatar url", async () => {
    createEditor({ isReadonly: false, user: makeUser({ avatar: "https://tenzu.test/avatar.png" }) });
    await waitForAriaReadonly("false");

    expect(wsDocProvider.provider.awareness.getLocalState()?.["user"]).toEqual({
      id: "user-1",
      name: "John Doe",
      colorAvatar: 1,
      color: "#000000",
    });
  });

  it.each([{ isReadonly: true }, { isReadonly: false }])(
    "onEditorMount sets aria-readonly to $isReadonly on the textbox when readonly is $isReadonly",
    async ({ isReadonly }) => {
      createEditor({ isReadonly });

      await waitForAriaReadonly(`${isReadonly}`);
    },
  );

  it("onEditorMount sets aria-readonly to true on the textbox when readonly changes to true", async () => {
    createEditor({ isReadonly: false });
    await waitForAriaReadonly("false");

    readonly.set(true);

    await waitForAriaReadonly("true");
  });

  it("onEditorMount focuses the textbox when readonly is false", async () => {
    createEditor({ isReadonly: false });
    await waitForAriaReadonly("false");

    expect(document.activeElement).toBe(getTextbox());
  });

  it("onEditorMount focuses the textbox when readonly changes to false", async () => {
    createEditor({ isReadonly: true });
    await waitForAriaReadonly("true");

    readonly.set(false);
    await waitForAriaReadonly("false");

    expect(document.activeElement).toBe(getTextbox());
  });

  it("onEditorMount does not focus the textbox when readonly changes to false after the textbox was focused", async () => {
    createEditor({ isReadonly: false });
    await waitForAriaReadonly("false");
    getTextbox().blur();

    readonly.set(true);
    await waitForAriaReadonly("true");
    readonly.set(false);
    await waitForAriaReadonly("false");
    await whenAutofocusReplayed();

    expect(document.activeElement).not.toBe(getTextbox());
  });

  it("onEditorMount keeps the focus on a button outside of the editor when readonly changes to false", async () => {
    createEditor({ isReadonly: true });
    await waitForAriaReadonly("true");
    button.focus();

    readonly.set(false);
    await waitForAriaReadonly("false");
    await whenAutofocusReplayed();

    expect(document.activeElement).toBe(button);
  });

  it("focusEditor focuses the textbox when readonly changes to false with the focus on a button outside of the editor", async () => {
    createEditor({ isReadonly: true });
    await waitForAriaReadonly("true");
    button.focus();

    fixture.componentInstance.focusEditor();
    readonly.set(false);
    await waitForAriaReadonly("false");

    expect(document.activeElement).toBe(getTextbox());
  });

  it("Mod-z removes the inserted text from the textbox when readonly changes to false", async () => {
    createEditor({ isReadonly: true });
    await waitForAriaReadonly("true");
    readonly.set(false);
    await waitForAriaReadonly("false");
    await insertText("hello");

    pressModZ();

    await vi.waitFor(() => {
      expect(getTextbox().textContent).toBe("");
    });
  });
});

describe(renderCursor.name, () => {
  const getCaret = (cursor: HTMLElement): HTMLElement => cursor.children[0] as HTMLElement;
  const makeCollaborationUser = (colorAvatar: number): CollaborationUser => ({
    ...makeOnlineUser({ colorAvatar }),
    color: "#ff0000",
  });

  it("renderCursor sets background-color to var(--color-3-background) on the caret when colorAvatar is 3", () => {
    const cursor = renderCursor(makeCollaborationUser(3));

    expect(getCaret(cursor).style.backgroundColor).toBe("var(--color-3-background)");
  });

  it("renderCursor sets color to var(--color-3-color) on the caret when colorAvatar is 3", () => {
    const cursor = renderCursor(makeCollaborationUser(3));

    expect(getCaret(cursor).style.color).toBe("var(--color-3-color)");
  });

  it("renderCursor sets no style on the caret when colorAvatar is 0", () => {
    const cursor = renderCursor(makeCollaborationUser(0));

    expect(getCaret(cursor).getAttribute("style")).toBeNull();
  });
});
