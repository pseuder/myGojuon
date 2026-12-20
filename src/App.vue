<template>
  <el-config-provider :locale="elLocale">
  <div class="h-full w-full">
    <NavBar />

    <main class="content p-2 md:p-4 lg:p-6">
      <!-- 文字瀑布 -->
      <!-- <div ref="textContainer" class="text-fall-container"></div> -->
      <div
        class="main-component relative h-fit"
        :class="{
          'wide-layout': isWideLayout,
          'song-layout': isSongLayout,
          'fill-layout': isFillLayout,
        }"
      >
        <router-view v-slot="{ Component }">
          <keep-alive include="SongOverview">
            <component :is="Component" />
          </keep-alive>
        </router-view>
      </div>
    </main>
  </div>
  </el-config-provider>
</template>

<script setup>
import { ref, computed, onMounted, watch, toRef } from "vue";
import { useRoute } from "vue-router";
import { stripLangPrefix } from "@/composables/useLocalePath.js";
import NavBar from "@/components/NavBar.vue";

/*-- Element Plus 元件內建文字跟著介面語言切換 --*/
import { useI18n } from "vue-i18n";
import elZhTw from "element-plus/es/locale/lang/zh-tw";
import elEn from "element-plus/es/locale/lang/en";
import elJa from "element-plus/es/locale/lang/ja";
const EL_LOCALES = { "zh-TW": elZhTw, en: elEn, ja: elJa };
const { locale } = useI18n();
const elLocale = computed(() => EL_LOCALES[locale.value] ?? elZhTw);

/*-- 全域設定 --*/
import { useSettingsStore, useAuthStore } from "@/stores/index.js";
const settingsStore = useSettingsStore();
const authStore = useAuthStore();

/*-- 文字瀑布 --*/
import { useTextWaterfall } from "@/composables/useTextWaterfall";
const textContainer = ref(null);
useTextWaterfall(textContainer, toRef(settingsStore, "textfall"));

/*-- 可視高度（處理 iOS Safari 網址列收合後高度沒更新的問題）--*/
import { useAppHeight } from "@/composables/useAppHeight";
useAppHeight();

const route = useRoute();

const isWideLayout = computed(
  () =>
    route.path.includes("/SongOverview") ||
    route.path.includes("/Backend") ||
    route.path.includes("/backend") ||
    route.path.includes("/S/") ||
    route.path.includes("/s/") ||
    route.path.includes("/VocabStudy") ||
    isVocabSetsList.value,
);

const isSongLayout = computed(() => route.path.includes("/SongPractice"));

// 只有單字集列表本身，不含 /VocabSets/create、/VocabSets/:id/edit
const isVocabSetsList = computed(() =>
  /^\/VocabSets\/?$/.test(stripLangPrefix(route.path)),
);

// 頁面自己分配高度（內部區塊各自捲動），外框撐滿可視高度
const isFillLayout = computed(
  () => route.path.includes("/VocabStudy") || isVocabSetsList.value,
);

/*-- 鼠標樣式 --*/
watch(
  () => settingsStore.cursorTheme,
  (theme) => {
    document.documentElement.dataset.cursorTheme = theme;
  },
  { immediate: true },
);

onMounted(() => {
  authStore.fetchFreePredictTimes();
});
</script>

<style>
.content {
  height: calc(100% - 60px);
  overflow-y: auto;
  background-image: url("/images/gojuon-writing.jpg");
  background-size: cover;
  background-position: center;
  position: relative;
}

.main-component {
  position: relative;
  background-color: rgba(255, 255, 255, 0.9);
  border-radius: 10px;
  z-index: 2;
  max-width: 1000px;
  margin: auto;
}

.wide-layout {
  max-width: 95vw;
}

@media (min-width: 1024px) {
  .wide-layout {
    height: 100%;
  }
}

.song-layout {
  max-width: 95vw;
}

.fill-layout {
  height: 100%;
}

@media (min-width: 1024px) {
  .song-layout {
    height: 90%;
    width: 100%;
  }
}

.text-fall-container {
  position: absolute;
  top: 0;
  left: 0;
  width: 100%;
  height: 100%;
  overflow: hidden;
  pointer-events: none;
  z-index: 1;
}

.falling-text {
  position: absolute;
  color: rgba(120, 100, 200);
  animation: fall linear infinite;
  white-space: nowrap;
  user-select: none;
}

@keyframes fall {
  0% {
    transform: translateY(0);
    opacity: 0;
  }
  10% {
    opacity: 1;
  }
  100% {
    transform: translateY(120vh);
    opacity: 0;
  }
}
</style>
