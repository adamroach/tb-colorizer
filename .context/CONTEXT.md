High-level introduction to the project; details are in separate files here. Keep all of them current, terse, minimal.

Project: Manifest V3 MailExtension "Colorizer" (id colorizer@roach.at). The user gives accounts one of 16 colors; the
account's folder rows, message rows, message header, compose and message windows then show in it, following the light
or dark theme. Layout and conventions follow ../tbird-mcp and ../tb-archive-this.

* [architecture.md](architecture.md) - Modules, how colors get applied, decisions, Thunderbird quirks
* [testing.md](testing.md) - Unit, end-to-end and performance tests, screenshots; driving a throwaway Thunderbird
* [submission-review.md](submission-review.md) - How to review the add-on with two agents before submitting it to ATN
* [releasing.md](releasing.md) - Version, tests, tag and GitHub release with the XPI
* [../docs/uiStyles.md](../docs/uiStyles.md) - The case for a built-in API instead of the Experiment. Update it with
  the code

`../submission/` has the listing and the notes to the reviewer; `../PRIVACY.md` goes there too. No comparison with
"Account Colors" (Adam's decision).

Status: first version, December 2026; tested on TB 148.0.1 (macOS, headless). Not reviewed or submitted yet. No git
commits yet.
