<template>
  <ContactForm :visible="showContactForm" @close="showContactForm = false" />

  <el-popover placement="bottom" :width="233" trigger="hover">
    <div class="flex h-fit flex-col gap-2">
      <NavUserMenu />
    </div>
    <template #reference>
      <el-button
        style="font-size: 28px; color: black"
        class="transition-transform hover:scale-110"
        :icon="User"
        circle
        plain
        link
      />
    </template>
  </el-popover>

  <el-popover placement="bottom" :width="236" trigger="hover">
    <div class="flex flex-col gap-2">
      <!-- 切換語言 -->
      <div class="flex flex-col gap-1">
        <span class="text-sm">{{ t("language") }}</span>
        <el-segmented
          :model-value="locale"
          :options="languageOptions"
          block
          class="language-segmented"
          @change="handleLanguageSelect"
        />
      </div>

      <!-- 鼠標樣式 -->
      <div class="items-center gap-2">
        <span class="w-[88px] shrink-0 text-sm">{{ t("cursor_style") }}</span>
        <div class="grid grid-cols-5 gap-1">
          <button
            v-for="theme in cursorThemes"
            :key="theme.value"
            type="button"
            class="flex items-center justify-center rounded border py-1 transition-colors"
            :class="
              settingsStore.cursorTheme === theme.value
                ? 'border-[#13ce66]'
                : 'border-gray-200'
            "
            :title="theme.value === 'default' ? t('cursor_default') : theme.label"
            @click="handleCursorThemeChange(theme.value)"
          >
            <!-- 預設：系統原生鼠標，沒有對應圖片 -->
            <svg
              v-if="theme.value === 'default'"
              viewBox="0 0 24 24"
              class="h-6 w-6"
              aria-hidden="true"
            >
              <path
                d="M6 3v16l4-3.8 2.6 5.8 2.8-1.2-2.6-5.7H18.5z"
                fill="#fff"
                stroke="#000"
                stroke-width="1.5"
                stroke-linejoin="round"
              />
            </svg>
            <img
              v-else
              :src="`/cursors/${theme.value}/default.png`"
              class="h-6 w-6 object-contain"
            />
          </button>
        </div>
      </div>

      <!-- 文字瀑布 -->
      <!-- <div>
        <div class="flex items-center gap-2">
          <span class="text-sm shrink-0 w-[88px]">{{
            t("text_waterfall")
          }}</span>
          <el-switch
            v-model="settingsStore.textfall"
            @change="handleTextfallChange"
            style="width: 100% !important"
            width="100%"
            size="large"
          />
        </div>
      </div> -->
      <!-- 回饋按鈕 -->
      <div>
        <div class="flex items-center gap-2">
          <el-button
            type="warning"
            :title="t('anonymous_feedback')"
            class="w-full"
            @click="showContactForm = !showContactForm"
          >
            {{ t("anonymous_feedback") }}
          </el-button>
        </div>
      </div>

      <!-- 重置網站 -->
      <div>
        <div class="flex items-center gap-2">
          <el-button type="info" class="w-full" @click="handleResetWebsite">
            {{ t("reset_preference") }}
          </el-button>
        </div>
      </div>
    </div>

    <template #reference>
      <el-button
        style="font-size: 28px; color: black"
        class="transition-transform hover:scale-110"
        :icon="Menu"
        circle
        plain
        link
      />
    </template>
  </el-popover>
</template>

<script setup>
import { ref, watch } from "vue";

import { User, Menu } from "@element-plus/icons-vue";
import ContactForm from "@/components/ContactForm.vue";
import NavUserMenu from "@/components/NavUserMenu.vue";

import { useSettingsStore } from "@/stores/index.js";
const settingsStore = useSettingsStore();

import { useApi } from "@/composables/useApi.js";
const MYAPI = useApi();

import { ElMessageBox } from "element-plus";

import { useI18n } from "vue-i18n";
const { t, locale } = useI18n();

import { useRouter, useRoute } from "vue-router";
import { toLangPath } from "@/composables/useLocalePath.js";
const router = useRouter();
const route = useRoute();

const showContactForm = ref(false);
const showFloatingButton = ref(true);

// 語言名稱固定用各語言自己的寫法，切換到任何語言都看得懂
const languageOptions = [
  { label: "中文", value: "zh-TW" },
  { label: "English", value: "en" },
  { label: "日本語", value: "ja" },
];

const cursorThemes = [
  { value: "default" },
  { value: "reze", label: "Reze" },
  { value: "doro", label: "Doro" },
  { value: "rana", label: "Rana" },
  { value: "lucy", label: "Lucy" },
  { value: "zutomayo", label: "Zutomayo" },
  { value: "femme", label: "Femme" },
  { value: "saki", label: "Saki" },
  { value: "reimu", label: "Reimu" },
  { value: "rem", label: "Rem" },
];

watch(locale, (newValue) => {
  settingsStore.language = newValue;
});

// 使用者手動切換語言：有對應語言網址的頁面就導過去（由路由守衛切換語言），
// 否則只切換介面語言。紀錄只在手動切換時送出，不含因網址自動切換的情況。
const handleLanguageSelect = (lang) => {
  if (lang === locale.value) return;
  MYAPI.post("/activity_log", {
    c1: "setting",
    c2: "language_change",
    c3: lang,
  });
  const target = toLangPath(route.path, lang);
  if (router.resolve(target).name !== "notFound") {
    router.push({ path: target, query: route.query, hash: route.hash });
  } else {
    locale.value = lang;
  }
};

const handleLocaleChange = () => {
  // 在行動裝置切換語言時重整頁面以免跑版
  const isMobile = /mobile|android|iphone|ipad|ipod|phone|tablet/i.test(
    navigator.userAgent.toLowerCase(),
  );
  const isNarrow = window.innerWidth < 800;

  if (isMobile && isNarrow) {
    setTimeout(() => location.reload(), 500);
  }
};

const handleTextfallChange = (newValue) => {
  settingsStore.textfall = newValue;
};

// Event: 切換鼠標樣式
const handleCursorThemeChange = (themeValue) => {
  settingsStore.cursorTheme = themeValue;
  MYAPI.post("/activity_log", {
    c1: "setting",
    c2: "cursor_change",
    c3: themeValue,
  });
};

const handleResetWebsite = () => {
  ElMessageBox.confirm(t("reset_preference_confirm"), t("reset_preference"), {
    confirmButtonText: t("confirm"),
    cancelButtonText: t("cancel"),
    type: "warning",
  }).then(async () => {
    try {
      await MYAPI.post("/activity_log", {
        c1: "setting",
        c2: "reset_preference",
        c3: "",
      });
    } catch (error) {
      console.error(error);
    }
    localStorage.clear();
    location.reload(true);
  });
};
</script>

<style scoped>
.language-segmented {
  --el-segmented-item-selected-bg-color: #13ce66;
}
.language-segmented :deep(.el-segmented__item) {
  padding: 0 4px;
}
</style>
