import {
  Component,
  effect,
  ElementRef,
  input,
  OnDestroy,
  output,
  untracked,
  viewChild,
} from "@angular/core";
import * as React from "react";

import { createRoot, Root } from "react-dom/client";
import { BlockNoteEditor, createCodeBlockSpec } from "@blocknote/core";
import { codeBlockOptions } from "@blocknote/code-block";

import { BlockNoteView } from "@blocknote/mantine";
import { User } from "@tenzu/repository/user/user.model";
import { resolveFileUrl } from "@tenzu/shared/components/editor/utils";
import { WsDocProvider } from "@tenzu/utils/doc-provider";
import { onlineUserSchema } from "@tenzu/utils/doc-provider/doc-provider.model";
import { CollaborationUser, withCollaboration } from "@blocknote/core/yjs";
import { yUndoPluginKey } from "y-prosemirror";

export function renderCursor(user: CollaborationUser): HTMLElement {
  const cursor = document.createElement("span");
  cursor.classList.add("bn-collaboration-cursor__base");
  const caret = document.createElement("span");
  caret.setAttribute("contenteditable", "false");
  caret.classList.add("bn-collaboration-cursor__caret");
  const label = document.createElement("span");
  label.classList.add("bn-collaboration-cursor__label");
  label.append(user.name);
  const onlineUser = onlineUserSchema.safeParse(user);
  if (onlineUser.success) {
    const { colorAvatar } = onlineUser.data;
    const style = `background-color: var(--color-${colorAvatar}-background); color: var(--color-${colorAvatar}-color)`;
    caret.setAttribute("style", style);
    label.setAttribute("style", style);
  }
  caret.append(label);
  cursor.append("\u2060", caret, "\u2060");
  return cursor;
}

@Component({
  selector: "app-editor-collaboration-block",
  template: ` <div [class.readonly-editor]="readonly()" #editor></div>`,
  host: {
    class: "editor h-full",
  },
  styles: ``,
})
export class EditorCollaborationComponent implements OnDestroy {
  elm = viewChild<ElementRef>("editor");
  readonly = input(false);
  resolveFileUrl = resolveFileUrl();
  wsDocProvider = input.required<WsDocProvider>();
  user = input.required<User>();
  uploadFile = input.required<
    | undefined
    | ((
        file: File,
        blockId?: string | undefined,
      ) => Promise<string | Record<string, any>>)
  >();
  ariaLabel = input.required<string>();
  private root?: Root;
  private editor?: BlockNoteEditor;
  private currentWsDocProvider?: WsDocProvider;
  private isFirstFocusPending = true;
  private isFocusRequested = false;
  fileDeleted = output<string>();
  constructor() {
    const codeBlock = createCodeBlockSpec(codeBlockOptions);
    effect(() => {
      const user = this.user();
      const wsDocProvider = this.wsDocProvider();
      if (!user.fullName) {
        return;
      }
      const wsProvider = wsDocProvider.provider;
      if (this.currentWsDocProvider !== wsDocProvider) {
        this.destroyEditor();
        this.currentWsDocProvider = wsDocProvider;
      }
      const doc = wsProvider.doc;
      const fragment = doc.getXmlFragment("document-store");

      const elm = this.elm();
      if (!this.editor) {
        this.isFirstFocusPending = true;
        this.editor = BlockNoteEditor.create(
          withCollaboration({
            codeBlock,
            resolveFileUrl: this.resolveFileUrl,
            uploadFile: this.uploadFile(),
            autofocus: false,
            domAttributes: {
              editor: { "aria-label": untracked(this.ariaLabel) },
            },
            collaboration: {
              provider: wsProvider,
              fragment: fragment,
              user: {
                name: user.fullName,
                colorAvatar: user.color,
                // required by CollaborationUser: renderCursor replaces the cursor
                color: "#000000",
                id: user.id,
              },
              renderCursor,
            },
          }),
        );
        this.editor.onMount(() => {
          this.onEditorMount();
        });
        this.editor.onChange((editor, { getChanges }) => {
          const changes = getChanges();
          for (const change of changes) {
            if (
              change.type === "delete" &&
              (change.block.type === "file" || change.block.type === "image")
            ) {
              this.fileDeleted.emit(change.block.props.url);
            }
          }
        }, false);
      }
      if (!this.root && elm) {
        this.root = createRoot(elm.nativeElement);
      }
      this.render();
    });
  }
  ngOnDestroy() {
    if (this.root) {
      this.root.unmount();
    }
    this.destroyEditor();
  }
  focusEditor() {
    this.isFocusRequested = true;
  }

  private onEditorMount() {
    const editor = this.editor;
    if (!editor?.domElement) {
      return;
    }
    editor.domElement.setAttribute("aria-readonly", String(!editor.isEditable));
    this.restoreUndoManager(editor);
    if (!editor.isEditable) {
      return;
    }
    const activeElement = document.activeElement;
    const isFocusOutside =
      activeElement !== null &&
      activeElement !== document.body &&
      !this.elm()?.nativeElement.contains(activeElement);
    if (
      this.isFocusRequested ||
      (this.isFirstFocusPending && !isFocusOutside)
    ) {
      editor.focus();
    }
    this.isFirstFocusPending = false;
    this.isFocusRequested = false;
  }

  private restoreUndoManager(editor: BlockNoteEditor) {
    const undoManager = yUndoPluginKey.getState(
      editor.prosemirrorState,
    )?.undoManager;
    if (!undoManager) {
      return;
    }
    undoManager.trackedOrigins.add(undoManager);
    undoManager.doc.on("afterTransaction", undoManager.afterTransactionHandler);
    undoManager.doc.on("destroy", undoManager.destroy);
  }

  private render() {
    const editable = !this.readonly();
    if (this.root && this.editor) {
      this.root.render(
        <BlockNoteView editor={this.editor} editable={editable} />,
      );
    }
  }

  private destroyEditor() {
    if (this.editor) {
      this.editor._tiptapEditor.destroy();
      this.editor = undefined;
    }
  }
}
