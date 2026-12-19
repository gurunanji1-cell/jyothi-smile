"use strict";
// Creates or resets the single admin login. Usage: npm run set-admin   (add -- --reset-2fa to also reset the authenticator)
const readline = require("readline");
const bcrypt = require("bcryptjs");
const store = require("../lib/store");

function ask(question, hidden = false) {
  return new Promise((resolve) => {
    const rl = readline.createInterface({ input: process.stdin, output: process.stdout, terminal: true });
    if (hidden) rl._writeToOutput = (s) => rl.output.write(s.startsWith(question) ? s : "*");
    rl.question(question, (a) => {
      rl.close();
      if (hidden) process.stdout.write("\n");
      resolve(a);
    });
  });
}

const strong = (p) => p.length >= 10 && /[a-z]/i.test(p) && /\d/.test(p) && /[^a-z0-9]/i.test(p);

(async () => {
  store.init();
  const current = store.readAdmin() || {};
  const username = (await ask(`Admin username${current.username ? ` [${current.username}]` : ""}: `)).trim().toLowerCase() || current.username;
  if (!username || username.length < 3) throw new Error("Username must be at least 3 characters.");
  const password = await ask("New password: ", true);
  if (!strong(password)) throw new Error("Password needs 10+ characters with letters, a number and a symbol.");
  if ((await ask("Repeat password: ", true)) !== password) throw new Error("Passwords do not match.");
  const reset2fa = process.argv.includes("--reset-2fa") || current.username !== username;
  store.writeAdmin({
    ...current, username, password_hash: await bcrypt.hash(password, 12), fails: 0, locked_until: 0,
    ...(reset2fa ? { totp_secret: null, totp_last_counter: 0 } : {}), updated_at: new Date().toISOString(),
  });
  console.log(`Saved. ${reset2fa || !current.totp_secret ? "You will set up the authenticator app at your next sign-in." : "Your authenticator app stays the same."}`);
})().catch((e) => {
  console.error(e.message);
  process.exit(1);
});
