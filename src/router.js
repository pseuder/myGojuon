import { createRouter, createWebHistory } from "vue-router";
import {
  LANG_PREFIXES,
  getPathLang,
  stripLangPrefix,
  toLangPath,
} from "@/composables/useLocalePath.js";

const SITE_BASE = "https://mygojuon.com";

// 有多語版本的頁面：中文為無前綴網址，另外自動產生 /en、/ja 前綴的路由
const localizedRoutes = [
  { path: "/", component: () => import("@/views/Home.vue") },
  {
    path: "/WritingPractice",
    component: () => import("@/views/WritingPractice.vue"),
  },
  {
    path: "/ListeningPractice",
    component: () => import("@/views/ListeningPractice.vue"),
  },
  {
    path: "/SongOverview",
    component: () => import("@/views/SongOverview.vue"),
    // 每位歌手是獨立可索引的頁面，canonical / hreflang 需保留 ?artist=
    meta: { canonicalQuery: ["artist"] },
  },
  {
    path: "/SongPractice/:uid",
    name: "songPractice",
    component: () => import("@/views/SongPractice.vue"),
  },
  {
    path: "/Tools",
    component: () => import("@/views/Tools.vue"),
  },
  {
    path: "/VocabSets",
    component: () => import("@/views/VocabSets.vue"),
    meta: { noindex: true },
  },
  {
    path: "/VocabSets/create",
    component: () => import("@/views/VocabEdit.vue"),
    meta: { noindex: true },
  },
  {
    path: "/VocabSets/:id(\\d+)/edit",
    component: () => import("@/views/VocabEdit.vue"),
    meta: { noindex: true },
  },
  {
    path: "/VocabStudy",
    component: () => import("@/views/VocabStudy.vue"),
    meta: { noindex: true },
  },
  // 練習中 / 結果頁：進度存在 localStorage，重新整理後可接著練
  {
    path: "/VocabStudy/session",
    component: () => import("@/views/VocabStudySession.vue"),
    meta: { noindex: true },
  },
  // 註冊 / 登入 / 個人資料；驗證信連結為 /Profile?verify=<token>
  {
    path: "/Profile",
    component: () => import("@/views/Profile.vue"),
    meta: { noindex: true },
  },
];

// 前綴語言的路由：路徑加上前綴，有名稱的路由加上語言後綴（例如 songPracticeJa）避免重名
const prefixedRoutes = Object.entries(LANG_PREFIXES).flatMap(([lang, prefix]) =>
  localizedRoutes.map((route) => ({
    ...route,
    path: route.path === "/" ? prefix : `${prefix}${route.path}`,
    ...(route.name && {
      name: `${route.name}${lang[0].toUpperCase()}${lang.slice(1)}`,
    }),
  })),
);

const routes = [
  ...localizedRoutes,
  ...prefixedRoutes,
  // 只有中文版的頁面（沒有語言之分）
  {
    path: "/S/:video_id",
    name: "songEdit",
    component: () => import("@/views/SongEdit.vue"),
    meta: { noindex: true },
  },
  {
    path: "/Backend",
    component: () => import("@/views/Backend.vue"),
    meta: { noindex: true },
  },
  // 歌曲輸入頁：僅管理員使用，沒有入口，直接輸入網址進入
  {
    path: "/SongInbox",
    component: () => import("@/views/SongInbox.vue"),
    meta: { noindex: true },
  },
  // 舊網址相容
  { path: "/index.html", redirect: "/" },
  // 404：保留原網址、顯示找不到頁面並標記 noindex，不再轉址回首頁
  {
    path: "/:pathMatch(.*)*",
    name: "notFound",
    component: () => import("@/views/NotFound.vue"),
    meta: { noindex: true },
  },
];

const router = createRouter({
  history: createWebHistory(),
  routes,
});

// 依路由切換 <meta name="robots"> 與 canonical
const setRobotsMeta = (noindex) => {
  let tag = document.querySelector('meta[name="robots"]');
  if (noindex) {
    if (!tag) {
      tag = document.createElement("meta");
      tag.setAttribute("name", "robots");
      document.head.appendChild(tag);
    }
    tag.setAttribute("content", "noindex, nofollow");
  } else if (tag) {
    tag.remove();
  }
};

const OG_LOCALES = { "zh-TW": "zh_TW", en: "en_US", ja: "ja_JP" };

// 取得或建立 <head> 內的單一標籤
const upsertHead = (selector, create) => {
  let el = document.querySelector(selector);
  if (!el) {
    el = create();
    document.head.appendChild(el);
  }
  return el;
};

// 設定各語言互為 alternate 的 hreflang（只在其他語言也有對應頁面時輸出）
const setHreflang = (zhPath, hasAlternates, search = "") => {
  document.querySelectorAll("link[hreflang]").forEach((el) => el.remove());
  if (!hasAlternates) return;
  [
    ["zh-TW", zhPath],
    ...Object.keys(LANG_PREFIXES).map((lang) => [lang, toLangPath(zhPath, lang)]),
    ["x-default", zhPath],
  ].forEach(([lang, path]) => {
    const link = document.createElement("link");
    link.rel = "alternate";
    link.hreflang = lang;
    link.href = `${SITE_BASE}${path}${search}`;
    document.head.appendChild(link);
  });
};

const buildCanonicalSearch = (to) => {
  const keys = to.meta.canonicalQuery || [];
  const params = new URLSearchParams();
  keys.forEach((k) => {
    const v = to.query[k];
    if (v != null && v !== "") params.set(k, String(v));
  });
  const qs = params.toString();
  return qs ? `?${qs}` : "";
};

router.afterEach((to) => {
  const noindex = Boolean(to.meta.noindex);
  setRobotsMeta(noindex);

  const zhPath = stripLangPrefix(to.path);

  upsertHead('meta[property="og:locale"]', () => {
    const m = document.createElement("meta");
    m.setAttribute("property", "og:locale");
    return m;
  }).setAttribute("content", OG_LOCALES[getPathLang(to.path)]);

  if (noindex) {
    document.querySelector('link[rel="canonical"]')?.remove();
    setHreflang(zhPath, false);
    return;
  }

  // 只保留路由宣告為「內容不同」的 query（例如歌手頁 ?artist=），其餘參數一律略過
  const search = buildCanonicalSearch(to);

  // canonical 指向自己：各語言是不同語言的頁面，不是重複內容
  upsertHead('link[rel="canonical"]', () => {
    const l = document.createElement("link");
    l.rel = "canonical";
    return l;
  }).setAttribute("href", `${SITE_BASE}${to.path}${search}`);

  // 前綴路由由 localizedRoutes 一起產生，有英文版就代表各語言版本都有
  const hasAlternates =
    router.resolve(toLangPath(zhPath, "en")).name !== "notFound";
  setHreflang(zhPath, hasAlternates, search);
});

export default router;
