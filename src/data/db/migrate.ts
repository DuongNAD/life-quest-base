import type { Database } from '@/data/db/client';
import {
  MIGRATION_V1,
  MIGRATION_V2,
  MIGRATION_V3,
  MIGRATION_V4,
  MIGRATION_V5,
  migrationV6Sql,
  migrationV7Sql,
  migrationV8Sql,
  migrationV9Sql,
} from '@/data/db/sql';

interface VersionRow {
  user_version: number;
}

export async function migrate(db: Database): Promise<void> {
  await db.execAsync('PRAGMA foreign_keys = ON;');

  try {
    await db.execAsync('PRAGMA journal_mode = WAL;');
  } catch {
    // Some web SQLite builds reject WAL. The default journal mode still persists.
  }

  const current = await db.getFirstAsync<VersionRow>('PRAGMA user_version');
  let version = Number(current?.user_version ?? 0);

  if (version < 1) {
    await db.execAsync(MIGRATION_V1);
    await db.execAsync('PRAGMA user_version = 1;');
    version = 1;
  }

  if (version < 2) {
    await db.execAsync('PRAGMA foreign_keys = OFF;');
    await db.execAsync(MIGRATION_V2);
    await db.execAsync('PRAGMA foreign_keys = ON;');
    version = 2;
  }

  if (version < 3) {
    await db.execAsync('PRAGMA foreign_keys = OFF;');
    await db.execAsync(MIGRATION_V3);
    await db.execAsync('PRAGMA foreign_keys = ON;');
    version = 3;
  }

  if (version < 4) {
    await db.execAsync('PRAGMA foreign_keys = OFF;');
    await db.execAsync(MIGRATION_V4);
    await db.execAsync('PRAGMA foreign_keys = ON;');
  }

  if (version < 5) {
    await db.execAsync('PRAGMA foreign_keys = OFF;');
    await db.execAsync(MIGRATION_V5);
    await db.execAsync('PRAGMA foreign_keys = ON;');
  }

  if (version < 6) {
    await db.execAsync(migrationV6Sql());
  }

  const afterEquipment = await db.getFirstAsync<VersionRow>('PRAGMA user_version');
  version = Number(afterEquipment?.user_version ?? version);

  if (version < 7) {
    await db.execAsync(migrationV7Sql());
  }

  const afterAchievements = await db.getFirstAsync<VersionRow>('PRAGMA user_version');
  version = Number(afterAchievements?.user_version ?? version);

  if (version < 8) {
    await db.execAsync(migrationV8Sql());
  }

  const afterCampaign = await db.getFirstAsync<VersionRow>('PRAGMA user_version');
  version = Number(afterCampaign?.user_version ?? version);

  if (version < 9) {
    await db.execAsync(migrationV9Sql());
  }
}
