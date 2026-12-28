# SPDX-FileCopyrightText: 2026 Anton Wiklund and Solid Memo contributors
#
# SPDX-License-Identifier: MIT

# The Community Solid Server 7 with Access Control Policies, for the
# end-to-end tests (docs/testing.md): css-7's image, the same release, run
# with acp-e2e.json, its default configuration with ACP in place of Web
# Access Control. Renovate keeps it on 7 and on css-7's release
# (renovate.json5).
FROM solidproject/community-server:7.3.1@sha256:93a1c84f40c8e6091cf4a845f9ed1929db95b416783530c9c0ac86f998f8ea84
COPY acp-e2e.json /community-server/config/acp-e2e.json
