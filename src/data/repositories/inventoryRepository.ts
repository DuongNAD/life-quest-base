import type { Database } from '@/data/db/client';
import { PersistenceError } from '@/data/errors';
import { parseEquipment, parseInventoryEntry, parseItem } from '@/domain/schemas';
import type { Equipment, InventoryEntry, Item, PlayerInventory } from '@/domain/types';

interface ItemRow {
  id: string;
  name: string;
  description: string;
  rarity: string;
  slot: string | null;
  strength_bonus: number;
  vitality_bonus: number;
  intelligence_bonus: number;
  agility_bonus: number;
  wisdom_bonus: number;
  gold_value: number;
}

interface InventoryRow {
  id: string;
  player_id: string;
  item_id: string;
  quantity: number;
  acquired_at: string;
}

interface EquipmentRow {
  player_id: string;
  weapon_item_id: string | null;
  armor_item_id: string | null;
  accessory_item_id: string | null;
}

function toItem(row: ItemRow): Item {
  return parseItem({
    id: row.id,
    name: row.name,
    description: row.description,
    rarity: row.rarity,
    slot: row.slot,
    statBonuses: {
      strength: row.strength_bonus,
      vitality: row.vitality_bonus,
      intelligence: row.intelligence_bonus,
      agility: row.agility_bonus,
      wisdom: row.wisdom_bonus,
    },
    goldValue: row.gold_value,
  });
}

function toEntry(row: InventoryRow): InventoryEntry {
  return parseInventoryEntry({
    id: row.id,
    playerId: row.player_id,
    itemId: row.item_id,
    quantity: row.quantity,
    acquiredAt: row.acquired_at,
  });
}

function toEquipment(row: EquipmentRow): Equipment {
  return parseEquipment({
    playerId: row.player_id,
    weaponItemId: row.weapon_item_id,
    armorItemId: row.armor_item_id,
    accessoryItemId: row.accessory_item_id,
  });
}

export async function listItems(db: Database): Promise<Item[]> {
  const rows = await db.getAllAsync<ItemRow>(
    `SELECT id, name, description, rarity, slot, strength_bonus, vitality_bonus,
            intelligence_bonus, agility_bonus, wisdom_bonus, gold_value
     FROM items
     ORDER BY name COLLATE NOCASE`,
  );
  return rows.map((row) => toItem(row));
}

export async function getInventory(db: Database, playerId: string): Promise<PlayerInventory> {
  const equipmentRow = await db.getFirstAsync<EquipmentRow>(
    `SELECT player_id, weapon_item_id, armor_item_id, accessory_item_id
     FROM equipment
     WHERE player_id = ?`,
    playerId,
  );
  if (!equipmentRow) {
    throw new PersistenceError('No equipment save exists.');
  }

  const entryRows = await db.getAllAsync<InventoryRow>(
    `SELECT id, player_id, item_id, quantity, acquired_at
     FROM inventory_entries
     WHERE player_id = ?
     ORDER BY acquired_at DESC`,
    playerId,
  );

  return {
    playerId,
    entries: entryRows.map((row) => toEntry(row)),
    equipment: toEquipment(equipmentRow),
  };
}

export async function insertEmptyEquipment(db: Database, playerId: string): Promise<void> {
  await db.runAsync(
    `INSERT INTO equipment (player_id, weapon_item_id, armor_item_id, accessory_item_id)
     VALUES (?, NULL, NULL, NULL)`,
    playerId,
  );
}

export async function insertInventoryEntry(db: Database, entry: InventoryEntry): Promise<void> {
  await db.runAsync(
    `INSERT INTO inventory_entries (id, player_id, item_id, quantity, acquired_at)
     VALUES (?, ?, ?, ?, ?)`,
    entry.id,
    entry.playerId,
    entry.itemId,
    entry.quantity,
    entry.acquiredAt,
  );
}

export async function saveEquipment(db: Database, equipment: Equipment): Promise<void> {
  const result = await db.runAsync(
    `UPDATE equipment
     SET weapon_item_id = ?, armor_item_id = ?, accessory_item_id = ?
     WHERE player_id = ?`,
    equipment.weaponItemId,
    equipment.armorItemId,
    equipment.accessoryItemId,
    equipment.playerId,
  );
  if (result.changes !== 1) {
    throw new PersistenceError('The equipment save could not be updated.');
  }
}
