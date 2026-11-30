import { openDatabaseAsync, type SQLiteDatabase } from 'expo-sqlite';

export type Database = SQLiteDatabase;

const DATABASE_NAME = 'lifequest.db';

let databasePromise: Promise<Database> | null = null;

export function getDatabase(): Promise<Database> {
  databasePromise ??= openDatabaseAsync(DATABASE_NAME).catch((error: unknown) => {
    databasePromise = null;
    throw error;
  });
  return databasePromise;
}
