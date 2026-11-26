# MEAD — ميعاد

MEAD is an Android-first social alarm project. This repository is an active development build, not a production release.

## What works in this development slice

- Arabic RTL mobile shell with Home, Alarms, Friends, and Account tabs.
- Full-screen centered logo launch screen held for two seconds, with navigation tabs inset above Android system buttons.
- Refined Arabic RTL mobile UI with a warm ivory canvas, orange-led brand palette, colorful filled icons, a high-contrast next-alarm card, floating bottom navigation, and consistent layouts across Home, Alarms, Friends, and Account.
- Updated the alarm pictograms, added a matching MEAD monogram, and refreshed the Android, web, and splash icon artwork in the new brand colors.
- Personal alarm creation form and live next-alarm countdown.
- Clear Arabic time display and per-alarm countdown labels such as "سيرن بعد ٣ ساعات"، with quick presets for hydration, mornings, and important appointments.
- Per-alarm icon and color selection with twelve colorful icon choices and twelve palette themes; local choices are stored with alarms and signed-in choices are cached on-device.
- Edit, enable, and remove personal alarms; signed-out alarms persist on the device.
- Account registration/login by email with six-digit email verification for new accounts.
- In-app privacy policy with required, versioned consent at registration; account deletion removes the account's server records and cancels its scheduled alarms on the current device.
- Android login sessions are stored using Expo SecureStore; legacy plaintext session storage is migrated on launch.
- Logged-in personal alarm create/list/edit/toggle/cancel against SQLite storage.
- Friend and private community invitations, including manual invite-link acceptance.
- Shared alarm requests and per-person acceptance/rejection; only an accepted current version is eligible for local scheduling.
- API rules for immutable alarm versions and separate dismissal/snooze/confirmation events.
- Native Android project generated with `com.mead.app`.
- Kotlin `AlarmManager` recurrence scheduler, high-priority notification/full-screen ringing activity, separate stop/snooze/confirm actions, reboot/time-change recovery, and a local occurrence-event outbox.
- Standalone Android APK builds with its JavaScript bundle embedded (release variant, debug-key signed; not a store release).

## Run the API

The API source and deployment instructions are in [backend/README.md](backend/README.md). The API is deployed at `https://mead-api-production.up.railway.app` with a Railway PostgreSQL service. It reads `DATABASE_URL` and `JWT_SECRET` from the environment, listens on Railway's `PORT` (or port 4000 locally), and creates its tables when the service starts.

For local development, create a PostgreSQL database, copy `backend/.env.example` to `backend/.env`, and set the connection URL and a private JWT secret. Copy `mobile/.env.example` to `mobile/.env`; set the API URL to `http://10.0.2.2:4000` on the Android emulator or to the computer's LAN IP on a physical device. For Railway, use the API's public HTTPS URL and rebuild the Android app after setting `EXPO_PUBLIC_MEAD_API_URL`. Start Metro to preview the UI in Expo Go; use a custom Android build to test native alarm behavior. Expo Go cannot load the custom alarm module.

## Not implemented yet

The Android alarm engine is still a development proof: schedules and the event outbox use SharedPreferences rather than Room, and exact timing, full-screen behavior, reboot recovery, and OEM behavior have not been verified across devices. APKs use a debug signing key and are not store releases. Account registration includes email verification, and the app has an in-app privacy policy, required consent, and account deletion; however, email delivery is not yet reliable on Railway and the privacy policy needs legal review before commercial release. The API and PostgreSQL are hosted on Railway for testing; review Railway usage and billing limits and avoid real personal data until operational and legal requirements are complete. See [docs/ARCHITECTURE.md](docs/ARCHITECTURE.md) and [docs/DEPLOYMENT.md](docs/DEPLOYMENT.md) for remaining release requirements.
