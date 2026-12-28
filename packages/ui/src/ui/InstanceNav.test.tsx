// SPDX-FileCopyrightText: 2026 Anton Wiklund and Solid Memo contributors
//
// SPDX-License-Identifier: MIT

import { describe, expect, it } from "vitest";
import { fireEvent, render, screen, within } from "@testing-library/preact";
import type { Instance } from "@solid-memo/domain/instance";
import { GUEST_INSTANCE_URL } from "@solid-memo/domain/guest";
import { instanceNav } from "./InstanceNav";
import { MastheadActions } from "./MastheadActions";
import { routeToHash, statisticsHref, studioHref } from "./router";

const instance: Instance = {
  url: "https://pod.example/solid-memo/main/",
  name: "Japanese study",
};

/** The masthead's end with the instance's links, its menu opened. */
function renderOpen(shown: Instance = instance) {
  render(<MastheadActions nav={instanceNav(shown)} />);
  fireEvent.click(screen.getByRole("button", { name: "Menu" }));
  return within(screen.getByRole("menu", { name: "Menu" }));
}

describe("instanceNav", () => {
  it("links to the instance's statistics and to the instance in the Studio, in a landmark named for the instance", () => {
    render(<MastheadActions nav={instanceNav(instance)} />);
    expect(screen.getByRole("navigation", { name: "Instance" })).not.toHaveAttribute("aria-busy");
    const links = within(screen.getByRole("navigation", { name: "Instance" }));
    expect(links.getByRole("link", { name: "Statistics" })).toHaveAttribute(
      "href",
      statisticsHref(instance.url),
    );
    expect(links.getByRole("link", { name: "Studio" })).toHaveAttribute(
      "href",
      studioHref(instance.url),
    );
  });

  it("holds the links' place while the instance is read, disabled, each with a spinner, and adds nothing to the menu", () => {
    const { container } = render(<MastheadActions nav={instanceNav("coming")} />);
    const nav = screen.getByRole("navigation", { name: "Instance" });
    expect(nav).toHaveAttribute("aria-busy", "true");
    for (const name of ["Statistics", "Studio"]) {
      const link = within(nav).getByRole("link", { name });
      expect(link).toHaveAttribute("aria-disabled", "true");
      expect(link).not.toHaveAttribute("href");
      expect(link.querySelector(".masthead-spinner")).toHaveAttribute("aria-hidden", "true");
    }
    expect(screen.queryByRole("button", { name: "Menu" })).toBeNull();
    expect(container.querySelectorAll(".masthead-spinner")).toHaveLength(2);
  });

  it("adds nothing to the masthead with no instance open", () => {
    expect(instanceNav(null)).toBeUndefined();
  });

  it("names the instance in the menu, over its preferences, its folder in the Pod and the instance picker", () => {
    const menu = renderOpen();
    const group = within(menu.getByRole("group", { name: "Japanese study" }));
    expect(group.getByText("Japanese study")).toBeInTheDocument();
    expect(group.getAllByRole("menuitem").map((each) => each.textContent)).toEqual([
      "Preferences",
      "Open in your Pod (opens in a new tab)",
      "Switch instance",
    ]);
    expect(group.getByRole("menuitem", { name: "Preferences" })).toHaveAttribute(
      "href",
      routeToHash({ screen: "preferences", instanceUrl: instance.url }),
    );
    expect(
      group.getByRole("menuitem", { name: "Open in your Pod (opens in a new tab)" }),
    ).toHaveAttribute("href", instance.url);
    expect(group.getByRole("menuitem", { name: "Switch instance" })).toHaveAttribute(
      "href",
      routeToHash({ screen: "instancePicker" }),
    );
  });

  it("offers no folder to open for a guest's instance, kept in this browser, and links nowhere outside the site", () => {
    const menu = renderOpen({ url: GUEST_INSTANCE_URL, name: "My study" });
    expect(menu.getAllByRole("menuitem").map((each) => each.textContent)).toEqual([
      "Preferences",
      "Switch instance",
    ]);
    for (const link of screen.getAllByRole("link")) {
      expect(link.getAttribute("href")).toMatch(/^#\//);
    }
  });
});
