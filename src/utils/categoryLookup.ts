import type { Category, EntryType } from "../types";

/** 類型的中文名稱（分類管理各頁共用） */
export const ENTRY_TYPE_LABELS: Record<EntryType, string> = {
  EXPENSE: "支出",
  INCOME: "收入",
  ASSET: "資產",
};

/** 依 id 找分類（含已刪除、含共享對象的分類） */
export function findCategoryById(
  categories: Category[],
  id: string | null | undefined,
): Category | undefined {
  if (!id) return undefined;
  return categories.find((c) => c.id === id);
}

/** 顯示用的分類名稱：已刪除加註「（已刪除）」，找不到顯示「未知分類」 */
export function getCategoryDisplayName(category: Category | undefined): string {
  if (!category) return "未知分類";
  return category.is_deleted ? `${category.name}（已刪除）` : category.name;
}
