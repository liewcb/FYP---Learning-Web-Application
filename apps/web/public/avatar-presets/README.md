# Athenix preset avatars

30 profile pictures in the Athenix palette (navy #1F2A44, midnight #131B2F, ivory #EDE6D6, gold #F2B544):

- **01–24 people**: six skin tones (four avatars each); women, men and gender-neutral looks; hijab, Sikh turban, songkok, bindi, glasses, beards, older adults, a hearing aid, and hair types from straight to afro, braids and locs.
- **25–30 Athenix owls**: the logo mark as a mascot, for people who would rather not use a face.

Athenix touches: the logo's crescent moon in every avatar, the owl-ear hood on 07 (drawn from the logo's outline), round "owl-eye" glasses, and gold accents.

## Files

| Folder | What |
| --- | --- |
| `svg/` | Source files, 256×256 viewBox, each with a `<title>` |
| `png/256/` | 256 px, the same size the app stores (`avatarRules.pixels`) |
| `png/512/` | 512 px for retina or large previews |
| `manifest.json` | `id`, `file`, `alt` text, `tags`, `kind` (person / owl) |
| `source/gen.py` | Generator; run `python3 gen.py out` to rebuild after changing colours or adding avatars |

## Fitting into the app

Each avatar is a full-bleed square, and the face sits inside the centre circle. So it works with both `.chat-avatar` (circle) and `.profile-avatar` (22 px rounded square), and with `object-fit: cover`.

Suggested place: `apps/web/public/avatar-presets/`. Avoid `public/avatars/`, which shares its path with the `app/avatars/[owner]/[file]` route.
