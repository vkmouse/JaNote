<template>
  <section class="category-edit-page">
    <TopNavigation>
      <template #left><NavBack /></template>
      <template #center>
        <span class="nav-title">{{ pageTitle }}</span>
      </template>
      <template #right>
        <button
          class="nav-text-btn"
          :disabled="!canSave || isSaving"
          @click="save"
        >
          儲存
        </button>
      </template>
    </TopNavigation>

    <div class="edit-content page">
      <!-- 預覽：未選 icon、顏色時為灰色佔位 -->
      <div class="preview-section">
        <CategoryIcon
          v-if="icon || color"
          category-name=""
          :icon="icon"
          :color="color"
          color-mode="category"
        />
        <div v-else class="preview-placeholder"></div>
        <span :class="['preview-name', { 'preview-name--empty': !name.trim() }]">{{
          name.trim() || "分類名稱"
        }}</span>
      </div>

      <div class="field-section">
        <label class="field-label" for="category-name">名稱</label>
        <input
          id="category-name"
          v-model="name"
          class="name-input"
          type="text"
          placeholder="輸入分類名稱"
          :readonly="isNameLocked"
          @input="nameError = ''"
        />
        <p v-if="isNameLocked" class="field-hint">「其他」不可改名</p>
        <p v-if="nameError" class="field-error">{{ nameError }}</p>
      </div>

      <div class="field-section">
        <div class="field-label">圖示</div>
        <CategoryIconPicker v-model="icon" />
      </div>

      <div class="field-section">
        <div class="field-label">顏色</div>
        <CategoryColorPicker v-model="color" />
      </div>

      <!-- 搬移分類：只有編輯頁，資產類不提供 -->
      <div v-if="canShowMove" class="field-section">
        <button class="move-btn" :disabled="moveDisabledReason !== ''" @click="goToMove">
          搬移分類
        </button>
        <p v-if="moveDisabledReason" class="field-hint">{{ moveDisabledReason }}</p>
      </div>
    </div>
  </section>
</template>

<script setup lang="ts">
import { ref, computed, onMounted } from "vue";
import { useRouter, useRoute } from "vue-router";
import TopNavigation from "../components/TopNavigation.vue";
import NavBack from "../components/NavBack.vue";
import CategoryIcon from "../components/CategoryIcon.vue";
import CategoryIconPicker from "../components/CategoryIconPicker.vue";
import CategoryColorPicker from "../components/CategoryColorPicker.vue";
import { useUserStore } from "../stores/userStore";
import { useTransactionStore } from "../stores/transactionStore";
import { useCategoryStore } from "../stores/categoryStore";
import type { Category, EntryType } from "../types";

const router = useRouter();
const route = useRoute();
const userStore = useUserStore();
const transactionStore = useTransactionStore();
const categoryStore = useCategoryStore();

const TYPE_LABELS: Record<EntryType, string> = {
  EXPENSE: "支出",
  INCOME: "收入",
  ASSET: "資產",
};

const editingId = typeof route.params.id === "string" ? route.params.id : "";
const isEditing = editingId !== "";

// 新增時沒帶 type（或不合法）退回支出；編輯時載入分類後以分類本身的類型為準
const entryType = ref<EntryType>(
  route.query.type === "INCOME" || route.query.type === "ASSET"
    ? route.query.type
    : "EXPENSE",
);
const editingCategory = ref<Category | null>(null);

const name = ref("");
const icon = ref("");
const color = ref("");
const nameError = ref("");
const isSaving = ref(false);

/** 可搬移的資料筆數；null 代表還在查詢 */
const movableCount = ref<number | null>(null);
/** 同類型、未刪除的分類數（含自己） */
const sameTypeCount = ref(0);

const pageTitle = computed(
  () => `${isEditing ? "編輯" : "新增"}${TYPE_LABELS[entryType.value]}分類`,
);

/** 「其他」（支出、收入）名稱唯讀 */
const isNameLocked = computed(
  () => !!editingCategory.value && categoryStore.isLockedCategory(editingCategory.value),
);

/** 名稱、icon、顏色三者都有值才可儲存 */
const canSave = computed(
  () => name.value.trim() !== "" && icon.value !== "" && color.value !== "",
);

const canShowMove = computed(
  () => isEditing && !!editingCategory.value && entryType.value !== "ASSET",
);

/** 搬移按鈕停用的原因；空字串代表可用 */
const moveDisabledReason = computed(() => {
  if (movableCount.value === null) return "";
  if (sameTypeCount.value <= 1) return "沒有其他同類型的分類可以搬移";
  if (movableCount.value === 0) return "沒有可搬移的資料";
  return "";
});

async function save(): Promise<void> {
  if (!canSave.value || isSaving.value) return;
  if (userStore.isViewingShared) return;
  isSaving.value = true;
  try {
    if (await categoryStore.isNameTaken(entryType.value, name.value, editingId || undefined)) {
      nameError.value = "已有同名分類";
      return;
    }
    if (isEditing) {
      await categoryStore.updateCategory({
        id: editingId,
        name: name.value,
        icon: icon.value,
        color: color.value,
      });
    } else {
      await categoryStore.addCategory({
        type: entryType.value,
        name: name.value,
        icon: icon.value,
        color: color.value,
      });
    }
    router.back();
  } catch (e) {
    console.error("儲存分類失敗", e);
  } finally {
    isSaving.value = false;
  }
}

function goToMove(): void {
  if (!isEditing || moveDisabledReason.value) return;
  router.push({ name: "category-move", params: { id: editingId } });
}

onMounted(async () => {
  await userStore.loadUser();
  // 共享（唯讀）模式不能管理分類
  if (userStore.isViewingShared) {
    router.replace("/categories");
    return;
  }
  if (!isEditing) return;

  await transactionStore.loadCategories();
  const found = transactionStore.categories.find(
    (c) => c.id === editingId && !c.is_deleted,
  );
  if (!found) {
    router.replace("/categories");
    return;
  }
  editingCategory.value = found;
  entryType.value = found.type;
  name.value = found.name;
  icon.value = found.icon ?? "";
  color.value = found.color ?? "";

  sameTypeCount.value = transactionStore.categories.filter(
    (c) =>
      c.type === found.type &&
      !c.is_deleted &&
      c.user_id === userStore.activeUserId,
  ).length;
  if (found.type !== "ASSET") {
    movableCount.value = (await categoryStore.getUsage(found.id)).movableCount;
  }
});
</script>

<style scoped>
.category-edit-page {
  display: flex;
  flex-direction: column;
  background: var(--bg-page);
}

.nav-title {
  font-size: 16px;
  font-weight: 700;
  color: var(--text-primary);
  white-space: nowrap;
  overflow: hidden;
  text-overflow: ellipsis;
}

.nav-text-btn {
  padding: 6px 10px;
  border: none;
  border-radius: 8px;
  background: transparent;
  color: var(--text-primary);
  font-size: 15px;
  font-weight: 600;
  cursor: pointer;
}

.nav-text-btn:disabled {
  color: var(--text-disabled);
  cursor: default;
}

.edit-content {
  padding: 8px 16px 60px;
}

.preview-section {
  display: flex;
  align-items: center;
  gap: 12px;
  padding: 12px 0 20px;
}

.preview-placeholder {
  width: 40px;
  height: 40px;
  border-radius: 10px;
  background: var(--bg-active);
  flex-shrink: 0;
}

.preview-name {
  font-size: 16px;
  font-weight: 600;
  color: var(--text-primary);
  word-break: break-word;
}

.preview-name--empty {
  color: var(--text-disabled);
}

.field-section {
  margin-bottom: 20px;
}

.field-label {
  margin-bottom: 8px;
  font-size: 14px;
  font-weight: 600;
  color: var(--text-secondary);
}

.name-input {
  box-sizing: border-box;
  width: 100%;
  padding: 12px;
  border: none;
  border-radius: 10px;
  background: var(--bg-card);
  color: var(--text-primary);
  font-size: 16px;
}

.name-input:read-only {
  color: var(--text-secondary);
}

.field-hint {
  margin: 6px 0 0;
  font-size: 13px;
  color: var(--text-secondary);
}

.field-error {
  margin: 6px 0 0;
  font-size: 13px;
  color: var(--state-danger);
}

.move-btn {
  width: 100%;
  padding: 12px;
  border: none;
  border-radius: 10px;
  background: var(--bg-active);
  color: var(--text-primary);
  font-size: 16px;
  font-weight: 600;
  cursor: pointer;
}

.move-btn:disabled {
  color: var(--text-disabled);
  cursor: default;
}
</style>
