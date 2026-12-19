# Trupti Dental Clinic — MilesWeb (Node.js) version

A single Node.js app that serves the full website and the admin dashboard. There is no database and no paid service.
Website content is saved in `data/content.json` on your hosting account, and uploaded photos go in `data/uploads/`.

## What you need
- A MilesWeb plan with **Setup Node.js App** in cPanel (Node.js 18 or newer). Their cheapest Node.js shared plan is enough.
- An authenticator app on your phone (Google Authenticator or Microsoft Authenticator). It's free.

## First-time setup in cPanel
1. Upload this whole `milesweb` folder to your account (e.g. `/home/<user>/trupti`), without `node_modules`.
2. cPanel → **Setup Node.js App** → Create application:
   - Node.js version: 18 or newer
   - Application root: `trupti`
   - Application URL: your domain
   - Application startup file: `server.js`
3. Click **Run NPM Install**, then **Start**.
4. Create your admin login. Open cPanel → **Terminal**, then copy the "enter to the virtual environment" command shown on the Node.js App page and run it. Then run:
   ```
   cd ~/trupti
   npm run set-admin
   ```
   Choose a username and a strong password (10+ characters with letters, a number and a symbol). Nothing is stored in the code.
5. Restart the app, then open `https://<your-domain>/admin`. At your first sign-in, scan the QR code with your authenticator app. Every sign-in after that asks for the 6-digit code.
6. Turn on free SSL (cPanel → SSL/TLS Status → Run AutoSSL) so the site and login cookies use HTTPS.

## Security built in
- Password stored only as a bcrypt hash, in `data/admin.json`, which is never served to visitors.
- An authenticator code is required at every sign-in, and a used code can't be reused.
- After 5 wrong passwords or codes, the account locks for 15 minutes.
- You're signed out after 15 minutes of inactivity, and after 12 hours at most.
- Login cookies are HttpOnly and SameSite=Strict, plus a check that blocks cross-site requests.
- Forgot the password or lost the phone: run `npm run set-admin` again. Add `-- --reset-2fa` to set up the authenticator again.

## Backups
- Each content save keeps the previous version in `data/backups/`. The last 30 are kept.
- The dashboard's **Download content backup** button saves everything as one file.
- To be safe, also download the `data` folder from cPanel File Manager now and then.

## Updating the website later
- Upload the new files but **never overwrite or delete the `data` folder**, because it holds your edits, photos and login.
- Rebuilding the website files (needs the full project, run on a computer, not on the host): `./build-frontend.sh`, then upload the new `public` folder.

## Patient privacy
- No patient names, numbers, enquiries or chats are stored.
- The WhatsApp page only opens WhatsApp with your message filled in.
