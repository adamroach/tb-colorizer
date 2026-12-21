# Releasing on GitHub

Push and publish only when the maintainer asks. Repository: github.com/adamroach/tb-colorizer (private, named in the
manifest).

1. Raise `version` in `addon/manifest.json` (only place it is set). Thunderbird won't take a new file with the same
   version as an update.
2. `make test` on a clean, committed tree; all must pass.
3. `make build` → `dist/colorizer-<version>-tb.xpi`. The build replaces the file rather than overwriting it, as a
   running Thunderbird that showed the old one's icon would otherwise call the new one corrupt.
4. Commit, then `git tag -a v<version> -m "Version <version>"` and `git push origin main v<version>`.
5. `gh release create v<version> dist/colorizer-<version>-tb.xpi -R adamroach/tb-colorizer --title "<version>"
   --notes-file <notes> --verify-tag`.

Release notes are for users: requirements, how to install (Install Add-on From File, then the options to pick
colors), why Thunderbird warns about full access (two Experiments), what changed, and what isn't tested. tbird-mcp's
v0.1.0 is the model: `gh release view v0.1.0 -R adamroach/tbird-mcp`.

The XPI is unsigned; Thunderbird installs that from a file. ATN signs its own copy (see submission-review.md and
`../submission/`).

Released: v0.1.0 (2026-12-20).
