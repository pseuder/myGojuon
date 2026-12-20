import { useRoute } from "vue-router";

// 中文（zh-TW）沒有前綴；其他語言以網址前綴區分，例如 /en/Tools、/ja/Tools
export const LANG_PREFIXES = { en: "/en", ja: "/ja" };
export const PREFIXED_LANGS = Object.keys(LANG_PREFIXES);
export const DEFAULT_LANG = "zh-TW";
export const SUPPORTED_LANGS = [DEFAULT_LANG, ...PREFIXED_LANGS];

export const LANG_PREFIX = new RegExp(
  `^\\/(${PREFIXED_LANGS.join("|")})(?=\\/|$)`,
);

// 網址所屬語言：有前綴回傳 en / ja，否則為中文
export const getPathLang = (path) => path.match(LANG_PREFIX)?.[1] ?? DEFAULT_LANG;

// 去掉語言前綴，取得中文版路徑
export const stripLangPrefix = (path) => path.replace(LANG_PREFIX, "") || "/";

// 取得某路徑在指定語言下的版本（只處理路徑，不含 query / hash）
export const toLangPath = (path, lang) => {
  const zhPath = stripLangPrefix(path);
  const prefix = LANG_PREFIXES[lang];
  if (!prefix) return zhPath;
  return zhPath === "/" ? prefix : `${prefix}${zhPath}`;
};

// 依目前網址的語言前綴，替站內路徑補上相同前綴，避免從英文/日文頁點連結跳回中文版
export function useLocalePath() {
  const route = useRoute();
  return (path) => {
    const lang = getPathLang(route.path);
    if (lang === DEFAULT_LANG) return path;
    if (getPathLang(path) !== DEFAULT_LANG) return path;
    return toLangPath(path, lang);
  };
}
