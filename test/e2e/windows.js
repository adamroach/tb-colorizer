// Chrome-context helpers for compose and message windows. arguments[0] = action, arguments[1] = argument.
//   "compose" (identity key): opens a compose window.
//   "identity" (identity key): picks another identity in the open compose window.
//   "message" (folder URI): opens the folder's first message in a message window.
//   "state" (window type): {accountId, bg} of the root and the toolbox of the most recent window of that type, or null.
//   "close" (window type): closes all windows of that type.
const [action, arg] = arguments;
const { MailServices } = ChromeUtils.importESModule("resource:///modules/MailServices.sys.mjs");
const { MailUtils } = ChromeUtils.importESModule("resource:///modules/MailUtils.sys.mjs");
const wait = ms => new Promise(resolve => setTimeout(resolve, ms));
const TOOLBOX = { msgcompose: "compose-toolbox", "mail:messageWindow": "mail-toolbox" };
switch (action) {
  case "compose": {
    const params = Cc["@mozilla.org/messengercompose/composeparams;1"].createInstance(Ci.nsIMsgComposeParams);
    params.composeFields = Cc["@mozilla.org/messengercompose/composefields;1"].createInstance(Ci.nsIMsgCompFields);
    params.identity = MailServices.accounts.getIdentity(arg);
    params.type = Ci.nsIMsgCompType.New;
    params.format = Ci.nsIMsgCompFormat.Default;
    MailServices.compose.OpenComposeWindowWithParams(null, params);
    return null;
  }
  case "identity": {
    const win = Services.wm.getMostRecentWindow("msgcompose");
    const menu = win.document.getElementById("msgIdentity");
    menu.selectedItem = [...menu.menupopup.children].find(item => item.getAttribute("identitykey") == arg);
    win.LoadIdentity(false);
    return null;
  }
  case "message": {
    const [first] = [...MailServices.folderLookup.getFolderForURL(arg).messages];
    MailUtils.openMessageInNewWindow(first);
    return null;
  }
  case "state": {
    const win = Services.wm.getMostRecentWindow(arg);
    const toolbox = win?.document.getElementById(TOOLBOX[arg]);
    if (!toolbox || win.document.readyState != "complete") {
      return null;
    }
    return { accountId: win.document.documentElement.dataset.accountId ?? null,
             bg: win.getComputedStyle(toolbox).backgroundColor };
  }
  case "close":
    for (const win of Services.wm.getEnumerator(arg)) {
      win.close();
    }
    await wait(500);
    return null;
}
throw new Error("unknown action " + action);
