// SPDX-FileCopyrightText: 2026 Anton Wiklund and Solid Memo contributors
//
// SPDX-License-Identifier: MIT

import type { Meta, StoryObj } from "@storybook/preact-vite";
import { expect, fn, userEvent, within } from "storybook/test";
import { MenuItem, MenuLink } from "./ActionsMenu";
import { MastheadActions } from "./MastheadActions";

const meta = {
  title: "App/MastheadActions",
  component: MastheadActions,
  decorators: [
    (Story) => (
      <div class="masthead">
        <Story />
      </div>
    ),
  ],
  args: {
    children: <MenuItem onSelect={fn()}>Log out</MenuItem>,
  },
  parameters: { controls: { exclude: ["nav", "lead", "children"] } },
} satisfies Meta<typeof MastheadActions>;

export default meta;
type Story = StoryObj<typeof meta>;

/** Before an instance is open (the instance picker): the menu holds only Log out. */
export const SessionOnly: Story = {
  play: async ({ canvasElement }) => {
    await userEvent.click(within(canvasElement).getByRole("button", { name: "Menu" }));
    const menu = within(canvasElement.ownerDocument.body).getByRole("menu", { name: "Menu" });
    await expect(within(menu).getAllByRole("menuitem")).toHaveLength(1);
  },
};

/** A workspace's links in sight and its items over the session's, a line between them. */
export const WithNav: Story = {
  args: {
    nav: {
      links: (
        <a class="button" href="#/statistics">
          Statistics
        </a>
      ),
      menu: <MenuLink href="#/preferences">Preferences</MenuLink>,
    },
  },
};
