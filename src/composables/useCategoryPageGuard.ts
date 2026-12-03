import { useRouter } from "vue-router";
import { useUserStore } from "../stores/userStore";
import { useTransactionStore } from "../stores/transactionStore";
import type { Category } from "../types";

/**
 * 分類編輯、搬移、排序三個子頁共用的進頁檢查。
 * 不符條件時會導回分類列表，呼叫端只要依回傳值中止即可。
 */
export function useCategoryPageGuard() {
  const router = useRouter();
  const userStore = useUserStore();
  const transactionStore = useTransactionStore();

  /** 共享（唯讀）模式不能管理分類；回傳 false 代表已導回列表 */
  async function ensureCanManage(): Promise<boolean> {
    await userStore.loadUser();
    if (userStore.isViewingShared) {
      router.replace("/categories");
      return false;
    }
    return true;
  }

  /** 載入分類並找出 id 對應的未刪除分類；找不到時導回列表並回傳 null */
  async function loadCategory(id: string): Promise<Category | null> {
    await transactionStore.loadCategories();
    const found = transactionStore.categories.find(
      (c) => c.id === id && !c.is_deleted,
    );
    if (!found) {
      router.replace("/categories");
      return null;
    }
    return found;
  }

  return { ensureCanManage, loadCategory };
}
