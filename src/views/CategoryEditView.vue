<template>
  <section class="category-edit-page">
    <TopNavigation>
      <template #left><NavBack /></template>
      <template #center>
        <span class="nav-title">{{ pageTitle }}</span>
      </template>
    </TopNavigation>

    <div class="edit-content page">
      <!-- 三個區塊各自固定高度：圖示（超出時內部捲動）、顏色、名稱與儲存，互相不會推擠 -->
      <div class="icon-section">
        <div class="field-label">圖示</div>
        <CategoryIconPicker v-model="icon" />
      </div>

      <div class="color-section">
        <div class="field-label">顏色</div>
        <CategoryColorPicker v-model="color" />
      </div>

      <!-- 預覽與名稱：未選 icon、顏色時為灰色佔位 -->
      <div class="name-section">
        <div class="name-row">
          <CategoryIcon
            v-if="icon || color"
            category-name=""
            :icon="icon"
            :color="color"
            color-mode="category"
          />
          <div v-else class="preview-placeholder"></div>
          <input
            v-model="name"
            class="name-input"
            type="text"
            placeholder="分類名稱"
            aria-label="分類名稱"
            :readonly="isNameLocked"
            @input="nameError = ''"
          />
        </div>
        <p v-if="isNameLocked" class="field-hint name-message">「其他」不可改名</p>
        <p v-if="nameError" class="field-error name-message">{{ nameError }}</p>
      </div>

      <div class="bottom-action">
        <button
          type="button"
          class="primary-btn"
          :disabled="!canSave || isSaving"
          @click="save"
        >
          儲存
        </button>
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
import { useCategoryStore } from "../stores/categoryStore";
import { useCategoryPageGuard } from "../composables/useCategoryPageGuard";
import { ENTRY_TYPE_LABELS } from "../utils/categoryLookup";
import type { Category, EntryType } from "../types";

const router = useRouter();
const route = useRoute();
const userStore = useUserStore();
const categoryStore = useCategoryStore();
const { ensureCanManage, loadCategory } = useCategoryPageGuard();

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

const pageTitle = computed(
  () => `${isEditing ? "編輯" : "新增"}${ENTRY_TYPE_LABELS[entryType.value]}分類`,
);

/** 「其他」（支出、收入）名稱唯讀 */
const isNameLocked = computed(
  () => !!editingCategory.value && categoryStore.isLockedCategory(editingCategory.value),
);

/** 名稱、icon、顏色三者都有值才可儲存 */
const canSave = computed(
  () => name.value.trim() !== "" && icon.value !== "" && color.value !== "",
);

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

onMounted(async () => {
  if (!(await ensureCanManage())) return;
  if (!isEditing) return;

  const found = await loadCategory(editingId);
  if (!found) return;
  editingCategory.value = found;
  entryType.value = found.type;
  name.value = found.name;
  icon.value = found.icon ?? "";
  color.value = found.color ?? "";
});
</script>

<style scoped>
.category-edit-page {
  display: flex;
  flex-direction: column;
  height: 100vh;
  /* 手機瀏覽器網址列會讓 100vh 比可視高度高，底部按鈕被推出畫面；支援時改用動態視窗高度 */
  height: 100dvh;
  background: var(--bg-page);
  overflow: hidden;
}

.edit-content {
  flex: 1;
  display: flex;
  flex-direction: column;
  min-height: 0;
  overflow: hidden;
}

/* 儲存鈕固定貼在底部：高螢幕多出的空間留在名稱區塊與按鈕之間，三個區塊維持緊鄰；
   底部留白與其他頁面的底部操作列一致（24px） */
.bottom-action {
  margin-top: auto;
  padding-bottom: calc(24px + env(safe-area-inset-bottom));
}

/* 圖示區塊：固定高度的視窗，圖示再多也只在區塊內捲動，不推動下方 */
.icon-section {
  flex: 1 1 0;
  min-height: 120px;
  max-height: 300px;
  overflow-y: auto;
  padding: 0 12px 12px;
  border-bottom: 2px solid var(--border-primary);
}

/* 顏色區塊：色盤固定 28 色（7 欄 4 列），高度固定不收縮 */
.color-section {
  flex-shrink: 0;
  padding: 0 12px 12px;
  border-bottom: 2px solid var(--border-primary);
}

.field-label {
  padding: 12px 4px 8px;
  font-size: 14px;
  font-weight: 600;
  color: var(--text-secondary);
}

/* 名稱區塊：預留一行提示／錯誤訊息的高度，訊息出現時不會推動其他區塊 */
.name-section {
  flex-shrink: 0;
  padding: 8px 16px;
  min-height: 86px;
  border-bottom: 2px solid var(--border-primary);
}

.name-row {
  display: flex;
  align-items: center;
  gap: 12px;
}

.preview-placeholder {
  width: 40px;
  height: 40px;
  border-radius: 10px;
  background: var(--bg-active);
  flex-shrink: 0;
}

.name-input {
  flex: 1;
  min-width: 0;
  padding: 8px;
  border: 2px solid var(--text-disabled);
  border-radius: 10px;
  background: var(--bg-card);
  color: var(--text-primary);
  font-size: 16px;
  outline: none;
}

.name-input:focus {
  border-color: var(--border-primary);
}

.name-input:read-only {
  color: var(--text-secondary);
}

.name-message {
  margin-top: 6px;
  line-height: 20px;
}

.field-hint {
  font-size: 13px;
  color: var(--text-secondary);
}

.field-error {
  font-size: 13px;
  color: var(--state-danger);
}
</style>
