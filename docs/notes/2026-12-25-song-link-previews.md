# What a shared song link shows (2026-12-25, v1.339.0, #1845)

A shared release link (`/<artist>/<song>`) or buy link (`/buy/<token>`) shows the
song's cover, its name, the artist and Play (Pre-save before release day). Before
this it showed Urganize's own advert. Mock: `docs/mocks/link-previews/`.

- **Words:** `lib/link-preview.ts` and `lib/link-preview-pages.ts` (pure).
- **Picture:** `lib/link-preview-card.tsx`, drawn by `lib/link-preview-server.tsx`,
  served at `/m/<artist>/<song>/card` and `/buy/<token>/card`. Nothing is stored.

## Traps

- A page that sets only `title` and `description` inherits the root layout's whole
  `openGraph` and `twitter` blocks, our advert included. Set both, complete.
- The picture is a JPEG under 300 KB, held by a test: chat apps skip heavy ones.
- `?v=` changes with the words or the cover file, because apps keep a picture for
  as long as its address stays the same. An already-shared chat keeps the old one.
- A new picture route needs its line in `outputFileTracingIncludes`, or it is
  deployed without its fonts. A test holds the two here.
- A cover that cannot be read draws the green no-cover card and is not cached. Nor is
  any picture whose `?v=` differs from what the page wrote: a failed read looks like no cover.
- The buy page uses the project's cover, as the page itself does, not the rollout's.

## Not done

- Artist pages (#1832): photo, name, and stacked covers when there is no photo. Drawn
  in the mock; build it with those pages.
- DM Sans has no letters with dots below (Ọ, Ẹ, Ṣ), so those come out in a thinner
  borrowed font on every picture we draw.
