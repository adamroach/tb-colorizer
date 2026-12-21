# Colorizer for Thunderbird

Give each account a color, and see it everywhere: in the folder pane, the message list (also in the Unified Inbox), the
message header, and in compose and message windows. Pick from 16 colors; that's the only setting. The colors follow
Thunderbird's light or dark theme.

## Use
1. Install the add-on.
2. Open its options (Add-ons and Themes → Colorizer → Options) and pick a color for each account you want to color.

Changes apply at once. Accounts without a color keep Thunderbird's look. Selected rows keep Thunderbird's selection
colors.

## What it does and doesn't do
- Folder pane: each colored account's rows, from the account down to every folder.
- Message list: every message of a colored account, as cards or as a table, in its own folders and in unified views
  and saved searches.
- Tags: tagged messages of a colored account show the tag's color as a dot before the subject (table) or a stripe on
  the card's edge (cards).
- Message header: tinted with the account of the message shown.
- Compose windows: toolbar and header block in the color of the identity's account, also after changing the identity.
- Message windows: toolbar in the color of the message's account.
- It reads no mail and changes none. It never goes through the messages of a folder, so it costs the same for a folder
  with 20 or 20,000 messages.

## Permissions
Thunderbird warns that the add-on has full access, because it contains two Experiments: no WebExtension API can color
the folder pane, the message list or the message header. One Experiment only adds a style sheet
([docs/uiStyles.md](docs/uiStyles.md)), the other only marks which account a row belongs to
([docs/dataAccountId.md](docs/dataAccountId.md)). The other permissions: accounts (names, for the options) and storage
(the colors).

## Privacy
Colorizer collects nothing and makes no network connections. See [PRIVACY.md](PRIVACY.md).

## Development
`make` lists the commands. `make test-unit` needs Node 22; `make test-e2e` drives a throwaway Thunderbird with
Marionette (python3, no packages). `make build` writes `dist/colorizer-<version>-tb.xpi`; it only zips `addon/`.
Tested with Thunderbird 148.0.1, 153.9.0 ESR, 162.0 and 164.0a1 (nightly) on macOS. Not tested yet: Windows, Linux,
IMAP accounts.

## License
[Mozilla Public License 2.0](LICENSE)
