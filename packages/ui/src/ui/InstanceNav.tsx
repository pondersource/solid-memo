// SPDX-FileCopyrightText: 2026 Anton Wiklund and Solid Memo contributors
//
// SPDX-License-Identifier: MIT

import type { ComponentChildren } from "preact";
import { isGuestUrl } from "@solid-memo/domain/guest";
import type { Instance } from "@solid-memo/domain/instance";
import { MenuExternalLink, MenuGroup, MenuLink } from "./ActionsMenu";
import type { MastheadNav } from "./MastheadActions";
import { useI18n } from "./i18n";
import { routeToHash, statisticsHref, studioHref } from "./router";

/**
 * What the open instance adds to the masthead: its pages used often
 * (Statistics, the Studio) as links in it, and in its menu, under the
 * instance's name, those used now and then (Preferences, its folder in
 * the Pod, Switch instance). Every way to another page is a link, so it
 * can be opened in a new tab and is listed with the page's links.
 *
 * While the instance is still being read ("coming"), the links are in
 * their place, disabled and each with a spinner, so the masthead keeps
 * its shape when they come; the menu, Log out in it, works meanwhile.
 * With no instance open, nothing.
 */
export function instanceNav(instance: Instance | "coming" | null): MastheadNav | undefined {
  if (instance === null) return undefined;
  if (instance === "coming") return { links: <InstanceLinks instance={null} /> };
  return {
    links: <InstanceLinks instance={instance} />,
    menu: <InstanceMenu instance={instance} />,
  };
}

function InstanceLinks({ instance }: { instance: Instance | null }) {
  const { t } = useI18n();
  return (
    <nav
      class="masthead-nav"
      aria-label={t("masthead.label")}
      aria-busy={instance === null ? "true" : undefined}
    >
      <NavLink href={instance && statisticsHref(instance.url)}>{t("masthead.statistics")}</NavLink>
      <NavLink href={instance && studioHref(instance.url)}>{t("masthead.studio")}</NavLink>
    </nav>
  );
}

/** A link of the masthead's, or, with no address yet, the same link disabled, with a spinner. */
function NavLink({ href, children }: { href: string | null; children: ComponentChildren }) {
  if (href !== null) {
    return (
      <a class="button" href={href}>
        {children}
      </a>
    );
  }
  return (
    // Without an address an a is no link, so it is named one, disabled.
    // biome-ignore lint/a11y/useValidAnchor: a link that is not there yet, said so with aria-disabled
    <a class="button" role="link" aria-disabled="true">
      {children}
      <span class="masthead-spinner" aria-hidden="true" />
    </a>
  );
}

/** A guest's instance is kept in this browser, with no folder in a Pod to open. */
function InstanceMenu({ instance }: { instance: Instance }) {
  const { t } = useI18n();
  return (
    <MenuGroup label={instance.name}>
      <MenuLink href={routeToHash({ screen: "preferences", instanceUrl: instance.url })}>
        {t("masthead.preferences")}
      </MenuLink>
      {!isGuestUrl(instance.url) && (
        <MenuExternalLink url={instance.url}>{t("masthead.openInPod")}</MenuExternalLink>
      )}
      <MenuLink href={routeToHash({ screen: "instancePicker" })}>{t("masthead.switch")}</MenuLink>
    </MenuGroup>
  );
}
