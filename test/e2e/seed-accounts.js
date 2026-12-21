// Chrome-context: adds local ("none") accounts, each with an identity, an Inbox and messages.
// arguments[0] = [{name, email, messages}], where messages is a number of generated messages, or a list of
// {from, subject, body, hoursAgo, tags, read}, where tags are keys such as "$label1"; messages are new unless read.
// Returns [{accountId, identityId, inbox}].
const { MailServices } = ChromeUtils.importESModule("resource:///modules/MailServices.sys.mjs");
const result = [];
for (const { name, email, messages } of arguments[0]) {
  const server = MailServices.accounts.createIncomingServer("nobody", name, "none");
  server.prettyName = name;
  const account = MailServices.accounts.createAccount();
  account.incomingServer = server;
  const identity = MailServices.accounts.createIdentity();
  identity.email = email;
  identity.fullName = name;
  account.addIdentity(identity);
  const root = server.rootFolder.QueryInterface(Ci.nsIMsgLocalMailFolder);
  const inbox = (root.getChildNamed("Inbox") ?? root.createLocalSubfolder("Inbox")).QueryInterface(
    Ci.nsIMsgLocalMailFolder
  );
  inbox.setFlag(Ci.nsMsgFolderFlags.Inbox);
  const tagged = [];
  const read = [];
  const list = Array.isArray(messages)
    ? messages
    : Array.from({ length: messages }, (_, i) => ({
        from: `Sender ${i} <s${i}@example.com>`,
        subject: `${name} message ${i}`,
        body: `Body ${i}`,
        date: new Date(Date.UTC(2024, 0, 1, 0, i)),
      }));
  list.forEach(({ from, subject, body, date, hoursAgo, tags, read: isRead }, i) => {
    date ??= new Date(Date.now() - hoursAgo * 3600 * 1000);
    if (tags) {
      tagged.push([`${i}.${email}`, tags.join(" ")]);
    }
    if (isRead) {
      read.push(`${i}.${email}`);
    }
    inbox.addMessage(
      `From: ${from}\r\nTo: ${name} <${email}>\r\nSubject: ${subject}\r\nMessage-ID: <${i}.${email}>\r\n` +
        `Date: ${date.toUTCString()}\r\nContent-Type: text/plain; charset=utf-8\r\n\r\n${body}\r\n`
    );
  });
  for (const [messageId, keywords] of tagged) {
    inbox.addKeywordsToMessages([inbox.msgDatabase.getMsgHdrForMessageID(messageId)], keywords);
  }
  for (const messageId of read) {
    inbox.markMessagesRead([inbox.msgDatabase.getMsgHdrForMessageID(messageId)], true);
  }
  result.push({ accountId: account.key, identityId: identity.key, inbox: inbox.URI });
}
return result;
