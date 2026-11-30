# LifeQuest architecture

The app is offline. SQLite is the save. Zustand is the copy the screens read. Domain services decide what a legal change is, and they do not touch either store.

```text
Screen
  reads Zustand

Command
  reads repositories
  calls a pure domain service
  writes repositories inside one transaction
  then updates Zustand

Bootstrap
  opens SQLite
  runs migrations
  reads the saved language
  hydrates stores when a completed save exists
  otherwise leaves the app on onboarding
```

## Layers

| Path | Responsibility |
| --- | --- |
| `app/` | Route files. Each tab re-exports a feature screen. |
| `src/features/` | Screen layout for Home, Quests, Character, Rewards, Progress, onboarding, and settings. |
| `src/components/` | Shared UI, the mobile tab bar, and the desktop sidebar. No game rules. |
| `src/locales/` | English and Vietnamese copy. Screens use these keys. |
| `src/i18n/` | i18next setup and the saved language. |
| `src/domain/types.ts` | Entities and the closed sets of ids. |
| `src/domain/schemas.ts` | Zod schemas for those entities. |
| `src/domain/catalog/` | Classes, skills, achievements, and the equipment catalog shipped with the app. |
| `src/domain/services/` | Level, rewards, quests, stats, attribute spending, profile edits, skills, equipment, and achievements. |
| `src/data/db/` | Connection, migration, and SQL. |
| `src/data/repositories/` | Read and write one table group. |
| `src/game/bootstrap.ts` | Startup. |
| `src/game/commands/completeQuest.ts` | The write path for finishing a quest or a recurring occurrence. |
| `src/game/commands/saveQuest.ts` | The write path for creating and editing a custom quest. |
| `src/game/commands/assignSystemQuests.ts` | The write path for the story, the daily set, and the weekly set. |
| `src/game/commands/acceptSideQuest.ts` | The write path for taking a side quest from the board. |
| `src/game/commands/createCharacter.ts` | The write path for the first character. |
| `src/game/commands/allocateAttributes.ts` | The write path for spending attribute points. |
| `src/game/commands/purchaseItem.ts` | The write path for buying one catalog item with gold. |
| `src/game/commands/equipItem.ts` | The write path for equipping an owned item. |
| `src/game/commands/unequipItem.ts` | The write path for clearing one equipment slot. |
| `src/game/commands/reviseCharacterProfile.ts` | The write path for the character name and avatar. |
| `src/stores/` | Player, quests, inventory, achievement unlocks, session, language, the reward notice, and the level-up notice. |
| `src/theme/` | Visual tokens and font loading. |

## Persistence

The database file is `lifequest.db`. `PRAGMA user_version` gates migrations. Version 1 creates players, characters, quests, quest completions, items, inventory entries, equipment, character skills, and unlocked achievements. Version 2 records onboarding on the player, adds an avatar to the character, allows the assassin class while still accepting older class ids, and stores settings such as language. Version 3 adds quest type, parent, due date, recurrence, the required-subquest flag, archive time, and a `quest_occurrences` table. Completion rows gain an occurrence id, with unique indexes that allow one reward per one-time quest and one reward per occurrence. Version 4 adds the quest source, the system template id, and the assigned period. A unique index allows one system quest per template. Existing rows become custom quests. Version 5 stores the base experience, the passive bonus, and each skill share on a completion, and allows the exploration category. Older completion rows keep their awarded experience as the base and a bonus of zero. Existing quest categories are copied unchanged. Version 6 inserts the twelve catalog items, allows one inventory row per item, and rejects an equipped item the player does not own or a copy of the same item in two slots. It does not change gold, attributes, quests, or skills, and it does not grant a piece. Version 7 stores achievement milestones separately from the older unlock table, copies those older rows across with a reward of zero, and snapshots quest type, category, and period onto each completion. It does not change gold, inventory, or completion rewards. Foreign keys are enabled when the connection opens.

Repositories map snake_case rows into camelCase objects and parse them with Zod. A row that does not match the schema fails startup instead of reaching a screen.

Catalogs for classes, skills, achievements, system quests, and equipment are code, validated by Zod when the module loads. System quest titles and item names live in the locale files. The saved quest stores the template id. Inventory stores the item id. Display names live in the locale files. The catalogs keep ids. Version 6 copies the equipment definitions into the items table so inventory and equipment rows can reference them. The catalog remains the source for price and attribute bonuses. Unlock rows and the character record are the saved part.

An empty database does not insert a character. `createCharacter` is the only insert, and it refuses to run when a player row already exists. A save that existed before version 2 is marked onboarded and is left in place.

## Consistency

`bootstrapGame` is safe to call more than once. A failed attempt can be retried. A successful attempt reuses the same startup.

`completeQuest` computes the next player, character, quest, occurrence, completion, passive experience, skill unlocks, and achievements in memory. It writes those rows in one transaction. The completion stores the base experience, each passive skill share, and the total. The total is the base plus those shares. The quest keeps the base reward. A later quest edit does not rewrite the completion. A duplicate completion fails the unique index and rolls the transaction back. Stores change only after the transaction finishes. The command then returns that stored completion and shows the reward notice, including the level and attribute points when the same result gained levels. Dismissing the notice does not change the save and does not grant the reward again. A thrown domain or database error leaves the previous store values in place.

`allocateAttributes` and `reviseCharacterProfile` read the current rows, apply the domain change, and write inside one transaction. The player store updates only after that transaction finishes.

`purchaseItem` reads the player and inventory, checks the catalog, ownership, and gold, then writes the new gold and the inventory row in one transaction. `equipItem` and `unequipItem` change only the equipment row. Stored attributes and unspent points stay as they are. The stores update after the transaction finishes. A rejected purchase or equip leaves the previous gold, inventory, and equipment in place.

Screens may call `experienceToAdvance`, `getEffectiveStats`, `attributeBreakdown`, and `isSkillAvailable` to display a rule. They must not reimplement it.

## Navigation and presentation

Expo Router owns the routes. The root layout loads fonts, runs bootstrap, and then mounts a stack with the destinations, onboarding, and settings. Below 768px the destinations use the bottom tab bar. From 768px a left sidebar stays visible, and from 1100px screens can use a second column. Settings is a stack screen, not a sixth destination.

Copy goes through i18next. `expo-localization` picks Vietnamese when that is the device language, and English otherwise. A later choice in Settings is stored in the settings table and applied with `changeLanguage`, so the open screens update immediately.

Reanimated drives the experience bar. Gesture Handler wraps the root so later gestures have a host.

Web SQLite needs the Metro setup in `metro.config.js`: `.wasm` is an asset, and the dev server sends the cross-origin isolation headers SharedArrayBuffer requires. The same headers are on the Expo Router plugin for a hosted web build. Native SQLite does not use that file.

## Why there is no query library

The working set is one save, already in memory after startup. A server cache would not describe it. Commands update the stores at the same moment they commit, which keeps the screen and the database on the same result.
