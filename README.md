# LifeQuest

**LifeQuest** is a dark fantasy RPG for real-life effort. Turn daily activities into quests, earn EXP and gold, level up a character, unlock skills on a branching tree, buy equipment, clear a Story campaign, and track achievements — with a **cloud save per account** (Supabase Auth + Postgres).

<table>
  <tr>
    <td align="center" width="50%"><img src="docs/screenshots/home.png" alt="LifeQuest Home" width="280" /><br/><sub>Home</sub></td>
    <td align="center" width="50%"><img src="docs/screenshots/quests.png" alt="LifeQuest Quests" width="280" /><br/><sub>Quests</sub></td>
  </tr>
  <tr>
    <td align="center" width="50%"><img src="docs/screenshots/character.png" alt="LifeQuest Character" width="280" /><br/><sub>Character</sub></td>
    <td align="center" width="50%"><img src="docs/screenshots/progress.png" alt="LifeQuest Progress" width="280" /><br/><sub>Progress</sub></td>
  </tr>
</table>

## Features

- **Accounts** — email sign-in / sign-up; one character save per account
- **Character creation** — Warrior, Mage, Assassin, Ranger
- **Quests** — Daily, Weekly, Side, Main Story (chapters lock until the previous one is done), and custom quests
- **Story campaign** — 5 chapters of turn combat (Attack / Skill / Run) with equipped active skills
- **Skill tree** — One branching tree per class: passive / active / attribute nodes; adventure skills unlock by level; +2 skill points per level; max rank 5; up to 5 actives equipped
- **Progression** — EXP, gold, levels, attribute points, passive quest bonuses
- **Equipment shop & inventory** — buy, equip, unequip
- **Achievements & streaks** — milestones with one-time rewards
- **Activity overview** — daily/weekly summary and calendar
- **Localization** — English and Vietnamese
- **Responsive UI** — mobile tab bar (&lt;768px), tablet/desktop sidebar + two-column layouts
- **Platforms** — Web, Android (EAS APK), iOS (Expo)

## Tech stack

| Layer | Technology |
| --- | --- |
| App | Expo SDK 58, React Native 0.88, React 19 |
| Language | TypeScript (strict) |
| Routing | Expo Router (file-based) |
| State | Zustand |
| Auth & DB | Supabase Auth + Postgres (RLS per account) |
| Validation | Zod |
| i18n | i18next / react-i18next |
| Motion | Reanimated + Gesture Handler |
| Android builds | EAS Build (APK preview profile) |

## Project structure

```text
app/                      Expo Router routes
  (tabs)/                 Home, Quests, Story, Character, Rewards, Progress
  campaign/battle.tsx     Campaign battle screen
  character/skills.tsx    Skill tree screen
  quest/                  Quest detail / edit / board
  onboarding.tsx
  settings.tsx
src/
  features/               Screen UI by destination
    auth/                 Sign-in / sign-up
    campaign/             Story road + battle
    character/            Profile, loadout, skill tree, attributes
    quests/               Log, story board, board, forms
    home/ progress/ …     Other tabs
  domain/                 Pure rules & catalogs (no I/O)
    catalog/              Classes, skills, campaign, items, system quests
    services/             Level, combat, skills, quests, stats, …
  data/                   Supabase client + repositories
    supabase/             createClient, requireUserId
    repositories/         players, characters, quests, …
  game/                   Commands + bootstrap (write path)
    commands/             completeQuest, campaign, skills, …
    skills/               Adventure unlock sync
  stores/                 Zustand (hydrated after sign-in)
  components/             Shared UI, tab bar, sidebar
  locales/                en / vi
  layout/                 Breakpoints (mobile / tablet / desktop)
  theme/                  Tokens, fonts, typography
docs/                     Product, rules, architecture, Android, screenshots
scripts/                  check-game-rules.ts
```

Writes go: **Screen → game command → domain service → repository (Supabase) → Zustand**. Screens read stores only.

## Requirements

- **Node.js** 20+ (Demo v1 verified on Node.js 22)
- **npm** (ships with Node)
- A Supabase project (this repo ships defaults for the LifeQuest project; override via `.env`)
- Optional: Expo Go / Android emulator / iOS Simulator for native targets
- Optional: Expo account + EAS CLI for Android APK cloud builds

## Getting started

```bash
git clone git@github.com:Sotatek-HieuPham5/quest-life-sotatek.git LifeQuest
cd LifeQuest
cp .env.example .env   # set EXPO_PUBLIC_SUPABASE_URL + EXPO_PUBLIC_SUPABASE_ANON_KEY if needed
npm install
```

### Run on web (recommended for quick demo)

```bash
npx expo start --web --port 8090
```

Open [http://localhost:8090](http://localhost:8090). Resize the window to check mobile vs desktop layout (sidebar from 768px).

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

First launch asks you to **sign in or create an account**. A new account goes through onboarding; an existing cloud save opens on Home.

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

- Sign in / sign up with email (Supabase Auth)
- Game rows live in Postgres with RLS (`auth.uid()` = `player_id`)
- One character save per account; old local SQLite saves are **not** migrated
- Env: `EXPO_PUBLIC_SUPABASE_URL`, `EXPO_PUBLIC_SUPABASE_ANON_KEY` (see `.env.example`)
- Sign out from Settings; the next launch returns to the auth screen
- Project dashboard: [LifeQuest on Supabase](https://supabase.com/dashboard/project/gnzpslrjtdqrktpdcwec)

## License

Private Demo v1 (`"private": true` in `package.json`). Adjust this section if you publish the repo.
