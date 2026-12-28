// SPDX-FileCopyrightText: 2026 Anton Wiklund and Solid Memo contributors
//
// SPDX-License-Identifier: MIT

import { describe, expect, it, vi } from "vitest";
import { fireEvent, render, screen, within } from "@testing-library/preact";
import { MenuItem, MenuLink } from "./ActionsMenu";
import { MastheadActions } from "./MastheadActions";

describe("MastheadActions", () => {
  it("shows what must stay in sight first, then the links, then the menu", () => {
    render(
      <MastheadActions
        lead={<button type="button">Keep my study: log in</button>}
        nav={{ links: <a href="#/statistics">Statistics</a> }}
      >
        <MenuItem onSelect={() => undefined}>Log out</MenuItem>
      </MastheadActions>,
    );
    expect(
      [...document.querySelector(".masthead-actions")!.children].map((each) => each.textContent),
    ).toEqual(["Keep my study: log in", "Statistics", "Menu"]);
  });

  it("puts the workspace's items first and the session's last, after a line", () => {
    const logOut = vi.fn();
    render(
      <MastheadActions nav={{ menu: <MenuLink href="#/preferences">Preferences</MenuLink> }}>
        <MenuItem onSelect={logOut}>Log out</MenuItem>
      </MastheadActions>,
    );
    fireEvent.click(screen.getByRole("button", { name: "Menu" }));
    const menu = within(screen.getByRole("menu", { name: "Menu" }));
    expect(menu.getAllByRole("menuitem").map((each) => each.textContent)).toEqual([
      "Preferences",
      "Log out",
    ]);
    expect(menu.getByRole("separator")).toBeInTheDocument();
    fireEvent.click(menu.getByRole("menuitem", { name: "Log out" }));
    expect(logOut).toHaveBeenCalledOnce();
    expect(screen.queryByRole("menu")).toBeNull();
  });

  it("draws no line with only the session's items", () => {
    render(
      <MastheadActions>
        <MenuItem onSelect={() => undefined}>Log out</MenuItem>
      </MastheadActions>,
    );
    fireEvent.click(screen.getByRole("button", { name: "Menu" }));
    expect(screen.queryByRole("separator")).toBeNull();
  });

  it("shows no menu with nothing to put in it", () => {
    render(<MastheadActions />);
    expect(screen.queryByRole("button", { name: "Menu" })).toBeNull();
  });
});
