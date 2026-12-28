// SPDX-FileCopyrightText: 2026 Anton Wiklund and Solid Memo contributors
//
// SPDX-License-Identifier: MIT

import type { Meta, StoryObj } from "@storybook/preact-vite";
import { expect, fn, userEvent, within } from "storybook/test";
import { GUEST_INSTANCE_URL } from "@solid-memo/domain/guest";
import { MenuItem } from "./ActionsMenu";
import { instanceNav } from "./InstanceNav";
import { MastheadActions } from "./MastheadActions";
import { storyInstance } from "../test/storyData";

const meta = {
  title: "Instances/InstanceNav",
  component: MastheadActions,
  decorators: [
    (Story) => (
      <div class="masthead">
        <Story />
      </div>
    ),
  ],
  args: {
    nav: instanceNav(storyInstance),
    children: <MenuItem onSelect={fn()}>Log out</MenuItem>,
  },
  parameters: { controls: { exclude: ["nav", "lead", "children"] } },
} satisfies Meta<typeof MastheadActions>;

export default meta;
type Story = StoryObj<typeof meta>;

/** An instance in the user's pod: its statistics and the Studio in sight, the rest in the menu, Log out last. */
export const InPod: Story = {
  play: async ({ canvasElement }) => {
    const canvas = within(canvasElement);
    await expect(canvas.getByRole("link", { name: "Statistics" })).toBeInTheDocument();
    await userEvent.click(canvas.getByRole("button", { name: "Menu" }));
    const menu = within(canvasElement.ownerDocument.body).getByRole("menu", { name: "Menu" });
    await expect(within(menu).getByRole("group", { name: "My study" })).toBeInTheDocument();
  },
};

/** A guest's: "Keep my study" stays in sight, there is no Pod to open, and Discard ends the menu. */
export const Guest: Story = {
  args: {
    nav: instanceNav({ url: GUEST_INSTANCE_URL, name: "My study" }),
    lead: <button type="button">Keep my study: log in</button>,
    children: (
      <MenuItem danger onSelect={fn()}>
        Discard
      </MenuItem>
    ),
  },
};

/** An instance whose name is long enough to wrap in the menu. */
export const LongName: Story = {
  args: {
    nav: instanceNav({
      ...storyInstance,
      name: "Languages, capitals and everything else I want to remember for the trip next summer",
    }),
  },
};
