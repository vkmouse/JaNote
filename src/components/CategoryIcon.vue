<script lang="ts">
export const categoryColorMap: Record<string, string> = {
  // 支出
  早餐: "#F7DC6F",
  午餐: "#FFA07A",
  晚餐: "#FF6B6B",
  飲品: "#4ECDC4",
  點心: "#F8B88B",
  酒類: "#BB8FCE",
  交通: "#45B7D1",
  購物: "#F1948A",
  娛樂: "#D7BDE2",
  日用品: "#98D8C8",
  房租: "#85C1E2",
  醫療: "#82E0AA",
  社交: "#FAD7A0",
  禮物: "#F9C0C0",
  數位: "#AED6F1",
  貓咪: "#A3E4D7",
  旅行: "#C8B8E8",
  保險: "#7FA8D9",
  運動: "#FF8C69",
  飲食: "#9FD8A0",
  其他: "#CCD1D1",
  // 收入
  薪水: "#A8D8B9",
  獎金: "#F5CBA7",
  交易: "#FECE85",
  投資: "#80DEEA",
  股息: "#B0C4DE",
  利息: "#D4B8E0",
  分潤: "#A8E6CF",
  // 資產
  國內證券: "#45B7D1",
  海外證券: "#F7DC6F",
  基金: "#F1948A",
  約當現金: "#82E0AA",
  信託: "#BB8FCE",
};

export function getCategoryColor(categoryName: string): string {
  return categoryColorMap[categoryName] ?? "#CCD1D1";
}
</script>

<script setup lang="ts">
import { computed } from "vue";
import type { Category, EntryType } from "../types";
import {
  iconBowlSteam,
  iconBread,
  iconBus,
  iconCat,
  iconChartLineUp,
  iconChartNoAxesColumnIncreasing,
  iconCoffee,
  iconCoin,
  iconCookie,
  iconDeviceMobile,
  iconGameController,
  iconGift,
  iconHandshake,
  iconHospital,
  iconHouseLine,
  iconMoney,
  iconPiggyBank,
  iconPlane,
  iconShoppingBag,
  iconShoppingCart,
  iconSocial,
  iconSquaresFour,
  iconUtensils,
  iconWine,
  iconShareProfit,
  iconShield,
  iconDumbbell,
  iconSalad,
  iconCandlestick,
  iconGlobeTrend,
  iconLayers,
  iconCoins,
  iconBank,
} from "../utils/icons";
import {
  DEFAULT_CATEGORY_COLOR,
  resolveCategoryColor,
  resolveCategoryIcon,
} from "../utils/categoryIcons";

const props = defineProps<{
  categoryName: string;
  /** 分類；有 icon、color 時優先於名稱對照表 */
  category?: Category | null;
  /** 直接指定 icon key（優先於 category） */
  icon?: string | null;
  /** 直接指定色碼（優先於 category） */
  color?: string | null;
  colorMode?: "category" | "type";
  entryType?: EntryType;
}>();

const categoryIconMap: Record<string, string> = {
  早餐: iconBread,
  午餐: iconBowlSteam,
  晚餐: iconUtensils,
  飲品: iconCoffee,
  點心: iconCookie,
  酒類: iconWine,
  交通: iconBus,
  購物: iconShoppingBag,
  娛樂: iconGameController,
  日用品: iconShoppingCart,
  房租: iconHouseLine,
  醫療: iconHospital,
  社交: iconSocial,
  禮物: iconGift,
  數位: iconDeviceMobile,
  貓咪: iconCat,
  旅行: iconPlane,
  保險: iconShield,
  運動: iconDumbbell,
  飲食: iconSalad,
  其他: iconSquaresFour,
  薪水: iconMoney,
  獎金: iconCoin,
  交易: iconHandshake,
  投資: iconPiggyBank,
  股息: iconChartLineUp,
  利息: iconChartNoAxesColumnIncreasing,
  分潤: iconShareProfit,
  國內證券: iconCandlestick,
  海外證券: iconGlobeTrend,
  基金: iconLayers,
  約當現金: iconCoins,
  信託: iconBank,
};

const iconKey = computed(() => props.icon ?? props.category?.icon);
const colorValue = computed(() => props.color ?? props.category?.color);

const iconSvg = computed(() => {
  if (iconKey.value) return resolveCategoryIcon(iconKey.value);
  return categoryIconMap[props.categoryName] ?? iconSquaresFour;
});

/** 分類色：有傳 color 用 color（含格式保底），否則退回名稱對照表 */
const categoryColor = computed<string | undefined>(() => {
  if (colorValue.value) return resolveCategoryColor(colorValue.value);
  return categoryColorMap[props.categoryName];
});

const bgColor = computed<string | undefined>(() => {
  if (props.colorMode === "category") {
    return (categoryColor.value ?? DEFAULT_CATEGORY_COLOR) + "4D";
  }
  if (props.colorMode === "type") {
    return props.entryType === "INCOME"
      ? "var(--janote-income-light)"
      : "var(--janote-expense-light)";
  }
  return undefined;
});

const borderStyle = computed<string | undefined>(() => {
  if (props.colorMode === "type") {
    return props.entryType === "INCOME"
      ? "2px solid var(--janote-income)"
      : "2px solid var(--janote-expense)";
  }
  if (props.colorMode === "category") {
    if (!categoryColor.value) return undefined;
    return `2px solid ${categoryColor.value}`;
  }
  return undefined;
});
</script>

<template>
  <div
    class="category-icon-root"
    :style="{
      ...(bgColor ? { backgroundColor: bgColor } : {}),
      ...(borderStyle ? { border: borderStyle } : {}),
    }"
    v-html="iconSvg"
  ></div>
</template>

<style scoped>
.category-icon-root {
  width: 40px;
  height: 40px;
  border-radius: 10px;
  display: flex;
  align-items: center;
  justify-content: center;
  flex-shrink: 0;
}

.category-icon-root :deep(svg) {
  width: 24px;
  height: 24px;
  color: var(--text-primary);
}
</style>
