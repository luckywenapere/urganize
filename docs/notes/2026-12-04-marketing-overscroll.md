# The marketing site no longer bounces away from its header (2026-12-04)

Issue #1539. The marketing header is fixed to the top, so pulling the page
down past the top (mouse, trackpad or touch overscroll) slid the page away
from it and showed an empty dark band under the header.

`apps/homepage/app/globals.css` now sets `overscroll-behavior-y: none` on
`html` and `body`. It is a gesture rule, not an overflow property, so it
does not break `position: sticky` the way `overflow` on `html` does. Cost:
phones lose pull-to-refresh on the marketing site.

The fix merged as 4961654 without `[deploy]`, so this note's commit is the
one that carries `[deploy]` and puts it live.
