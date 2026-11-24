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

import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import { MatFormFieldHarness } from "@angular/material/form-field/testing";
import { MatProgressSpinnerHarness } from "@angular/material/progress-spinner/testing";

import { CollaborationHarness, connectedStoryEdition } from "./collaboration-harness";
import { TITLE_SAVE_DELAY_MS } from "../../workspace/project-detail/kanban-wrapper/story-detail/story-detail-panel-left/story-edition/story-edition.component";
import { makeStoryDetail } from "@tenzu/repository/story/story.factories";
import { translation } from "@tenzu/utils/testing/translation";

describe("save", () => {
  let harness: CollaborationHarness;

  beforeEach(async () => {
    vi.useFakeTimers({ toFake: ["setTimeout", "clearTimeout", "setInterval", "clearInterval", "Date"] });
    harness = await connectedStoryEdition();
    await (await harness.getTitleInput()).setValue("New title");
  });

  afterEach(() => {
    vi.useRealTimers();
    vi.unstubAllGlobals();
  });

  const afterTheTitleSaveDelay = async (): Promise<void> => {
    await vi.advanceTimersByTimeAsync(TITLE_SAVE_DELAY_MS);
    await harness.fixture.whenStable();
  };

  it("StoryEditionComponent sends no PATCH of the story before TITLE_SAVE_DELAY_MS", async () => {
    await vi.advanceTimersByTimeAsync(TITLE_SAVE_DELAY_MS - 1);
    await harness.fixture.whenStable();

    expect(harness.patches()).toEqual([]);
  });

  it("StoryEditionComponent sends one PATCH of the story with the title after TITLE_SAVE_DELAY_MS", async () => {
    await afterTheTitleSaveDelay();

    expect(harness.patchTitles()).toEqual(["New title"]);
  });

  it("StoryEditionComponent sends one PATCH of the story with the title when it is destroyed before TITLE_SAVE_DELAY_MS", () => {
    harness.fixture.destroy();

    expect(harness.patchTitles()).toEqual(["New title"]);
  });

  it("StoryEditionComponent renders a progress spinner while the PATCH of the story is pending", async () => {
    await afterTheTitleSaveDelay();

    expect(await harness.loader.getHarnessOrNull(MatProgressSpinnerHarness)).not.toBeNull();
  });

  it("StoryEditionComponent renders no progress spinner when the PATCH of the story is answered", async () => {
    await afterTheTitleSaveDelay();
    await harness.flushPatch(makeStoryDetail({ projectId: "project-1", ref: 42, title: "New title" }));

    expect(await harness.loader.getHarnessOrNull(MatProgressSpinnerHarness)).toBeNull();
  });

  it("StoryEditionComponent sends no PATCH of the story when the title is empty", async () => {
    await (await harness.getTitleInput()).setValue("");
    await afterTheTitleSaveDelay();

    expect(harness.patches()).toEqual([]);
  });

  it("StoryEditionComponent renders the name_required error when the title input is blurred with an empty title", async () => {
    const titleInput = await harness.getTitleInput();

    await titleInput.setValue("");
    await titleInput.blur();

    expect(await (await harness.loader.getHarness(MatFormFieldHarness)).getTextErrors()).toEqual([
      translation("workflow.create_story.name_required"),
    ]);
  });
});
