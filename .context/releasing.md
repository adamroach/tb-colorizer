# Releasing on GitHub

Push and publish only when the maintainer asks. Repository: github.com/adamroach/tb-colorizer (named in the
manifest).

1. Raise `version` in `addon/manifest.json` (only place it is set). Thunderbird won't take a new file with the same
   version as an update.
2. Raise `strict_max_version` to nightly's, after testing on it: [max-version.md](max-version.md).
3. `make test` on a clean, committed tree; all must pass.
4. `make build` → `dist/colorizer-<version>-tb.xpi`. The build replaces the file rather than overwriting it, as a
   running Thunderbird that showed the old one's icon would otherwise call the new one corrupt.
5. Commit, then `git tag -a v<version> -m "Version <version>"` and `git push origin main v<version>`.
6. `gh release create v<version> dist/colorizer-<version>-tb.xpi -R adamroach/tb-colorizer --title "<version>"
   --notes-file <notes> --verify-tag`.

Release notes are for users, short, in this order (v0.1.0 is the model: `gh release view v0.1.0`):
1. "Requires Thunderbird 148 to <max> (`strict_max_version`)." (first release: "First release." before it).
2. **Install:** download the XPI below; Add-ons and Themes → gear menu → Install Add-on From File…; then the
   add-on's Options to pick colors; link to the README.
3. Why Thunderbird warns about full access: every add-on with an Experiment gets that warning; what the two
   Experiments do (a style sheet; marking which account a row belongs to); reads no mail, no network connections.
4. **What's in it** (first release) or **What's new**: a few bullets.
5. Tested versions and platforms; what isn't tested (Windows, Linux, IMAP so far).

The XPI is unsigned; Thunderbird installs that from a file. ATN signs its own copy (see submission-review.md and
`../submission/`).

Released: v0.1.0 (2026-12-20), v0.1.1, v0.1.2 (2026-12-21).
