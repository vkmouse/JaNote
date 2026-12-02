import {
  iconBank,
  iconBowlSteam,
  iconBread,
  iconBus,
  iconCandlestick,
  iconCat,
  iconChartLineUp,
  iconChartNoAxesColumnIncreasing,
  iconCoffee,
  iconCoin,
  iconCoins,
  iconCookie,
  iconDeviceMobile,
  iconDumbbell,
  iconGameController,
  iconGift,
  iconGlobeTrend,
  iconHandshake,
  iconHospital,
  iconHouseLine,
  iconLayers,
  iconMoney,
  iconPiggyBank,
  iconPlane,
  iconSalad,
  iconShareProfit,
  iconShield,
  iconShoppingBag,
  iconShoppingCart,
  iconSocial,
  iconSquaresFour,
  iconUtensils,
  iconWine,
} from "./icons";

/** 分類 icon 對照表：key 為 icon-*.svg 檔名去掉前綴與副檔名，共 33 個 */
export const categoryIconMap: Record<string, string> = {
  bread: iconBread,
  "bowl-steam": iconBowlSteam,
  utensils: iconUtensils,
  salad: iconSalad,
  coffee: iconCoffee,
  cookie: iconCookie,
  wine: iconWine,
  bus: iconBus,
  "shopping-bag": iconShoppingBag,
  "game-controller": iconGameController,
  "shopping-cart": iconShoppingCart,
  "house-line": iconHouseLine,
  dumbbell: iconDumbbell,
  hospital: iconHospital,
  social: iconSocial,
  gift: iconGift,
  "device-mobile": iconDeviceMobile,
  cat: iconCat,
  plane: iconPlane,
  shield: iconShield,
  "squares-four": iconSquaresFour,
  money: iconMoney,
  coin: iconCoin,
  handshake: iconHandshake,
  "piggy-bank": iconPiggyBank,
  "chart-line-up": iconChartLineUp,
  "chart-no-axes-column-increasing": iconChartNoAxesColumnIncreasing,
  "share-profit": iconShareProfit,
  candlestick: iconCandlestick,
  "globe-trend": iconGlobeTrend,
  layers: iconLayers,
  coins: iconCoins,
  bank: iconBank,
};

/** 分類 icon 選擇器的顯示順序（5 欄 7 列） */
export const CATEGORY_ICON_KEYS: string[] = Object.keys(categoryIconMap);

/** 分類顏色色盤（28 色，7 欄 4 列；依色相由暖到冷，灰色在最後） */
export const CATEGORY_COLOR_PALETTE: string[] = [
  "#FF6B6B",
  "#F9C0C0",
  "#F1948A",
  "#FF8C69",
  "#FFA07A",
  "#F8B88B",
  "#F5CBA7",
  "#FECE85",
  "#FAD7A0",
  "#F7DC6F",
  "#9FD8A0",
  "#A8D8B9",
  "#82E0AA",
  "#A8E6CF",
  "#98D8C8",
  "#A3E4D7",
  "#4ECDC4",
  "#80DEEA",
  "#45B7D1",
  "#85C1E2",
  "#AED6F1",
  "#7FA8D9",
  "#B0C4DE",
  "#C8B8E8",
  "#BB8FCE",
  "#D4B8E0",
  "#D7BDE2",
  "#CCD1D1",
];

/** 僅用於顯示 fallback；新增分類時不套用（使用者必須自己選） */
export const DEFAULT_CATEGORY_ICON = "squares-four";
export const DEFAULT_CATEGORY_COLOR = "#CCD1D1";

const HEX_COLOR_PATTERN = /^#[0-9A-Fa-f]{6}$/;

/** icon key 不在對照表內時回傳預設 svg（共享對象的資料不可信，需要這道保底） */
export function resolveCategoryIcon(icon: string | null | undefined): string {
  // 用 hasOwnProperty 判斷，避免 "constructor" 這類繼承來的屬性名稱被當成有效 key
  if (icon && Object.prototype.hasOwnProperty.call(categoryIconMap, icon)) {
    return categoryIconMap[icon] ?? iconSquaresFour;
  }
  return iconSquaresFour;
}

/** 色碼格式不符時回傳預設色 */
export function resolveCategoryColor(color: string | null | undefined): string {
  return color && HEX_COLOR_PATTERN.test(color) ? color : DEFAULT_CATEGORY_COLOR;
}
