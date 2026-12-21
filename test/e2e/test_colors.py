#!/usr/bin/env python3
# This Source Code Form is subject to the terms of the Mozilla Public
# License, v. 2.0. If a copy of the MPL was not distributed with this
# file, You can obtain one at https://mozilla.org/MPL/2.0/.
"""Colors in the folder pane, message list, message header, compose and message windows; light and dark themes;
no frame without colors when folders change; disabling, enabling and restarting.

Usage: [TB_ARGS=-headless] python3 test/e2e/test_colors.py [marionette port]
"""
import json, os, subprocess, sys

sys.path.insert(0, os.path.dirname(os.path.abspath(__file__)))
from lib import ADDON_ID, bg, check, finish, script, start, stop, wait_for, xpi  # noqa: E402

PORT = int(sys.argv[1]) if len(sys.argv) > 1 else 2871
ROOT = os.path.abspath(os.path.join(os.path.dirname(__file__), "..", ".."))
LIGHT_THEME = "thunderbird-compact-light@mozilla.org"
DARK_THEME = "thunderbird-compact-dark@mozilla.org"


def palette():
    """The palette, from the add-on's source, so the test can't drift from it."""
    code = "const { PALETTE } = await import('./addon/shared/palette.js'); console.log(JSON.stringify(PALETTE))"
    out = subprocess.run(["node", "--input-type=module", "-e", code], cwd=ROOT, check=True, capture_output=True,
                         text=True)
    return json.loads(out.stdout)


def rgb(hex_color):
    r, g, b = (int(hex_color[i:i + 2], 16) for i in (1, 3, 5))
    return f"rgb({r}, {g}, {b})"


def in3(m, body, arg=None):
    return script(m, "in-3pane.js", body, arg)


def use_theme(m, theme_id):
    m.js("""const { AddonManager } = ChromeUtils.importESModule("resource://gre/modules/AddonManager.sys.mjs");
            await (await AddonManager.getAddonByID(arguments[0])).enable();
            await new Promise(r => setTimeout(r, 500));""", [theme_id])


def set_addon_enabled(m, enabled):
    m.js("""const { AddonManager } = ChromeUtils.importESModule("resource://gre/modules/AddonManager.sys.mjs");
            const addon = await AddonManager.getAddonByID(arguments[0]);
            await (arguments[1] ? addon.enable() : addon.disable());
            await new Promise(r => setTimeout(r, 1000));""", [ADDON_ID, enabled])


SHOW_FOLDER = """
  a3.folderPane.activeModes = arg.uri ? ["all"] : ["smart", "all"];
  await wait(300);
  const folder = arg.uri
    ? MailServices.folderLookup.getFolderForURL(arg.uri)
    : SmartMailboxUtils.getSmartMailbox().getSmartFolder("Inbox");
  a3.displayFolder(folder);
  if (a3.gFolder != folder) {
    throw new Error("not displayed: " + folder.URI);
  }
  Services.prefs.setIntPref("mail.threadpane.listview", arg.table ? 1 : 0);
  a3.threadPane.updateThreadView();
  a3.threadTree.selectedIndex = -1;
  await wait(500);
"""

# Colors of folder rows and message rows by account. Hovered and selected rows keep Thunderbird's colors.
PANE_COLORS = """
  const rows = {};
  for (const row of a3.document.querySelectorAll("#folderTree li[data-server-key]:not(.selected)")) {
    (rows[row.dataset.accountId ?? "none"] ??= new Set()).add(JSON.stringify(style(row.querySelector(".container"))));
  }
  const messages = {};
  for (const row of a3.threadTree.querySelectorAll("tr[data-properties]:not(.selected)")) {
    const target = row.querySelector(".card-container") ?? row;
    (messages[row.dataset.accountId ?? "none"] ??= new Set()).add(JSON.stringify(style(target)));
  }
  const plain = sets => Object.fromEntries(Object.entries(sets).map(([k, v]) => [k, [...v].map(s => JSON.parse(s))]));
  return { folders: plain(rows), messages: plain(messages) };
"""


# Every colored surface: folder rows, message rows (or cards), the message header. With `mark`, the attribute is first
# put back by hand, to show that the style sheet is gone and not only the attributes.
SURFACES = """
  const elements = [
    ...a3.document.querySelectorAll("#folderTree li[data-server-key]:not(.selected)"),
    ...a3.threadTree.querySelectorAll("tr[data-properties]:not(.selected)"),
  ];
  const about = a3.messageBrowser.contentWindow;
  const markers = a3.document.querySelectorAll("[data-account-id]").length
    + ("accountId" in about.document.documentElement.dataset ? 1 : 0);
  const styles = [];
  for (const element of [...elements, about.document.documentElement]) {
    if (arg.mark) {
      element.dataset.accountId = arg.mark;
    }
    const target = element.querySelector(":scope > .container, .card-container") ?? element;
    styles.push(style(element == about.document.documentElement ? about.document.getElementById("messageHeader")
                                                                 : target));
    if (arg.mark) {
      delete element.dataset.accountId;
    }
  }
  return { markers, styles };
"""


def expect_no_styles(m, pal, when):
    colors = {rgb(c[mode][key]) for c in pal.values() for mode in ("light", "dark") for key in ("bg", "fg")}
    plain = in3(m, SURFACES, {})
    check(plain["markers"] == 0, f"{when}: no element has data-account-id", plain["markers"])
    used = [s for s in plain["styles"] if s["bg"] in colors]
    check(not used, f"{when}: no folder row, message row or header has a palette color", used[:3])
    marked = in3(m, SURFACES, {"mark": "account1"})
    used = [s for s in marked["styles"] if s["bg"] in colors]
    check(not used, f"{when}: the style sheet is gone (rows marked by hand stay plain)", used[:3])
    compose = script(m, "windows.js", "state", "msgcompose")
    if compose:
        check(compose["accountId"] is None and compose["bg"] not in colors,
              f"{when}: the compose window has no marker and no color", compose)


def expect_colors(found, accounts, pal, mode, what):
    for account_id, color in accounts.items():
        want = {"bg": rgb(pal[color][mode]["bg"]), "fg": rgb(pal[color][mode]["fg"])}
        got = found.get(account_id)
        check(got == [want], f"{what}: {account_id} is {color} ({mode})", got)


def main():
    m, profile = start(PORT, "colors")
    pal = palette()
    seeded = script(m, "seed-accounts.js", [
        {"name": "Work", "email": "me@work.example", "messages": 5},
        {"name": "Home", "email": "me@home.example", "messages": 5},
        {"name": "Plain", "email": "me@plain.example", "messages": 2},
    ])
    work, home, plain = seeded
    # Not temporary: the restart at the end checks how the add-on starts with Thunderbird.
    m.send("Addon:Install", {"path": xpi(), "temporary": False})
    bg(m, "return 1")
    colors = {work["accountId"]: "yellow", home["accountId"]: "blue"}
    bg(m, "await browser.storage.local.set({colors: arg})", colors)

    # --- Panes, light and dark -------------------------------------------------------------------------------
    for theme_id, mode in ((LIGHT_THEME, "light"), (DARK_THEME, "dark")):
        use_theme(m, theme_id)
        for table in (False, True):
            layout = "table" if table else "cards"
            in3(m, SHOW_FOLDER, {"uri": work["inbox"], "table": table})
            found = in3(m, PANE_COLORS)
            expect_colors(found["folders"], colors, pal, mode, "folder pane")
            palette_bgs = {rgb(c[mode]["bg"]) for c in pal.values()}
            plain_bgs = {row["bg"] for row in found["folders"].get(plain["accountId"], [])}
            check(plain_bgs and not plain_bgs & palette_bgs, "folder pane: an account without a color keeps its look",
                  plain_bgs)
            expect_colors(found["messages"], {work["accountId"]: "yellow"}, pal, mode, f"message list, {layout}")

            in3(m, SHOW_FOLDER, {"table": table})
            found = in3(m, PANE_COLORS)
            expect_colors(found["messages"], colors, pal, mode, f"unified inbox, {layout}")

        header = in3(m, SHOW_FOLDER + """
          a3.threadTree.selectedIndex = 0;
          await wait(800);
          const about = a3.messageBrowser.contentWindow;
          const header = about.document.getElementById("messageHeader");
          return [about.document.documentElement.dataset.accountId, style(header)];
        """, {"uri": home["inbox"], "table": True})
        check(header == [home["accountId"], {"bg": rgb(pal["blue"][mode]["bg"]), "fg": rgb(pal["blue"][mode]["fg"])}],
              f"message header is blue ({mode})", header)

    # --- Tags: a dot before the subject (table), a stripe on the card (cards) --------------------------------
    tag_color = in3(m, """
      const folder = MailServices.folderLookup.getFolderForURL(arg.inbox);
      const [first] = [...folder.messages];
      folder.addKeywordsToMessages([first], "$label1");
      return MailServices.tags.getColorForKey("$label1");
    """, {"inbox": work["inbox"]})
    tag_rgb = rgb(tag_color.lower())
    for mode_theme in (LIGHT_THEME, DARK_THEME):
        use_theme(m, mode_theme)
        marks = in3(m, SHOW_FOLDER + """
          const rows = [...a3.threadTree.querySelectorAll("tr[data-properties]")];
          const dots = rows.map(row => {
            const line = row.querySelector(".subject-line");
            return [row.dataset.properties.split(" ").includes("tagged"),
                    a3.getComputedStyle(line, "::before").backgroundColor];
          });
          return dots;
        """, {"uri": work["inbox"], "table": True})
        tagged = [bg_ for is_tagged, bg_ in marks if is_tagged]
        untagged = {bg_ for is_tagged, bg_ in marks if not is_tagged}
        check(tagged == [tag_rgb], f"table: the tagged message has a dot in the tag color ({mode_theme})", marks)
        check(tag_rgb not in untagged, f"table: untagged messages have no dot ({mode_theme})", untagged)
        stripes = in3(m, SHOW_FOLDER + """
          return [...a3.threadTree.querySelectorAll("tr[data-properties]")].map(row =>
            [row.dataset.properties.split(" ").includes("tagged"),
             (s => `${s.borderInlineStartWidth} ${s.borderInlineStartColor}`)(
               a3.getComputedStyle(row.querySelector(".card-container")))]);
        """, {"uri": work["inbox"], "table": False})
        check(all((border == f"6px {tag_rgb}") == is_tagged for is_tagged, border in stripes),
              f"cards: only the tagged card has a stripe in the tag color ({mode_theme})", stripes)

    # --- Compose and message windows -------------------------------------------------------------------------
    def window_state(kind):
        return script(m, "windows.js", "state", kind)

    def expect_window(kind, account_id, color, what):
        want = {"accountId": account_id, "bg": rgb(color)}
        try:
            wait_for(lambda: window_state(kind) == want, what=what)
        except AssertionError:
            pass
        check(window_state(kind) == want, what, window_state(kind))

    use_theme(m, LIGHT_THEME)
    yellow, blue = pal["yellow"]["light"]["bg"], pal["blue"]["light"]["bg"]
    script(m, "windows.js", "compose", work["identityId"])
    expect_window("msgcompose", work["accountId"], yellow, "compose window has the account's color")
    script(m, "windows.js", "identity", home["identityId"])
    expect_window("msgcompose", home["accountId"], blue, "compose window follows a change of the identity")
    use_theme(m, DARK_THEME)
    expect_window("msgcompose", home["accountId"], pal["blue"]["dark"]["bg"],
                  "compose window follows a switch to a dark theme")
    use_theme(m, LIGHT_THEME)
    expect_window("msgcompose", home["accountId"], blue, "compose window follows a switch back to a light theme")
    bg(m, "await browser.storage.local.set({colors: arg})", {work["accountId"]: "yellow"})
    wait_for(lambda: window_state("msgcompose")["bg"] != rgb(blue), what="color to go")
    check(window_state("msgcompose")["bg"] not in {rgb(c["light"]["bg"]) for c in pal.values()},
          "compose window keeps Thunderbird's look when its account loses its color", window_state("msgcompose"))
    bg(m, "await browser.storage.local.set({colors: arg})", colors)
    expect_window("msgcompose", home["accountId"], blue, "and gets it back in the light variant")
    script(m, "windows.js", "close", "msgcompose")

    script(m, "windows.js", "message", work["inbox"])
    expect_window("mail:messageWindow", work["accountId"], yellow, "message window has the account's color")
    script(m, "windows.js", "close", "mail:messageWindow")

    # --- Sheets that would load files are refused, and the current one stays ------------------------------------
    before = in3(m, PANE_COLORS)
    for css in ['@import "https://example.com/x.css";', '#folderTree { background: url("https://example.com/x.png") }',
                '#folderTree { background-image: image-set("https://example.com/x.png" 1x) }',
                '#folderTree { background: u\\72l("https://example.com/x.png") }']:
        error = bg(m, "try { await browser.uiStyles.setStyleSheet(arg); return null } catch (e) { return e.message }",
                   css)
        check(error and "must not use" in error, f"refused: {css[:40]}", error)
    check(in3(m, PANE_COLORS) == before, "after a refused sheet, the colors stay")

    # --- The two Experiments are independent -----------------------------------------------------------------
    bg(m, "await browser.dataAccountId.setEnabled(false)")
    off = in3(m, SURFACES, {})
    check(off["markers"] == 0, "dataAccountId off: no element has data-account-id", off["markers"])
    # Only the attributes come back, without a call to uiStyles: so the style sheet stayed. Rows fade, so wait.
    bg(m, "await browser.dataAccountId.setEnabled(true)")
    try:
        wait_for(lambda: in3(m, PANE_COLORS) == before, what="colors")
    except AssertionError:
        pass
    check(in3(m, PANE_COLORS) == before, "dataAccountId on again: the style sheet stayed, the colors are back",
          in3(m, PANE_COLORS))

    # --- No frame without colors -----------------------------------------------------------------------------
    unmarked = in3(m, """
      const missing = () => [...a3.document.querySelectorAll("#folderTree li[data-server-key]")]
        .filter(row => row.dataset.accountId === undefined && row.dataset.serverKey != "server1"
                && !row.closest("[data-mode='smart']")).length;
      const root = MailServices.folderLookup.getFolderForURL(arg.inbox).rootFolder;
      const results = [];
      root.createSubfolder("Projects", null);
      await nextFrame();
      results.push(missing());
      const projects = root.getChildNamed("Projects");
      projects.rename("Renamed", null);
      await nextFrame();
      results.push(missing());
      a3.displayFolder(MailServices.folderLookup.getFolderForURL(arg.inbox));
      await nextFrame();
      results.push(a3.threadTree.querySelectorAll("tr[data-properties]:not([data-account-id])").length);
      return results;
    """, {"inbox": work["inbox"]})
    check(unmarked == [0, 0, 0], "new, renamed and displayed rows have their marker in the first frame", unmarked)

    # --- Disable, enable, restart ----------------------------------------------------------------------------
    # With a message shown and a compose window open, so that every kind of style is in use. The compose window above
    # was closed: with the theme API, that made Thunderbird keep this one's colors after disabling.
    in3(m, SHOW_FOLDER + "a3.threadTree.selectedIndex = 1; await wait(800);", {"uri": work["inbox"], "table": True})
    script(m, "windows.js", "compose", work["identityId"])
    expect_window("msgcompose", work["accountId"], yellow, "compose window is colored before disabling")
    set_addon_enabled(m, False)
    expect_no_styles(m, pal, "after disabling")
    for table in (False, True):
        in3(m, SHOW_FOLDER, {"uri": work["inbox"], "table": table})
        expect_no_styles(m, pal, f"after disabling, {'table' if table else 'cards'}")
    script(m, "windows.js", "close", "msgcompose")
    set_addon_enabled(m, True)
    bg(m, "return 1")
    found = wait_for(
        lambda: in3(m, SHOW_FOLDER + PANE_COLORS, {"uri": work["inbox"]})["folders"].get(work["accountId"]),
        what="colors after enabling")
    check(found == [{"bg": rgb(yellow), "fg": rgb(pal["yellow"]["light"]["fg"])}], "enabling brings the colors back",
          found)

    stop(m, PORT)
    m, _ = start(PORT, "colors", fresh=False)
    # Rows may fade in after a restart: wait for the final color, not only for some color.
    want = [{"bg": rgb(blue), "fg": rgb(pal["blue"]["light"]["fg"])}]
    restarted = lambda: in3(m, PANE_COLORS)["folders"].get(home["accountId"])
    try:
        wait_for(lambda: restarted() == want, timeout=30, what="colors after restart")
    except AssertionError:
        pass
    check(restarted() == want, "colors are there after a restart", restarted())
    stop(m, PORT)
    finish()


if __name__ == "__main__":
    main()
