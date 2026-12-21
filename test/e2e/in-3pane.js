// Chrome-context: runs arguments[0] (an async function body) with `win`, `a3` (about:3pane of the current tab),
// `wait(ms)`, `nextFrame()`, `style(element)` and `arg` = arguments[1]. Returns its result.
const [body, arg] = arguments;
const { MailServices } = ChromeUtils.importESModule("resource:///modules/MailServices.sys.mjs");
const { SmartMailboxUtils } = ChromeUtils.importESModule("resource:///modules/SmartMailboxUtils.sys.mjs");
const win = Services.wm.getMostRecentWindow("mail:3pane");
const a3 = win.document.getElementById("tabmail").currentAbout3Pane;
const wait = ms => new Promise(resolve => win.setTimeout(resolve, ms));
const nextFrame = () => new Promise(resolve => a3.requestAnimationFrame(() => resolve()));
const style = element => {
  const s = element.ownerDocument.defaultView.getComputedStyle(element);
  return { bg: s.backgroundColor, fg: s.color };
};
const fn = new (Object.getPrototypeOf(async function () {}).constructor)(
  "win", "a3", "wait", "nextFrame", "style", "arg", "MailServices", "SmartMailboxUtils", body
);
return fn(win, a3, wait, nextFrame, style, arg, MailServices, SmartMailboxUtils);
