import type { Category } from "../types";

/**
 * 預設分類。icon 為 icon-*.svg 檔名去掉前綴與副檔名（例如 bread），
 * color 為 #RRGGBB；外觀與前端 CategoryIcon.vue 的名稱對照表一致。
 */
export interface DefaultCategory {
  name: string;
  icon: string;
  color: string;
}

/**
 * 支出分類的預設順序（sort_order = 索引 + 1）。
 * 新使用者初始化以這份為準。
 */
export const DEFAULT_EXPENSE_CATEGORIES: DefaultCategory[] = [
  { name: "早餐", icon: "bread", color: "#F7DC6F" },
  { name: "午餐", icon: "bowl-steam", color: "#FFA07A" },
  { name: "晚餐", icon: "utensils", color: "#FF6B6B" },
  { name: "飲食", icon: "salad", color: "#9FD8A0" },
  { name: "飲品", icon: "coffee", color: "#4ECDC4" },
  { name: "點心", icon: "cookie", color: "#F8B88B" },
  { name: "酒類", icon: "wine", color: "#BB8FCE" },
  { name: "交通", icon: "bus", color: "#45B7D1" },
  { name: "購物", icon: "shopping-bag", color: "#F1948A" },
  { name: "娛樂", icon: "game-controller", color: "#D7BDE2" },
  { name: "日用品", icon: "shopping-cart", color: "#98D8C8" },
  { name: "房租", icon: "house-line", color: "#85C1E2" },
  { name: "運動", icon: "dumbbell", color: "#FF8C69" },
  { name: "醫療", icon: "hospital", color: "#82E0AA" },
  { name: "社交", icon: "social", color: "#FAD7A0" },
  { name: "禮物", icon: "gift", color: "#F9C0C0" },
  { name: "數位", icon: "device-mobile", color: "#AED6F1" },
  { name: "貓咪", icon: "cat", color: "#A3E4D7" },
  { name: "旅行", icon: "plane", color: "#C8B8E8" },
  { name: "保險", icon: "shield", color: "#7FA8D9" },
  { name: "其他", icon: "squares-four", color: "#CCD1D1" },
];

/** 收入分類的預設清單（sort_order = 101 + 索引）。 */
export const DEFAULT_INCOME_CATEGORIES: DefaultCategory[] = [
  { name: "薪水", icon: "money", color: "#A8D8B9" },
  { name: "獎金", icon: "coin", color: "#F5CBA7" },
  { name: "交易", icon: "handshake", color: "#FECE85" },
  { name: "投資", icon: "piggy-bank", color: "#80DEEA" },
  { name: "股息", icon: "chart-line-up", color: "#B0C4DE" },
  { name: "利息", icon: "chart-no-axes-column-increasing", color: "#D4B8E0" },
  { name: "分潤", icon: "share-profit", color: "#A8E6CF" },
  { name: "其他", icon: "squares-four", color: "#CCD1D1" },
];

/**
 * 資產分類的預設清單（type = "ASSET"）。
 * sort_order 從 201 開始，避開 EXPENSE（1~N）與 INCOME（101+）的區段。
 */
export const DEFAULT_ASSET_CATEGORIES: DefaultCategory[] = [
  { name: "國內證券", icon: "candlestick", color: "#45B7D1" },
  { name: "海外證券", icon: "globe-trend", color: "#F7DC6F" },
  { name: "基金", icon: "layers", color: "#F1948A" },
  { name: "約當現金", icon: "coins", color: "#82E0AA" },
  { name: "信託", icon: "bank", color: "#BB8FCE" },
];

/** 資產分類 sort_order 的起始值（第 i 個預設分類 = 起始值 + i） */
export const ASSET_CATEGORY_SORT_ORDER_START = 201;

export async function getCategoryVersion(
  id: string,
  userId: string,
  DB: D1Database,
): Promise<number> {
  const row = await DB.prepare(
    "SELECT version FROM categories WHERE id = ? AND user_id = ?",
  )
    .bind(id, userId)
    .first<{ version: number }>();
  return row?.version ?? 0;
}

/** 取得使用者未刪除的支出分類（依 sort_order 排序） */
export async function getActiveExpenseCategories(
  userId: string,
  DB: D1Database,
): Promise<Pick<Category, "id" | "name">[]> {
  const result = await DB.prepare(
    "SELECT id, name FROM categories WHERE user_id = ? AND type = 'EXPENSE' AND is_deleted = 0 ORDER BY sort_order",
  )
    .bind(userId)
    .all<Pick<Category, "id" | "name">>();
  return result.results || [];
}

export async function getCategoryById(
  id: string,
  userId: string,
  DB: D1Database,
): Promise<Category | null> {
  return await DB.prepare(
    "SELECT * FROM categories WHERE id = ? AND user_id = ?",
  )
    .bind(id, userId)
    .first<Category>();
}

export async function createCategory(
  id: string,
  userId: string,
  name: string,
  type: string,
  sort_order: number,
  icon: string | null,
  color: string | null,
  version: number,
  DB: D1Database,
): Promise<void> {
  await DB.prepare(
    "INSERT INTO categories (id, user_id, name, type, sort_order, icon, color, version, is_deleted) VALUES (?, ?, ?, ?, ?, ?, ?, ?, 0)",
  )
    .bind(id, userId, name, type, sort_order, icon, color, version)
    .run();
}

export async function updateCategory(
  id: string,
  userId: string,
  name: string,
  type: string,
  sort_order: number,
  icon: string | null,
  color: string | null,
  version: number,
  DB: D1Database,
): Promise<void> {
  await DB.prepare(
    "UPDATE categories SET name = ?, type = ?, sort_order = ?, icon = ?, color = ?, version = ?, is_deleted = 0 WHERE id = ? AND user_id = ?",
  )
    .bind(name, type, sort_order, icon, color, version, id, userId)
    .run();
}

export async function deleteCategory(
  id: string,
  userId: string,
  version: number,
  DB: D1Database,
): Promise<void> {
  await DB.prepare(
    "UPDATE categories SET version = ?, is_deleted = 1 WHERE id = ? AND user_id = ?",
  )
    .bind(version, id, userId)
    .run();
}

export async function initializeDefaultCategories(
  userId: string,
  DB: D1Database,
): Promise<void> {
  const expenseCategories = DEFAULT_EXPENSE_CATEGORIES;
  const incomeCategories = DEFAULT_INCOME_CATEGORIES;

  // Import syncEventRepository to avoid circular dependency
  const { insertSyncEvent } = await import("./syncEventRepository");

  for (let i = 0; i < expenseCategories.length; i++) {
    const { name, icon, color } = expenseCategories[i];
    const sort_order = i + 1;
    const id = crypto.randomUUID();
    await createCategory(id, userId, name, "EXPENSE", sort_order, icon, color, 1, DB);

    const payload = JSON.stringify({
      action: "POST",
      version: 1,
      payload: JSON.stringify({
        id,
        user_id: userId,
        name,
        type: "EXPENSE",
        sort_order,
        icon,
        color,
      }),
    });

    await insertSyncEvent(userId, crypto.randomUUID(), "CAT", id, payload, DB);
  }

  for (let i = 0; i < incomeCategories.length; i++) {
    const { name, icon, color } = incomeCategories[i];
    const sort_order = 101 + i;
    const id = crypto.randomUUID();
    await createCategory(id, userId, name, "INCOME", sort_order, icon, color, 1, DB);

    const payload = JSON.stringify({
      action: "POST",
      version: 1,
      payload: JSON.stringify({
        id,
        user_id: userId,
        name,
        type: "INCOME",
        sort_order,
        icon,
        color,
      }),
    });

    await insertSyncEvent(userId, crypto.randomUUID(), "CAT", id, payload, DB);
  }

  const assetCategories = DEFAULT_ASSET_CATEGORIES;
  for (let i = 0; i < assetCategories.length; i++) {
    const { name, icon, color } = assetCategories[i];
    const sort_order = ASSET_CATEGORY_SORT_ORDER_START + i;
    const id = crypto.randomUUID();
    await createCategory(id, userId, name, "ASSET", sort_order, icon, color, 1, DB);

    const payload = JSON.stringify({
      action: "POST",
      version: 1,
      payload: JSON.stringify({
        id,
        user_id: userId,
        name,
        type: "ASSET",
        sort_order,
        icon,
        color,
      }),
    });

    await insertSyncEvent(userId, crypto.randomUUID(), "CAT", id, payload, DB);
  }
}

/**
 * 確保 categories 有 icon、color 欄位，回傳本次新增的欄位數。
 * SQLite 沒有 ADD COLUMN IF NOT EXISTS，所以先查 PRAGMA table_info，
 * 缺少才新增，讓這個步驟可以重複執行（冪等）。
 */
export async function ensureCategoryAppearanceColumns(
  DB: D1Database,
): Promise<number> {
  const info = await DB.prepare("PRAGMA table_info(categories)").all<{
    name: string;
  }>();
  const existing = new Set((info.results || []).map((column) => column.name));

  let addedCount = 0;
  for (const column of ["icon", "color"]) {
    if (existing.has(column)) continue;
    await DB.prepare(`ALTER TABLE categories ADD COLUMN ${column} TEXT`).run();
    addedCount++;
  }
  return addedCount;
}

/** 取得 icon 或 color 尚未補值的分類（含已刪除） */
export async function getCategoriesMissingAppearance(
  DB: D1Database,
): Promise<Category[]> {
  const result = await DB.prepare(
    "SELECT * FROM categories WHERE icon IS NULL OR color IS NULL",
  ).all<Category>();
  return result.results || [];
}

/**
 * 回傳尚未執行的「補齊外觀」UPDATE，讓呼叫端能和 sync_events 的 INSERT
 * 放進同一個 DB.batch（D1 的 batch 是交易式）。
 * 條件保留 icon／color 為 NULL，已補過的分類重跑時不會被改動。
 */
export function prepareUpdateCategoryAppearance(
  id: string,
  userId: string,
  icon: string,
  color: string,
  version: number,
  DB: D1Database,
): D1PreparedStatement {
  return DB.prepare(
    "UPDATE categories SET icon = ?, color = ?, version = ? WHERE id = ? AND user_id = ? AND (icon IS NULL OR color IS NULL)",
  ).bind(icon, color, version, id, userId);
}

export async function dropCategoriesTable(DB: D1Database): Promise<void> {
  await DB.prepare(`DROP TABLE IF EXISTS categories`).run();
}

export async function createCategoriesTable(DB: D1Database): Promise<void> {
  await DB.prepare(
    `
    CREATE TABLE IF NOT EXISTS categories (
      id TEXT PRIMARY KEY,
      user_id TEXT NOT NULL,
      name TEXT NOT NULL,
      type TEXT NOT NULL,
      sort_order INTEGER NOT NULL DEFAULT 0,
      icon TEXT,
      color TEXT,
      version INTEGER NOT NULL,
      is_deleted INTEGER NOT NULL DEFAULT 0
    )
  `,
  ).run();
}
