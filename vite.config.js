import { defineConfig } from "vite";
import vue from "@vitejs/plugin-vue";
import tailwindcss from "@tailwindcss/vite";
import { VitePWA } from "vite-plugin-pwa";
import path from "path";
import fs from "fs";

// 把 public/gifs 內的檔名清單做成虛擬模組，新增 GIF 檔後不必手動維護清單
const lyricGifsPlugin = () => {
  const VIRTUAL_ID = "virtual:lyric-gifs";
  const RESOLVED_ID = "\0" + VIRTUAL_ID;
  const gifDir = path.resolve(__dirname, "public/gifs");

  const listGifs = () =>
    fs.existsSync(gifDir)
      ? fs
          .readdirSync(gifDir)
          .filter((file) => file.toLowerCase().endsWith(".gif"))
          .map((file) => file.slice(0, -4))
          .sort()
      : [];

  return {
    name: "lyric-gifs",
    resolveId: (id) => (id === VIRTUAL_ID ? RESOLVED_ID : null),
    load: (id) =>
      id === RESOLVED_ID
        ? `export default ${JSON.stringify(listGifs())};`
        : null,
    configureServer(server) {
      // 開發時新增/刪除 GIF 檔就重新整理清單
      const onChange = (file) => {
        if (!path.resolve(file).startsWith(gifDir)) return;
        const mod = server.moduleGraph.getModuleById(RESOLVED_ID);
        if (mod) server.moduleGraph.invalidateModule(mod);
        server.ws.send({ type: "full-reload" });
      };
      server.watcher.on("add", onChange);
      server.watcher.on("unlink", onChange);
    },
  };
};

const DAY = 24 * 60 * 60;

// 只快取本站指定目錄的靜態檔。後端 API（/srv_mygojuon/）與影片（/videos/）不可列入：
// 前者含登入後的個人資料，後者使用 range request
// （urlPattern 會被轉成字串寫進 sw.js，不能引用外部變數，所以由各規則直接傳入）
const staticCache = (
  urlPattern,
  handler,
  cacheName,
  maxEntries,
  maxAgeDays,
) => ({
  urlPattern,
  handler,
  options: {
    cacheName,
    expiration: { maxEntries, maxAgeSeconds: maxAgeDays * DAY },
    cacheableResponse: { statuses: [200] },
  },
});

const pwaPlugin = () =>
  VitePWA({
    // 新版 service worker 等所有分頁關閉後才接手，不強制重新整理，避免編輯到一半的內容遺失
    registerType: "prompt",
    injectRegister: false, // 由 src/main.js 註冊
    manifest: {
      id: "/",
      name: "日語50音學習網站",
      short_name: "日語50音",
      description:
        "日語50音互動學習平台，提供平假名、片假名書寫與聽力練習、歌曲及單字學習。",
      lang: "zh-TW",
      // source=pwa 由 src/main.js 的路由守衛轉到使用者上次的語言
      start_url: "/?source=pwa",
      scope: "/",
      display: "standalone",
      theme_color: "#ffffff",
      background_color: "#ffffff",
      categories: ["education"],
      icons: [
        { src: "/pwa/icon-192.png", sizes: "192x192", type: "image/png" },
        { src: "/pwa/icon-512.png", sizes: "512x512", type: "image/png" },
        {
          src: "/pwa/icon-maskable-512.png",
          sizes: "512x512",
          type: "image/png",
          purpose: "maskable",
        },
      ],
    },
    includeManifestIcons: false,
    workbox: {
      inlineWorkboxRuntime: true,
      cleanupOutdatedCaches: true,
      globPatterns: ["index.html", "assets/**/*.{js,css}", "images/*.svg"],
      globIgnores: ["assets/Backend-*"],
      // 換頁一律走網路，才能拿到後端 render_page 的 HTML 與最新版本；
      // 離線時才退回預先快取的 index.html
      navigateFallback: null,
      directoryIndex: null,
      runtimeCaching: [
        {
          urlPattern: ({ request, sameOrigin }) =>
            sameOrigin && request.mode === "navigate",
          handler: "NetworkOnly",
          options: { precacheFallback: { fallbackURL: "/index.html" } },
        },
        staticCache(
          ({ url, sameOrigin }) =>
            sameOrigin && url.pathname.startsWith("/fonts/"),
          "CacheFirst",
          "fonts",
          10,
          365,
        ),
        staticCache(
          ({ url, sameOrigin }) =>
            sameOrigin && url.pathname.startsWith("/sounds/"),
          "CacheFirst",
          "sounds",
          150,
          90,
        ),
        staticCache(
          ({ url, sameOrigin }) =>
            sameOrigin &&
            /^\/(images|thumbnails|gifs|cursors)\//.test(url.pathname),
          "StaleWhileRevalidate",
          "images",
          300,
          30,
        ),
      ],
    },
  });

export default defineConfig({
  plugins: [vue(), tailwindcss(), lyricGifsPlugin(), pwaPlugin()],
  resolve: {
    alias: {
      "@": path.resolve(__dirname, "./src"),
      "~": path.resolve(__dirname, "./src"),
    },
  },
  server: {
    // 預設 5173；可由 PORT 環境變數覆寫（預覽工具會指定）
    port: Number(process.env.PORT) || 5173,
  },
});
