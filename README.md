# LifeQuest

**LifeQuest** is a local-first dark fantasy RPG for real-life effort. Turn daily activities into quests, earn EXP and gold, level up a character, unlock passive skills, buy equipment, and track achievements — all offline on the device.

No accounts. No backend. One save in SQLite.

<p align="center">
  <img src="docs/screenshots/home.png" alt="LifeQuest Home" width="220" />
  <img src="docs/screenshots/quests.png" alt="LifeQuest Quests" width="220" />
  <img src="docs/screenshots/character.png" alt="LifeQuest Character" width="220" />
  <img src="docs/screenshots/progress.png" alt="LifeQuest Progress" width="220" />
</p>

## Features

- **Character creation** — Warrior, Mage, Assassin, Ranger
- **Quests** — Daily, Weekly, Side, Main Story, and custom quests
- **Progression** — EXP, gold, levels, attribute points, class passive skills
- **Equipment shop & inventory** — buy, equip, unequip
- **Achievements & streaks** — milestones with one-time rewards
- **Activity overview** — daily/weekly summary and calendar
- **Localization** — English and Vietnamese
- **Platforms** — Web, Android (EAS APK), iOS (Expo)

## Tech stack

| Layer | Technology |
| --- | --- |
| App | Expo SDK 58, React Native 0.88, React 19 |
| Language | TypeScript (strict) |
| Routing | Expo Router (file-based) |
| State | Zustand |
| Persistence | expo-sqlite (local save) |
| Validation | Zod |
| i18n | i18next / react-i18next |
| Motion | Reanimated + Gesture Handler |
| Android builds | EAS Build (APK preview profile) |

Architecture sketch:

```text
app/                 Expo Router screens
src/features/        Tab UI (Home, Quests, Character, Rewards, Progress)
src/domain/          Pure game rules & catalogs
src/data/            SQLite, migrations, repositories
src/game/            Commands that commit changes
src/stores/          Zustand (hydrated from SQLite)
src/locales/         en / vi
docs/                Product, rules, Android build notes
```

## Requirements

- **Node.js** 20+ (Demo v1 verified on Node.js 22)
- **npm** (ships with Node)
- Optional: Expo Go / Android emulator / iOS Simulator for native targets
- Optional: Expo account + EAS CLI for Android APK cloud builds

## Getting started

```bash
git clone <your-repo-url> LifeQuest
cd LifeQuest
npm install
```

### Run on web (recommended for quick demo)

```bash
npx expo start --web --port 8090
```

Open [http://localhost:8090](http://localhost:8090).

Or:

```bash
npm run web
npm start
```

### Run on Android / iOS (dev)

```bash
npm run android
npm run ios
```

First launch with an empty database opens onboarding. An existing local save opens on Home.

## Scripts

| Command | Description |
| --- | --- |
| `npm start` | Expo dev server |
| `npm run web` | Start web target |
| `npm run android` | Start Android |
| `npm run ios` | Start iOS |
| `npm run typecheck` | TypeScript (`tsc --noEmit`) |
| `npx tsx scripts/check-game-rules.ts` | Domain / game-rule checks |
| `npm run build:android:apk` | EAS cloud APK (`preview` profile) |
| `npm run build:android:status` | List recent EAS Android builds |

## Android APK

Package id: `com.lifequest.app`

```bash
npx eas-cli login
npx eas-cli build:configure   # first time only
npm run build:android:apk
```

Full steps: [docs/ANDROID_BUILD.md](docs/ANDROID_BUILD.md).

## Project docs

- [Product scope](docs/PRODUCT_SPEC.md)
- [Game rules](docs/GAME_RULES.md)
- [Architecture](docs/ARCHITECTURE.md)
- [Android build](docs/ANDROID_BUILD.md)
- [Agent / contributor guide](Agent.md)

## Save data

- Database file: `lifequest.db` (via expo-sqlite)
- Web and Android saves are **separate**
- Closing and reopening the app keeps progress
- Updating the APK with the same package id does not wipe the save (migrations still apply)

## License

Private Demo v1 (`"private": true` in `package.json`). Adjust this section if you publish the repo.
