import { createApp } from "vue";
import { createPinia } from "pinia";
import piniaPluginPersistedstate from "pinia-plugin-persistedstate";
import { createI18n } from "vue-i18n";
import ElementPlus from "element-plus";
import vue3GoogleLogin from "vue3-google-login";

import "./style.css";

/* APP */
import App from "./App.vue";
const app = createApp(App);

/* router */
import router from "./router.js";
app.use(router);

/* Pinia 全域管理 */
const pinia = createPinia();
pinia.use(piniaPluginPersistedstate);
app.use(pinia);

/* i18n */
import {
  DEFAULT_LANG,
  SUPPORTED_LANGS,
  getPathLang,
  toLangPath,
} from "@/composables/useLocalePath.js";
import TW from "./locales/TW.json";
import EN from "./locales/EN.json";
import JA from "./locales/JA.json";
// 讀取 store 語言設定（不認得的值退回中文）
import { useSettingsStore } from "@/stores/settings";
const settingsStore = useSettingsStore();
const locale = SUPPORTED_LANGS.includes(settingsStore.language)
  ? settingsStore.language
  : DEFAULT_LANG;
const i18n = createI18n({
  legacy: false,
  locale: locale,
  fallbackLocale: DEFAULT_LANG,
  messages: {
    "zh-TW": TW,
    en: EN,
    ja: JA,
  },
});
app.use(i18n);

// 網址決定介面語言：/en、/ja 開頭為英文、日文；有多語對應頁的中文網址則切回中文。
// 只有中文版的頁面（例如後台）沒有語言之分，沿用使用者目前的語言設定。
router.beforeEach((to) => {
  let lang = getPathLang(to.path);
  if (
    lang === DEFAULT_LANG &&
    (to.name === "notFound" ||
      router.resolve(toLangPath(to.path, "en")).name === "notFound")
  ) {
    lang = null;
  }
  if (lang && i18n.global.locale.value !== lang) {
    i18n.global.locale.value = lang;
    settingsStore.language = lang;
  }
  document.documentElement.lang = i18n.global.locale.value;
});

/* 第三方套件 */
app.use(ElementPlus);
app.use(vue3GoogleLogin, {
  clientId: import.meta.env.VITE_GOOGLE_CLIENT_ID,
});

/* Mount */
app.mount("#app");
