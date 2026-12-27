# Mkgram — Google Play Store Launch Checklist

This file tracks what is **already built inside the Mkgram codebase** and the **external console steps** you must complete yourself before publishing to Google Play Store.

## Completed Inside Codebase
- **PWA Manifest & Service Worker**: `/public/manifest.webmanifest` (`id`, `scope`, `start_url`, `display: standalone`, `192x192`, `512x512`, `maskable` icons) and `/public/sw.js`.
- **Hardened Firestore Rules**: `/firestore.rules` locks `isVerified`, `verifiedPlan`, `verifiedDays`, `verifiedExpiresAtMs`, and `role` strictly to the verified owner (`m8822689@gmail.com`), forces Blue Tick client submissions to `status: "pending"`, isolates private `users/{uid}` records (`email`, `phone`, `savedPostIds`, `blockedIds`), adds owner moderation delete for `posts`/`stories`/`reels`, and protects `/reports/{reportId}`.
- **Owner-Verified Blue Tick Requests**: Users submit a real plan request with their UTR / Transaction Reference ID (`status: "pending"`). The Owner approves or rejects requests in **Owner Panel → Pending Blue Tick Requests**.
- **UGC Safety (Report + Block + Moderation Queue)**:
  - Report button on Posts, Reels, and User Profiles saving to `/reports/{reportId}`.
  - Block / Unblock on User Profiles and in **Settings → Blocked accounts**, hiding blocked users from feed, stories, reels, and DMs.
  - Owner moderation queue in **Owner Panel → Safety Reports** (Delete Content, Resolve, Dismiss).
- **In-App Permanent Account Deletion**: **Settings → Delete Account Permanently** deletes authored posts/stories/reels, `profiles/{uid}`, `users/{uid}`, and calls Firebase `deleteUser()`.
- **Public Play Store Static Pages**:
  - Privacy Policy: `https://<YOUR-DOMAIN>/privacy.html`
  - Account & Data Deletion: `https://<YOUR-DOMAIN>/delete-account.html`
  - Digital Asset Links template: `https://<YOUR-DOMAIN>/.well-known/assetlinks.json`

## External Steps Only You Can Complete
1. **Deploy Mkgram to Your Public HTTPS Domain**
   - Verify `/privacy.html`, `/delete-account.html`, and `/manifest.webmanifest` open without login.
2. **Enable Firebase Storage (Recommended for Large Videos)**
   - Open Firebase Console (`gen-lang-client-0399659033`) → **Storage** → Enable Storage & configure rules (authenticated upload, max file size, content-type check) so full-length videos are permanently hosted in cloud storage instead of Firestore document payloads.
3. **Create Signed Android App Bundle (`.aab`)**
   - Use **PWABuilder** (Trusted Web Activity) or **Capacitor** with your hosted HTTPS URL.
   - Choose your final Android package name (default template: `com.mkgram.app`).
   - Copy the **SHA-256 certificate fingerprint** from Google Play Console → *App Integrity* (App Signing key) into `/public/.well-known/assetlinks.json`, replace `REPLACE_WITH_YOUR_PLAY_APP_SIGNING_SHA256_FINGERPRINT`, and redeploy.
4. **Google Play Console Setup**
   - Pay the one-time $25 Google Play Developer registration fee and verify your identity.
   - Complete **Data Safety** form (declare Firebase Auth email/phone, user-generated content, photos/videos, messages, and link `/delete-account.html`).
   - Set **Privacy Policy URL** to `https://<YOUR-DOMAIN>/privacy.html`.
   - Upload app icon (512×512 PNG), feature graphic (1024×500 PNG), and phone screenshots.
   - For new personal developer accounts, run **Closed Testing** with at least 12 opted-in testers for 14 consecutive days before applying for Production.
5. **No Billing Setup Required Inside Mkgram**
   - Blue Tick runs purely through owner-approved requests (no bank account, card, or payment gateway required inside Mkgram).
   - You can also host the web app free without a bank card using **Firebase Hosting (Spark free tier)**, **Netlify**, **Vercel**, or **GitHub Pages**.

## Pre-Launch Security Review Note
Before opening Mkgram to the public, do a quick final review of `/firestore.rules` in Firebase Console to verify role restrictions, abuse protections, and owner email verification settings.
