// SPDX-FileCopyrightText: 2026 Anton Wiklund and Solid Memo contributors
//
// SPDX-License-Identifier: MIT

import type { ComponentChildren } from "preact";
import { useState } from "preact/hooks";
import { ActionsMenu, MenuSeparator } from "./ActionsMenu";
import { useI18n } from "./i18n";

/**
 * What a workspace adds to the masthead: links shown in it, beside its
 * menu, and items at the top of the menu, above the session's own.
 */
export interface MastheadNav {
  /** Links in the masthead itself, for what is used often. */
  links?: ComponentChildren;
  /** MenuGroup, MenuLink and MenuItem: what is used now and then. */
  menu?: ComponentChildren;
}

/** What the site header shows first (the top bar and the masthead), with what the workspace adds to the masthead. */
export type Banner = (nav?: MastheadNav) => ComponentChildren;

/**
 * The masthead's end: what must stay in sight (`lead`, a guest's "Keep
 * my study"), the workspace's links, then one menu of what is used now
 * and then, the workspace's items first and the session's (`children`,
 * Log out) last, after a line; with nothing in it, no menu.
 */
export function MastheadActions({
  nav = {},
  lead,
  children,
}: {
  nav?: MastheadNav;
  lead?: ComponentChildren;
  /** MenuItem: what ends the session. */
  children?: ComponentChildren;
}) {
  const { t } = useI18n();
  const [open, setOpen] = useState(false);
  return (
    <div class="masthead-actions">
      {lead}
      {nav.links}
      {(nav.menu !== undefined || children !== undefined) && (
        <ActionsMenu
          label={t("masthead.menu")}
          text={t("masthead.menu")}
          buttonClass="masthead-menu"
          open={open}
          onOpen={() => setOpen(true)}
          onClose={() => setOpen(false)}
        >
          {nav.menu}
          {nav.menu !== undefined && children !== undefined && <MenuSeparator />}
          {children}
        </ActionsMenu>
      )}
    </div>
  );
}
