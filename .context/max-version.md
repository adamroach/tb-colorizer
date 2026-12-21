# strict_max_version

ATN requires `strict_max_version` for add-ons with Experiments (its own check, not the linter's; `make lint` runs it).
Thunderbird won't run the add-on above it, so raise it before each release and whenever nightly moves on.

1. Nightly's version: the `thunderbird-<N>.0a1.en-US.mac.dmg` name in
   https://archive.mozilla.org/pub/thunderbird/nightly/latest-comm-central/.
2. Download it to the scratchpad; `hdiutil attach -nobrowse -readonly -mountpoint <dir> <dmg>`, copy out
   `Thunderbird Daily.app`, detach.
3. `make test-e2e TB="<copy>/Thunderbird Daily.app/Contents/MacOS/thunderbird"`; all must pass. Otherwise fix, or
   keep the old maximum.
4. Pick `<N>.*` if https://addons.thunderbird.net/en-US/thunderbird/pages/appversions/ lists it (Thunderbird's list);
   otherwise the highest `<M>.*` it lists. ATN accepts only versions on that list; `make lint` can't check that.
5. Set it in `addon/manifest.json` under `browser_specific_settings.gecko`; `make lint`; add nightly to "tested
   with" in README.md and `../submission/reviewer-notes.md`.

Current: `164.*` (nightly 164.0a1, 2026-12-21).
