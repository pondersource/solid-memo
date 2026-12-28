// SPDX-FileCopyrightText: 2026 Anton Wiklund and Solid Memo contributors
//
// SPDX-License-Identifier: MIT

import type { ComponentChildren } from "preact";
import { isHttpUrl, isLinkableUrl } from "@solid-memo/domain/webId";
import { type LiveLink, namesItsHost } from "@solid-memo/markdown/links";
import { visibleControls } from "@solid-memo/markdown/parse";
import { isModuleStorage } from "./moduleStorage";
import { ExternalIcon } from "./icons";
import { useI18n } from "./i18n";

/**
 * A URL shown to the user is always clickable — provided it is safe to
 * follow. URLs mostly come from pod data, so anything but http(s)/mailto
 * renders as plain text instead of a link, as does one with a user name or
 * password before its host, which would hide the host it leads to, and a
 * mailto: one with a query or fragment, which would fill in the mail. With
 * no text of its own, it reads its address with the hidden characters
 * shown as markers (visibleControls); a web address that does not name
 * the host it opens as the URL parser reads it (namesItsHost), such as one
 * with a look-alike slash or an international host, reads as the parser
 * has it instead, punycode kept, so the text names the host the link
 * opens. Either kind links to its address as the parser has it, the one
 * that was checked, never to the text as written: a browser resolves an
 * `https:` address without `//` against the page's own, so as written it
 * could lead elsewhere than the host the check and the text name. A web
 * link opens in a new tab, as it points outside the app, and says so,
 * seen and heard, so nobody is left wondering why Back does nothing; a
 * mailto: link opens the mail app and no tab at all. A WebLink hands
 * over its address as liveLink checked and parsed it, so it is neither
 * checked nor parsed again here.
 */
export function ExternalLink({
  url,
  class: className,
  title,
  dir,
  children,
}: {
  /** The address, or a web link already checked and parsed: http(s), with no user name or password (WebLink). */
  url: string | LiveLink;
  class?: string;
  title?: string;
  /** The link's own direction, isolating it from the text around it: left to right, or that of its first letter ("auto"). */
  dir?: "ltr" | "auto";
  /** Link text; defaults to the URL itself, its hidden characters shown, or as the parser has it when that names another host (shownAddress). */
  children?: ComponentChildren;
}) {
  const { t } = useI18n();
  if (typeof url === "string" && isModuleStorage(url)) {
    return (
      <span class={className} dir={dir}>
        {children ?? "Connected storage"}
      </span>
    );
  }
  if (typeof url === "string" && !isLinkableUrl(url)) {
    return (
      <span class={className} dir={dir}>
        {children ?? visibleControls(url)}
      </span>
    );
  }
  if (typeof url === "string" && !isHttpUrl(url)) {
    return (
      <a class={className} href={new URL(url).href} title={title} dir={dir}>
        {children ?? visibleControls(url)}
      </a>
    );
  }
  const [written, href] = typeof url === "string" ? [url, new URL(url).href] : [url.href, url.href];
  return (
    <a
      class={className}
      href={href}
      title={title}
      dir={dir}
      target="_blank"
      rel="noopener noreferrer"
    >
      {children ?? shownAddress(written, href)}
      <ExternalIcon />
      <span class="visually-hidden"> {t("common.opensInNewTab")}</span>
    </a>
  );
}

/**
 * A web address as its link reads it: as written, its hidden characters
 * shown, when it names the host it opens as the URL parser reads it;
 * otherwise as the parser has it (`href`, punycode kept), the address
 * the link opens, so its text cannot name another host than that one.
 */
function shownAddress(written: string, href: string): string {
  return namesItsHost(written, new URL(href).host) ? visibleControls(written) : href;
}
