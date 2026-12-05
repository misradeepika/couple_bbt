# Couple BBT — handover

Local-only Expo (React Native) MVP. Two partners log waking temperatures on one phone. The app estimates **same-day ovulation likelihood** from the temperature **gap** between the cycling partner and the other partner.

This is an informational prototype. It is not medical advice and it is not a diagnostic device.

Assessed 5 Dec 2026 from the working tree at this folder. Source files were last edited around 18–20 Jan 2026. The algorithm unit tests were run that day and passed (3/3).

## Status

What works:

- First-run onboarding (units + which partner cycles).
- Daily entry for any date: both temperatures, optional notes, optional “period started” (today, yesterday, or another date).
- A same-day likelihood label, a 0–100 score, and a short explanation, computed from saved history.
- History list plus a two-line temperature chart. Tapping a row or a chart point opens that day.
- Settings: units, cycling partner, baseline window (10 / 12 / 14 days), partner name / gender / age, CSV export, delete all entries.
- Data stays on the device. Entries are in SQLite. Settings are in AsyncStorage. There are no accounts and no server.

What this build does not have:

- No cloud sync, accounts, partner pairing, push reminders, or App Store / Play build.
- No app icon or splash (Expo defaults). No `eas.json`, no `ios/` or `android/` project.
- Gender and age are stored and never used by the algorithm.
- Switching °F ↔ °C does **not** convert numbers already saved.
- The estimate on the Today screen is computed from **saved** rows. Typing temperatures does not update it until Save.
- There is no per-day delete in the UI (`deleteDailyEntry` exists in code only). Notes are saved and exported, and they are not shown in History.
- “Delete all data” clears entries only. It does not reset onboarding or settings.
- The Frank & White 1996 paper is mentioned in the old README and in the onboarding alert. The PDF is not in this repo. The scoring code is an MVP heuristic inspired by the couple-temperature idea, not a line-by-line implementation of that paper.

A later conversation (May–June 2026) started a separate app called **Tandem** outside this repo, aimed at iOS, accounts, partner pairing, cycle tracking, and AWS. This folder was not updated to that design. Confirm which codebase should be continued before building on this one.

## Run it

Requirements that were present when this was checked:

- Node `v25.2.1`, npm `11.6.2`, Expo CLI `54.0.21` (`npx expo --version`).
- Expo SDK 54. Use an Expo Go build that supports SDK 54. An older Expo Go reports the project as incompatible.
- Phone and computer on the same network for Expo Go. iOS Simulator needs Xcode. Android emulator needs Android Studio.

```bash
npm install
npx expo start
```

- Phone: scan the QR code with Expo Go (Android) or the Camera app (iOS, which opens Expo Go).
- iOS Simulator: press `i` in the Expo terminal.
- Android emulator: press `a`.
- Web: `npm run web`. Web is listed in `app.json`, but SQLite and the share sheet are only exercised as a device app. Prefer Expo Go or a simulator.
- Tests: `npm test` (Jest, algorithm only).

`npm run ios` / `npm run android` run a native build (`expo run:ios` / `expo run:android`) and need the native toolchains. Day-to-day development does not need that.

First launch always opens onboarding until settings say it is complete. To see onboarding again, clear the app’s AsyncStorage (delete the app, or clear Expo Go’s storage for this project). Deleting entries inside the app is not enough.

There is no `.env` and no API key.

## How the pieces fit

Expo Router is the entry (`package.json` `"main": "expo-router/entry"`). `App.tsx` only re-imports that entry and is unused.

| Path | Role |
| --- | --- |
| `app/_layout.tsx` | Loads settings, then sends the user to `/onboarding` or `/`. |
| `app/onboarding.tsx` | Units and cycling partner. Sets `onboardingComplete`. |
| `app/index.tsx` | Today: edit a date, save, show the estimate. |
| `app/history.tsx` | Chart and per-day results. |
| `app/settings.tsx` | Profiles, export, delete. |
| `src/algorithm/likelihood.ts` | Gap, baseline, score. Pure function plus DB wrappers. |
| `src/db/db.ts` | Opens `couplebbt.db`, migration v1. |
| `src/db/dailyEntries.ts` | CRUD for daily rows. |
| `src/state/settings.ts` | AsyncStorage key `couple_bbt_settings_v1`. |
| `src/ui/TempLineChart.tsx` | SVG chart (`react-native-svg`). |
| `src/utils/csv.ts` | CSV for export. |
| `src/utils/date.ts` | Local `YYYY-MM-DD` helpers. |
| `__tests__/likelihood.test.ts` | Three cases: missing temps, a sustained gap shift, bleeding resets the baseline. |

TypeScript path aliases: `@/*` → repo root, `@src/*` → `src/`. Babel includes `react-native-reanimated/plugin` (required by the dependency; the screens do not animate).

## Data

**SQLite** database name `couplebbt.db`, `PRAGMA user_version = 1`.

`daily_entries`:

- `date` TEXT primary key, `YYYY-MM-DD` (device local calendar, not UTC).
- `tempA`, `tempB` REAL, nullable.
- `bleeding` INTEGER, 0 or 1. This flag means “period start,” not “bleeding every day of a period.”
- `notes` TEXT, nullable.
- `createdAt`, `updatedAt` unix ms. `updatedAt` is refreshed on upsert. `createdAt` is not preserved on conflict (the upsert writes `now` into both columns).

**Settings** (AsyncStorage), merged over these defaults:

- `onboardingComplete: false`
- `units: "F"`
- `cyclingPartner: "A"`
- `baselineWindowDays: 12` (clamped to 7–21 on save; the UI only offers 10, 12, 14)
- Partner A / B: name `"Partner A"` / `"Partner B"`, gender `prefer_not_to_say`, age `null`

Accepted temperatures on save: 95.0–102.5 °F or 35.0–39.5 °C. Both partners are required. The chart uses that same range as its Y domain.

CSV columns: `date,tempA,tempB,bleeding,notes`. Export writes a file in the cache directory via `expo-file-system` and opens the share sheet (`expo-sharing`).

## Algorithm (v0)

For each saved day that has both temperatures:

1. `gap = T_cycling − T_other`.
2. Baseline = gaps from days **after the most recent earlier period-start day**, excluding period-start days and days missing a temperature, then keep the last *N* of those (`baselineWindowDays`).
3. If fewer than 6 baseline days (or fewer than *N* when *N* < 6): label **Unlikely today**, score **20%**, explanation says how many baseline days exist.
4. Otherwise robust z-score: median and MAD of the baseline. Scale is `1.4826 * MAD + epsilon` (`epsilon` is 0.05 °F or 0.03 °C).
5. “Sustained” if at least 2 of the last 3 days (skipping days with a missing gap) have `gap >= baselineMedian + 0.2°F` (or `+ 0.12°C`). That adds `0.6` to z.
6. Score = `sigmoid(1.25 * (zAdjusted − 1.0))`, rounded to a percent. **Likely ovulating today** when the percent is ≥ 60, otherwise **Unlikely today**.

The score is deterministic from stored rows and current settings, so History can recompute old days after the baseline window or the cycling partner changes. It is not calibrated against clinical data.

## Rough edges worth knowing

- **Period flag on another day is hard to undo.** Choosing “Period started” with a different date calls `markPeriodStart`, which inserts that date with null temperatures if no row exists. Save on the open day refuses to write unless both temperatures are filled in, so a temperature-less period row cannot be cleared from the UI. Clearing works when that day already has both temperatures: open it, set Period started to No, Save.
- Setting Period started to No only writes `bleeding = 0` on the day currently open. It does not clear a different date that was marked earlier.
- `useFocusEffect` in `app/index.tsx` and `app/history.tsx` calls an async refresh and returns a Promise. In development, React Navigation warns that an effect must return a cleanup function or nothing.
- `TempLineChart` maps points with a fragment that has no `key`. React will warn about that.
- History is oldest-first. The chart sits above the list; the list’s `ScrollView` is inside a parent that does not have `flex: 1`, so long histories can feel cramped.
- Settings controls call `saveSettings` on each change. The Save button writes the same fields again.
- Partner name edits persist on each keystroke.

## Git

Source remote: `git@github-personal:misradeepika/couple_bbt.git` (`github-personal` is an SSH host alias for GitHub on the machine that created the repo). Public URL, once the GitHub repo is public: https://github.com/misradeepika/couple_bbt

`.gitignore` excludes `node_modules/`, `.expo/`, `expo-env.d.ts`, `.env` files, signing keys, and generated `/ios` and `/android` directories. The tree has no API keys. Temperatures entered in the app stay on the device and are not in git.

## Suggested first checks

1. `npm test`
2. `npx expo start`, complete onboarding, save about a week of both temperatures, confirm the estimate stays at 20% until there are 6 baseline days, then moves when the cycling partner’s temperature rises relative to the other.
3. Mark a period start and confirm later days stop using the pre-period gaps.
4. Export CSV and confirm the columns above.
