High-level introduction to the project; details are in separate files here. Keep all of them current, terse, minimal.

Project: Manifest V3 MailExtension "Colorizer" (id colorizer@roach.at). The user gives accounts one of 16 colors; the
account's folder rows, message rows, message header, compose and message windows then show in it, following the light
or dark theme.

Layout: `addon/` (what ships), `test/unit` (`node --test`), `test/e2e` (python3 + Marionette), `tools/build.mjs`
(zips addon/), `docs/` (one document per Experiment), `submission/` (ATN). No dependencies. MPL 2.0 header in each file;
at most 120 columns.

* [architecture.md](architecture.md) - Modules, how colors get applied, decisions, Thunderbird quirks
* [testing.md](testing.md) - Unit, end-to-end and performance tests, screenshots
* [marionette.md](marionette.md) - Driving a throwaway Thunderbird and the add-on's background; tools in marionette/
* [submission-review.md](submission-review.md) - How to review the add-on with two agents before submitting it to ATN
* [releasing.md](releasing.md) - Version, tests, tag and GitHub release with the XPI
* [max-version.md](max-version.md) - Testing on nightly and setting `strict_max_version` from it (ATN requires it)
* [idea-follow-account-color.md](idea-follow-account-color.md) - Future: a "follow account color" option, default on
  install (153+)
* [../docs/uiStyles.md](../docs/uiStyles.md), [../docs/dataAccountId.md](../docs/dataAccountId.md) - The case for
  built-in APIs instead of the two Experiments. Update them with the code

`../submission/` has the listing and the notes to the reviewer; `../PRIVACY.md` goes there too. No comparison with
"Account Colors" (the maintainer's decision).

Status (2026-12-20): first version; submission review done and fixed; tested on TB 148.0.1, 153.9.0 ESR, 162.0
(macOS, headless). Released v0.1.0 on GitHub; not submitted to ATN yet.
2026-12-21: account attributes split out of uiStyles into a separate Experiment, dataAccountId; released v0.1.1.
Tested on nightly 164.0a1; `strict_max_version` 164.*; `make lint` runs ATN's checks; released v0.1.2.
Repo: github.com/adamroach/tb-colorizer.
