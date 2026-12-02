/**
 * 手動觸發資料庫更新。
 *
 * 所有更新步驟集中在 applyDatabaseUpdates，依序以 Step N 標示。
 * 每個 Step 都必須具備冪等性，讓整個更新可以重複執行。
 * 此路徑受 /api middleware 的登入驗證保護。
 */
import type { Env } from "../types";
import {
  DEFAULT_ASSET_CATEGORIES,
  DEFAULT_EXPENSE_CATEGORIES,
  DEFAULT_INCOME_CATEGORIES,
  ensureCategoryAppearanceColumns,
  getCategoriesMissingAppearance,
  prepareUpdateCategoryAppearance,
} from "../repositories/categoryRepository";
import { prepareInsertSyncEvent } from "../repositories/syncEventRepository";

// 分類名稱 → 預設外觀。直接取自預設分類清單（與前端 CategoryIcon.vue 的
// 名稱對照表一致，後端不能 import .vue，所以不另存一份）；
// 三種類型的名稱沒有衝突，兩個「其他」的外觀也相同。
const APPEARANCE_BY_NAME = new Map(
  [
    ...DEFAULT_EXPENSE_CATEGORIES,
    ...DEFAULT_INCOME_CATEGORIES,
    ...DEFAULT_ASSET_CATEGORIES,
  ].map(({ name, icon, color }) => [name, { icon, color }] as const),
);

// 對照表查不到的分類（使用者自訂）使用的外觀，與前端目前的 fallback 一致，
// 所以補齊前後畫面看起來完全相同。
const FALLBACK_APPEARANCE = { icon: "squares-four", color: "#CCD1D1" };

interface DatabaseUpdateResult {
  columns_added_count: number;
  appearance_filled_count: number;
  deleted_appearance_filled_count: number;
}

async function applyDatabaseUpdates(
  DB: D1Database,
): Promise<DatabaseUpdateResult> {
  // Step 0：確保 categories 有 icon、color 欄位。
  // 已存在的欄位會自動跳過，重複執行不會有副作用。
  const columnsAddedCount = await ensureCategoryAppearanceColumns(DB);

  // Step 1：替 icon 或 color 為 NULL 的分類補值。
  // 已補過的分類不會再被撈出來，所以可以重複執行。
  let appearanceFilledCount = 0;
  let deletedAppearanceFilledCount = 0;

  const categories = await getCategoriesMissingAppearance(DB);
  for (const category of categories) {
    const { icon, color } =
      APPEARANCE_BY_NAME.get(category.name) ?? FALLBACK_APPEARANCE;

    // 已刪除的分類只更新 D1，不升版也不發事件：前端套用 CAT 的 PUT 事件時
    // 固定寫入 is_deleted = 0，對已刪除的分類發事件會在用戶端把它復活。
    if (category.is_deleted === 1) {
      await prepareUpdateCategoryAppearance(
        category.id,
        category.user_id,
        icon,
        color,
        category.version,
        DB,
      ).run();
      deletedAppearanceFilledCount++;
      continue;
    }

    // 未刪除的分類：UPDATE 與 sync_events 的 INSERT 放進同一個 batch（交易式），
    // 前端才能透過既有同步機制拿到補齊後的外觀；若分開執行，中途失敗會讓
    // 該分類欄位已非 NULL、重跑時被跳過，客戶端就永遠收不到它的事件。
    const newVersion = category.version + 1;
    const payload = JSON.stringify({
      action: "PUT",
      version: newVersion,
      payload: JSON.stringify({
        id: category.id,
        user_id: category.user_id,
        name: category.name,
        type: category.type,
        sort_order: category.sort_order,
        icon,
        color,
      }),
    });
    await DB.batch([
      prepareUpdateCategoryAppearance(
        category.id,
        category.user_id,
        icon,
        color,
        newVersion,
        DB,
      ),
      prepareInsertSyncEvent(
        category.user_id,
        crypto.randomUUID(),
        "CAT",
        category.id,
        payload,
        DB,
      ),
    ]);
    appearanceFilledCount++;
  }

  return {
    columns_added_count: columnsAddedCount,
    appearance_filled_count: appearanceFilledCount,
    deleted_appearance_filled_count: deletedAppearanceFilledCount,
  };
}

export const onRequestPost: PagesFunction<Env> = async (context) => {
  const { DB } = context.env;

  try {
    const result = await applyDatabaseUpdates(DB);

    const totalFilled =
      result.appearance_filled_count + result.deleted_appearance_filled_count;
    return new Response(
      JSON.stringify({
        message:
          result.columns_added_count + totalFilled > 0
            ? `資料庫更新完成：新增 ${result.columns_added_count} 個欄位，補齊 ${totalFilled} 筆分類外觀（含 ${result.deleted_appearance_filled_count} 筆已刪除分類）`
            : "資料庫已是最新：沒有需要補齊的分類外觀",
        ...result,
      }),
      {
        headers: { "content-type": "application/json" },
        status: 200,
      },
    );
  } catch (error) {
    console.error("Error applying database updates:", error);
    return new Response(
      JSON.stringify({ error: "資料庫更新失敗" }),
      {
        headers: { "content-type": "application/json" },
        status: 500,
      },
    );
  }
};
