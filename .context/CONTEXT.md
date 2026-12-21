High-level introduction to the project; details are in separate files here. Keep all of them current, terse, minimal.

Project: Manifest V3 MailExtension "Colorizer" (id colorizer@roach.at). The user gives accounts one of 16 colors; the
account's folder rows, message rows, message header, compose and message windows then show in it, following the light
or dark theme. Layout and conventions follow ../tbird-mcp and ../tb-archive-this.

* [architecture.md](architecture.md) - Modules, how colors get applied, decisions, Thunderbird quirks
* [testing.md](testing.md) - Unit, end-to-end and performance tests, screenshots; driving a throwaway Thunderbird
* [submission-review.md](submission-review.md) - How to review the add-on with two agents before submitting it to ATN
* [releasing.md](releasing.md) - Version, tests, tag and GitHub release with the XPI
* [idea-follow-account-color.md](idea-follow-account-color.md) - Future: a "follow account color" option, default on
  install (153+)
* [../docs/uiStyles.md](../docs/uiStyles.md), [../docs/dataAccountId.md](../docs/dataAccountId.md) - The case for
  built-in APIs instead of the two Experiments. Update them with the code

`../submission/` has the listing and the notes to the reviewer; `../PRIVACY.md` goes there too. No comparison with
"Account Colors" (the maintainer's decision).

Status (2026-12-20): first version; submission review done and fixed; tested on TB 148.0.1, 153.9.0 ESR, 162.0
(macOS, headless). Released v0.1.0 on GitHub; not submitted to ATN yet.
2026-12-21: account attributes split out of uiStyles into a separate Experiment, dataAccountId (unreleased).
Repo: github.com/adamroach/tb-colorizer.
