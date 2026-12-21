# Listing on addons.thunderbird.net

**Name:** Colorizer

**Summary (250 characters at most):** Give each account a color and see it everywhere: folder pane, message list
(also unified), message header, compose and message windows. 16 colors, one setting, light and dark themes.

**Description:**
Colorizer shows at a glance which account a folder, a message or a draft belongs to.

Pick one of 16 colors for an account in the options. That account then appears in it everywhere:
- in the folder pane, from the account down to every folder;
- in the message list, as cards or as a table, also in the Unified Inbox and saved searches;
- in the header of the message you read;
- in compose windows, which follow when you change the identity, and in message windows.

The colors are chosen to be easy to read, and follow Thunderbird's light or dark theme. Selected messages keep
Thunderbird's selection colors.

Colorizer never goes through the messages of a folder, so large folders stay as fast as without it. It reads and
changes no mail, collects nothing and makes no network connections.

Why Thunderbird warns about full access: no WebExtension API can color the folder pane, the message list or the
message header, so Colorizer contains two small Experiments: one only adds a style sheet, the other only marks which
account a row belongs to.

**Categories:** Appearance; Message and News Reading

**License:** Mozilla Public License 2.0

**Privacy policy:** PRIVACY.md

**Screenshots** (`screenshots/`, taken by `test/e2e/screenshots.py`):
1. Light theme, message list as cards: three accounts in the Unified Inbox.
2. Light theme, message list as a table.
3. A compose window in the color of its account.
4. Dark theme, cards.
5. Dark theme, table.
6. A compose window in the dark theme.
7. The options: one color per account.
