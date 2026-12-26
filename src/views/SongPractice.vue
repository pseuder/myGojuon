<template>
  <div
    class="mb-20 flex h-full flex-col lg:mb-0 lg:overflow-hidden"
    id="myElement"
  >
    <div
      v-if="currentVideo"
      class="flex h-full flex-col gap-4 px-4 py-4 md:px-10 lg:flex-row lg:gap-0"
    >
      <!-- 影片播放器+功能列 -->
      <div
        class="flex h-full flex-col"
        :style="{ width: isMobile ? '100%' : `${songStore.leftWidth}%` }"
      >
        <div class="shrink-0">
          <!-- 影片標題＋作者 -->
          <h1 class="gradient-text-tech-animated text-3xl font-bold">
            {{ currentVideo.name }} - {{ currentVideo.artists }}
          </h1>
          <!-- 標籤 -->
          <div
            v-if="currentVideo.tags"
            class="mb-4 flex flex-wrap items-center gap-2"
          >
            <SongTag
              v-for="tag in parseTags(currentVideo.tags)"
              :key="tag"
              :tag="tag"
            />
          </div>
        </div>

        <!-- 影片播放器 -->
        <div
          id="player-container"
          ref="playerContainerRef"
          data-nosnippet
          class="flex-1 overflow-auto"
          :style="
            isPlayerFloating ? { minHeight: `${playerNaturalHeight}px` } : {}
          "
        >
          <div
            class="h-full w-full"
            :class="{
              'floating-player': isPlayerFloating,
              'is-dragging': isPlayerDragging,
            }"
            :style="floatingPlayerStyle"
          >
            <!-- 拖曳把手：向左/向右拖可將懸浮播放器收起 -->
            <div
              v-show="isPlayerFloating"
              class="player-drag-handle"
              @pointerdown="onPlayerDragStart"
              @pointermove="onPlayerDragMove"
              @pointerup="onPlayerDragEnd"
              @pointercancel="onPlayerDragEnd"
            >
              <span class="player-drag-grip"></span>
            </div>

            <!-- 收起後露出的小標籤：點一下或往回拖就能拉出來 -->
            <div
              v-show="isPlayerFloating && playerHiddenSide"
              class="player-peek-tab"
              :class="playerHiddenSide === 'left' ? 'is-left' : 'is-right'"
              @pointerdown="onPlayerDragStart"
              @pointermove="onPlayerDragMove"
              @pointerup="onPlayerDragEnd"
              @pointercancel="onPlayerDragEnd"
            >
              {{ playerHiddenSide === "left" ? "›" : "‹" }}
            </div>

            <div
              id="player"
              ref="playerRef"
              class="aspect-video w-full lg:h-full"
            ></div>
          </div>
        </div>

        <!-- 功能列 -->
        <div class="mt-2 flex shrink-0 flex-col gap-2">
          <!-- 來源資訊：有填才顯示，一筆一個 -->
          <el-alert
            v-for="item in songRefs"
            :key="item.field"
            class="song-note"
            type="success"
          >
            <p class="break-all">
              {{ t(item.labelKey) }}:
              <template v-for="(part, i) in item.parts" :key="i">
                <a
                  v-if="part.isLink"
                  :href="part.value"
                  target="_blank"
                  rel="noopener noreferrer"
                  class="underline"
                  >{{ part.value }}</a
                >
                <template v-else>{{ part.value }}</template>
              </template>
            </p>
          </el-alert>
          <el-alert v-if="currentVideo.remark" class="song-note" type="success">
            <p class="wrap-break-word">
              {{ currentVideo.remark }}
            </p>
          </el-alert>

          <div class="flex h-full w-full flex-col items-center gap-2">
            <div class="flex w-full flex-row items-center gap-2">
              <div class="flex flex-1 items-center gap-4">
                <!-- <el-tooltip
                  :content="t('click_kana_to_play_sound')"
                  placement="top"
                >
                  <img
                    src="/images/question.png"
                    alt=""
                    class="h-6 w-6"
                    :title="t('report_lyric_issue')"
                    @click="openLyricReport"
                  />
                </el-tooltip> -->

                <!-- 播放設定：速度 / 歌詞偏移 / 歌詞大小 -->
                <el-popover
                  trigger="hover"
                  placement="bottom-start"
                  :width="240"
                >
                  <template #reference>
                    <el-icon color="#E6A23C" size="24px"><Setting /></el-icon>
                  </template>
                  <div class="flex flex-col gap-3">
                    <div class="flex flex-row justify-between">
                      <!-- 羅馬字開關 -->
                      <div class="flex items-center justify-between">
                        <span class="text-sm text-gray-500">{{
                          t("show_romaji")
                        }}</span>
                        <el-switch v-model="songStore.showRomaji" />
                      </div>

                      <!-- 重置設定 -->
                      <div class="flex justify-end">
                        <el-link
                          :icon="RefreshLeft"
                          @click="resetSongSettings"
                          underline="never"
                          >{{ t("reset_song_settings") }}</el-link
                        >
                      </div>
                    </div>
                    <div class="flex flex-col gap-1">
                      <span class="text-sm text-gray-500">{{
                        t("lyric_font_size")
                      }}</span>
                      <el-input-number
                        v-model="songStore.lyricFontSize"
                        :step="2"
                        :max="40"
                        :min="12"
                        class="!w-full"
                      />
                    </div>
                    <div class="flex flex-col gap-1">
                      <span class="text-sm text-gray-500">{{
                        t("playback_speed")
                      }}</span>
                      <el-input-number
                        v-model="songStore.playbackRate"
                        :precision="1"
                        :step="0.1"
                        :max="2"
                        :min="0.3"
                        class="!w-full"
                        @change="changePlaybackRate"
                      />
                    </div>
                    <div class="flex flex-col gap-1">
                      <span class="text-sm text-gray-500">{{
                        t("lyric_offset")
                      }}</span>
                      <el-input-number
                        v-model="songStore.lyricOffset"
                        :precision="2"
                        :step="0.05"
                        :max="5"
                        :min="-5"
                        class="!w-full"
                      />
                      <span class="text-xs leading-snug text-gray-400">{{
                        t("lyric_offset_hint")
                      }}</span>
                    </div>
                  </div>
                </el-popover>

                <!-- 操作提示 -->
                <el-tooltip placement="top">
                  <template #content>
                    <div style="white-space: pre-wrap">
                      {{ t("keyboard_shortcuts_hint") }}
                    </div>
                  </template>
                  <img
                    src="/images/question.png"
                    alt=""
                    class="h-6 w-6"
                    :title="t('keyboard_shortcuts')"
                  />
                </el-tooltip>

                <!-- 通報：開啟匿名回饋表單並帶入歌曲資訊 -->
                <img
                  src="/images/megaphone.png"
                  alt=""
                  class="h-6 w-6 hover:cursor-pointer"
                  :title="t('report_lyric_issue')"
                  @click="openLyricReport"
                />
              </div>

              <!-- 我的最愛 -->
              <el-button
                circle
                class="!ml-0"
                :type="
                  authStore.isLoggedIn &&
                  playlistStore.isFavorite(currentVideo.source_id)
                    ? 'danger'
                    : ''
                "
                :disabled="!authStore.isLoggedIn"
                @click="handleToggleFavorite"
              >
                <el-icon>
                  <StarFilled
                    v-if="
                      authStore.isLoggedIn &&
                      playlistStore.isFavorite(currentVideo.source_id)
                    "
                  />
                  <Star v-else />
                </el-icon>
              </el-button>

              <!-- 加入自訂清單 -->
              <el-dropdown
                trigger="hover"
                :disabled="!authStore.isLoggedIn"
                @command="
                  (cmd) => {
                    if (cmd === '__new__') {
                      handleAddToPlaylist(cmd);
                    } else if (
                      playlistStore.isInPlaylist(cmd, currentVideo.source_id)
                    ) {
                      handleRemoveFromPlaylist(cmd);
                    } else {
                      handleAddToPlaylist(cmd);
                    }
                  }
                "
              >
                <el-button circle :disabled="!authStore.isLoggedIn">
                  <el-icon><Plus /></el-icon>
                </el-button>
                <template #dropdown>
                  <el-dropdown-menu>
                    <el-dropdown-item command="__new__">
                      <el-icon><FolderAdd /></el-icon>
                      {{ t("create_playlist") }}
                    </el-dropdown-item>
                    <el-dropdown-item
                      divided
                      v-if="playlistStore.customPlaylists.length === 0"
                      disabled
                    >
                      {{ t("no_playlists_yet") }}
                    </el-dropdown-item>
                    <template
                      v-for="pl in playlistStore.customPlaylists"
                      :key="pl.playlist_id"
                    >
                      <el-dropdown-item
                        v-if="pl.name != 'My Favorite'"
                        :command="pl.playlist_id"
                        :class="{
                          'in-playlist': playlistStore.isInPlaylist(
                            pl.playlist_id,
                            currentVideo.source_id,
                          ),
                        }"
                      >
                        <el-icon><Headset /></el-icon>
                        {{ pl.name }}
                        <span class="ml-1 text-xs text-gray-400"
                          >({{ pl.songs.length }})</span
                        >
                      </el-dropdown-item>
                    </template>
                  </el-dropdown-menu>
                </template>
              </el-dropdown>
            </div>
          </div>
        </div>
      </div>

      <!-- 可拖動分隔線 (只在寬螢幕顯示) -->
      <div
        v-if="!isMobile"
        class="mr-1 ml-1 hidden w-1 shrink-0 cursor-col-resize items-center justify-center bg-gray-200 transition-colors hover:bg-blue-500 lg:flex"
        @mousedown="startResize"
      ></div>

      <!-- 歌詞  -->
      <el-scrollbar
        ref="lyricsScrollbarRef"
        class="h-full overflow-x-auto"
        :style="{
          width: isMobile
            ? '100%'
            : `calc(${100 - songStore.leftWidth}% - 4px)`,
        }"
      >
        <!-- data-nosnippet：避免 Google 把逐字的假名/原文/羅馬拼音碎片當成搜尋摘要 -->
        <div
          lang="ja"
          data-nosnippet
          :style="{ fontSize: `${lyricFontSize}px` }"
        >
          <div
            v-for="(line, index) in processedLyrics"
            :key="index"
            :id="`lyric-${index}`"
            :class="{ 'current-lyric': currentLyricIndex === index }"
            class="flex items-center gap-4 py-2"
          >
            <div class="anchor-button flex shrink-0 items-center">
              <el-icon
                @click="handleStartVideoClick(line.timestamp)"
                :size="Math.round(25 * lyricScale)"
                title="跳轉到此"
                color="#409efc"
                class="hover:cursor-pointer"
              >
                <Right />
              </el-icon>
            </div>
            <div class="flex flex-wrap items-end gap-1">
              <template v-for="(ly, lyIndex) in line.lyrics" :key="lyIndex">
                <!-- 歌詞中插入的 GIF -->
                <img
                  v-if="ly.gif"
                  :src="gifUrl(ly.gif)"
                  alt=""
                  class="lyric-gif"
                  :style="{ height: `${gifSize(ly) * lyricScale}px` }"
                  loading="lazy"
                  @error="$event.target.style.display = 'none'"
                />
                <el-tooltip
                  v-else
                  :content="ly.meaning"
                  :disabled="true"
                  placement="bottom"
                >
                  <div
                    class="rounded text-center"
                    :class="{ 'lyric-latin-gap': ly.latinGap }"
                    :style="ly.color ? { color: ly.color } : {}"
                  >
                    <template v-if="ly.cvtUnits">
                      <div class="mb-[-3px] text-[0.7em]">
                        <span
                          v-for="(unit, uIndex) in ly.cvtUnits"
                          :key="uIndex"
                          :class="{ 'kana-clickable': unit.file }"
                          @click="handleKanaClick(unit)"
                          >{{ unit.text }}</span
                        >
                      </div>
                    </template>
                    <template v-else-if="ly.cvt">
                      <div class="mb-[-3px] text-[0.7em]">{{ ly.cvt }}</div>
                    </template>
                    <template v-else
                      ><div class="mb-[-13px] text-[0.7em]">
                        <span>{{ " " }}</span>
                      </div></template
                    >

                    <template v-if="ly.oriUnits">
                      <span
                        v-for="(unit, uIndex) in ly.oriUnits"
                        :key="uIndex"
                        :class="{ 'kana-clickable': unit.file }"
                        @click="handleKanaClick(unit)"
                        >{{ unit.text }}</span
                      >
                    </template>
                    <template v-else
                      ><div>{{ ly.ori }}</div></template
                    >

                    <!-- 羅馬拼音（沒有的格子也佔一行，讓整列底部對齊） -->
                    <div
                      v-if="songStore.showRomaji && hasRomaji"
                      class="lyric-romaji"
                    >
                      {{ ly.roma?.trim() || " " }}
                    </div>
                  </div>
                </el-tooltip>
              </template>
            </div>
          </div>
        </div>
      </el-scrollbar>
    </div>

    <!-- 下方固定影片控制bar：掛到 #app 底下，避免 iOS Safari 把 fixed 錨定到過時的 layout viewport -->
    <Teleport to="#app">
      <div
        v-if="currentVideo"
        class="absolute right-0 bottom-0 left-0 z-50 flex h-16 items-center justify-between gap-2 border-t border-gray-200 bg-white/70 px-2 backdrop-blur-md"
      >
        <!-- Left: playback controls -->
        <div class="flex shrink-0 items-center gap-0">
          <el-button
            type="primary"
            @click="goToPreviousSong"
            :title="t('previous_song')"
            circle
            plain
          >
            <el-icon>
              <ArrowLeft />
            </el-icon>
          </el-button>
          <el-button
            v-show="isPlaying"
            type="primary"
            class="text-2xl"
            :icon="VideoPause"
            @click="togglePlayPause"
            circle
          />
          <el-button
            v-show="!isPlaying"
            type="primary"
            class="text-2xl"
            :icon="VideoPlay"
            @click="togglePlayPause"
            circle
          />
          <el-button
            type="primary"
            @click="playNextSong"
            :title="t('next_song')"
            circle
            plain
          >
            <el-icon>
              <ArrowRight />
            </el-icon>
          </el-button>
        </div>

        <!-- Center: song info（快速點 3 下可跳到歌曲編輯頁） -->
        <div
          class="flex min-w-0 flex-1 touch-manipulation flex-col items-center justify-center px-2 select-none"
          @click="handleTitleTap"
        >
          <div
            class="marquee-wrapper w-full"
            ref="marqueeRef"
            :class="{ 'text-center': !shouldMarquee }"
          >
            <div :class="{ 'is-marquee': shouldMarquee }">
              <span
                class="marquee-item font-bold text-shadow-sm"
                :class="{ 'pr-10': shouldMarquee }"
              >
                {{ currentVideo.name }}
              </span>
              <span
                v-if="shouldMarquee"
                class="marquee-item pr-10 font-bold text-shadow-sm"
                aria-hidden="true"
              >
                {{ currentVideo.name }}
              </span>
            </div>
          </div>
          <div class="w-full truncate text-center text-sm opacity-70">
            {{ currentVideo.artists }}
          </div>
        </div>

        <!-- Right: mode controls -->
        <div class="flex shrink-0 items-center">
          <!-- Auto Scroll -->
          <el-button
            circle
            size="medium"
            :type="songStore.autoScroll ? 'warning ' : 'default'"
            :title="t('scrolling')"
            @click="songStore.autoScroll = !songStore.autoScroll"
          >
            <img src="/images/auto_scroll.svg" class="h-4 w-4" />
          </el-button>

          <!-- Play Mode (normal → loop → shuffle, mutually exclusive) -->
          <el-button
            type="warning"
            size="medium"
            :title="
              songStore.playMode === 'normal'
                ? t('auto_play_next_song')
                : songStore.playMode === 'loop'
                  ? t('loop_song')
                  : t('shuffle_playback')
            "
            @click="cyclePlayMode"
            circle
          >
            <img
              v-show="songStore.playMode === 'loop'"
              src="/images/replay.png"
              class="h-4 w-4"
            />
            <img
              v-show="songStore.playMode === 'shuffle'"
              src="/images/random.svg"
              class="h-4 w-4"
            />
            <img
              v-show="songStore.playMode === 'normal'"
              src="/images/arrow-right.svg"
              class="h-4 w-4"
            />
          </el-button>

          <!-- Playlist drawer toggle -->
          <el-button
            type="warning"
            size="medium"
            :title="t('playlist_drawer')"
            @click="isPlaylistDrawerOpen = true"
            circle
          >
            <img src="/images/song-lyrics.png" class="h-4 w-4" />
          </el-button>
        </div>
      </div>
    </Teleport>

    <!-- 歌詞問題回報（匿名回饋表單，預先填好歌曲資訊） -->
    <ContactForm
      :visible="showLyricReport"
      :initial-message="lyricReportMessage"
      bottom-offset="4rem"
      @close="showLyricReport = false"
    />

    <!-- 建立清單 Dialog -->
    <el-dialog
      v-model="showCreatePlaylistDialog"
      :title="t('create_playlist')"
      width="320px"
      :close-on-click-modal="false"
    >
      <el-input
        v-model="newPlaylistName"
        :placeholder="t('enter_playlist_name')"
        @keyup.enter="handleCreatePlaylist"
        maxlength="50"
        show-word-limit
      />
      <template #footer>
        <el-button @click="showCreatePlaylistDialog = false">{{
          t("cancel")
        }}</el-button>
        <el-button
          type="primary"
          :disabled="!newPlaylistName.trim()"
          @click="handleCreatePlaylist"
        >
          {{ t("confirm") }}
        </el-button>
      </template>
    </el-dialog>

    <!-- Playlist Drawer -->
    <el-drawer
      v-model="isPlaylistDrawerOpen"
      :title="t('playlist_drawer')"
      direction="rtl"
      size="fit-content"
      append-to-body
      :z-index="2147483000"
      class="playlist-drawer"
    >
      <div class="flex w-[40vw] flex-col gap-1 md:w-[30vw] lg:w-[20vw]">
        <div
          v-for="(song, index) in playlist"
          :key="song.source_id"
          class="flex cursor-pointer items-center gap-3 rounded-lg px-3 py-2 transition-colors hover:bg-gray-100"
          :class="{
            'bg-green-50 font-semibold text-green-600':
              song.source_id === videoId,
            'bg-orange-50':
              song.source_id === nextSongId && song.source_id !== videoId,
          }"
          @click="navigateToSong(song)"
        >
          <template v-if="song.source_id === videoId">
            <el-badge
              value="Now"
              type="success"
              class="w-full shrink-0"
              :title="t('play_next_song')"
            >
              <div class="min-w-0 flex-1">
                <div class="truncate text-sm">{{ song.song_name }}</div>
                <div class="truncate text-xs text-gray-500">
                  {{ song.artists }}
                </div>
              </div>
            </el-badge>
          </template>
          <template v-else-if="song.source_id === nextSongId">
            <el-badge
              value="Next"
              type="warning"
              class="w-full shrink-0"
              :title="t('play_next_song')"
            >
              <div class="min-w-0 flex-1">
                <div class="truncate text-sm">{{ song.song_name }}</div>
                <div class="truncate text-xs text-gray-500">
                  {{ song.artists }}
                </div>
              </div>
            </el-badge>
          </template>
          <template v-else>
            <div class="min-w-0 flex-1">
              <div class="truncate text-sm">{{ song.song_name }}</div>
              <div class="truncate text-xs text-gray-500">
                {{ song.artists }}
              </div>
            </div>
          </template>
        </div>
      </div>
    </el-drawer>
  </div>
</template>

<script setup>
import { ref, onMounted, onUnmounted, computed, watch, nextTick } from "vue";
import {
  createHtml5Player,
  isCustomSong,
  songThumbnailUrl,
  PLAYER_STATE,
} from "@/utils/videoSource.js";
import {
  VideoPause,
  VideoPlay,
  Right,
  ArrowLeft,
  ArrowRight,
  Star,
  StarFilled,
  Plus,
  FolderAdd,
  Headset,
  Setting,
  RefreshLeft,
} from "@element-plus/icons-vue";
import { ElMessage } from "element-plus";
import { useI18n } from "vue-i18n";
import { useRouter, useRoute } from "vue-router";
import { useApi } from "@/composables/useApi.js";
import { useLocalePath } from "@/composables/useLocalePath.js";
import { useKanaAudio, splitKanaUnits } from "@/composables/useKanaAudio.js";
import { gifUrl, gifSize } from "@/utils/lyricGifs.js";
import { parseTags } from "@/utils/songTags.js";
import { SONG_REFS, splitLinks } from "@/utils/songRefs.js";
import ContactForm from "@/components/ContactForm.vue";
import SongTag from "@/components/SongTag.vue";

/*-- store --*/
import {
  useSongStore,
  usePlaylistStore,
  useAuthStore,
} from "@/stores/index.js";
const songStore = useSongStore();
const playlistStore = usePlaylistStore();
const authStore = useAuthStore();

const { t, locale } = useI18n();
const MYAPI = useApi();
const router = useRouter();
const route = useRoute();
const localePath = useLocalePath();

const videoId = computed(() => route.params.uid);
const uid = route.params.uid;
const videoData = ref(null);
const currentVideo = computed(() => videoData.value);
const songRefs = computed(() =>
  SONG_REFS.map((item) => ({
    ...item,
    parts: splitLinks(currentVideo.value?.[item.field]),
  })).filter((item) => item.parts.length),
);

const isLoading = ref(false);

// 搜尋結果摘要：開頭放歌名/歌手，讓 Google 判定描述與查詢相符而直接採用，
// 不去頁面上抓文字（例如 YouTube 播放器在爬蟲端的錯誤訊息）
// 格式須與 Service/seo_module.py 的 _apply_song 一致
const buildMetaDescription = (video) =>
  (video.is_fanchant ? `(${t("fanchant")})` : "") +
  `${video.name} - ${video.artists} ${locale.value === "en" ? "Lyrics: " : "歌詞："}` +
  plainLyricsText.value.replace(/\n/g, " ").slice(0, 90) +
  "...";

// 動態 meta title
watch(
  currentVideo,
  (video) => {
    if (video) {
      document.title = `${video.name} - ${video.artists} | ${t("lyrics")} | ${t("meta.title")}`;

      document
        .querySelector('meta[name="description"]')
        .setAttribute("content", buildMetaDescription(video));

      document
        .querySelector('meta[property="og:title"]')
        .setAttribute(
          "content",
          `${video.name} - ${video.artists} | ${t("lyrics")} | ${t("meta.title")}`,
        );
      document
        .querySelector('meta[property="og:description"]')
        .setAttribute("content", buildMetaDescription(video));
      document
        .querySelector('meta[property="og:url"]')
        .setAttribute(
          "content",
          window.location.origin + window.location.pathname,
        );
    }
  },
  { immediate: true },
);

const lyrics = computed(() => {
  if (videoData.value?.converted) {
    try {
      return JSON.parse(videoData.value.converted);
    } catch (e) {
      return [];
    }
  }
  return [];
});

/*-- 點擊假名發音（逐字播放） --*/
const { playKana } = useKanaAudio();

// 點擊假名單元播放發音並記錄活動
const handleKanaClick = (unit) => {
  if (!unit.file) return;
  playKana(unit.text);
  MYAPI.post("/activity_log", {
    c1: "song",
    c2: "play_kana",
    c3: unit.text,
  });
};

// 判斷是否為拉丁字母（英文等）片段：含字母且不含日文字元
const isLatinSegment = (text) =>
  !!text &&
  /[A-Za-z\u00C0-\u024F]/.test(text) &&
  !/[\u3040-\u30FF\u3400-\u9FFF\uFF66-\uFF9F]/.test(text);

// 將歌詞拆解為逐字可點擊發音單元：優先使用注音(cvt)，若無對應發音則嘗試原文(ori)
const processedLyrics = computed(() =>
  lyrics.value.map((line) => ({
    ...line,
    lyrics: line.lyrics.map((ly, lyIndex, arr) => {
      const cvtUnits = splitKanaUnits(ly.cvt);
      const hasCvtAudio = cvtUnits.some((unit) => unit.file);
      const oriUnits = hasCvtAudio ? null : splitKanaUnits(ly.ori);
      const hasOriAudio = oriUnits?.some((unit) => unit.file);
      // 英文單字之間補上字距（flex 會吃掉片段頭尾的空白）
      const next = arr[lyIndex + 1];
      const latinGap =
        !ly.gif &&
        isLatinSegment(ly.ori) &&
        !!next &&
        !next.gif &&
        isLatinSegment(next.ori);
      return {
        ...ly,
        cvtUnits: hasCvtAudio ? cvtUnits : null,
        oriUnits: hasOriAudio ? oriUnits : null,
        latinGap,
      };
    }),
  })),
);

// 羅馬拼音只顯示資料庫裡有存的值（編輯頁確認並發布過的歌曲才有）
const hasRomaji = computed(() =>
  lyrics.value.some((line) => line.lyrics.some((ly) => ly.roma?.trim())),
);

/*-- 結構化資料 (JSON-LD)--*/
const STRUCTURED_DATA_ID = "song-structured-data";

const plainLyricsText = computed(() =>
  lyrics.value
    .map((line) => line.lyrics.map((ly) => ly.ori).join(""))
    .join("\n"),
);

watch(
  currentVideo,
  (video) => {
    if (!video) return;

    let script = document.getElementById(STRUCTURED_DATA_ID);
    if (!script) {
      script = document.createElement("script");
      script.id = STRUCTURED_DATA_ID;
      script.type = "application/ld+json";
      document.head.appendChild(script);
    }

    const artists =
      video.artists
        ?.split(",")
        .map((a) => a.trim())
        .filter(Boolean) ?? [];

    // 抽離共用的 byArtist 結構
    const byArtistData = artists.length
      ? artists.map((name) => ({ "@type": "MusicGroup", name }))
      : undefined;

    // 抽離共用的 VideoObject 結構
    const isCustom = isCustomSong(video);
    const imageUrl = isCustom
      ? video.thumbnail_url
        ? new URL(video.thumbnail_url, window.location.origin).href
        : undefined
      : songThumbnailUrl(video);
    // Google 的 VideoObject 必填 thumbnailUrl：自訂影片沒填縮圖時就不宣告影片，避免結構化資料錯誤
    const videoObject = !imageUrl
      ? undefined
      : {
          "@type": "VideoObject",
          name: `${video.name} - ${video.artists}`,
          description: video.remark || `${video.name} - ${video.artists}`,
          ...(isCustom
            ? {
                contentUrl: new URL(
                  video.video_url || "",
                  window.location.origin,
                ).href,
              }
            : { embedUrl: `https://www.youtube.com/embed/${video.source_id}` }),
          thumbnailUrl: imageUrl,
          uploadDate: `${video.update_time}`.replace(" ", "T") + "+08:00",
        };

    // 使用 @graph 同時宣告 LearningResource 與 MusicRecording
    script.textContent = JSON.stringify({
      "@context": "https://schema.org",
      "@graph": [
        {
          "@type": "LearningResource",
          name: video.name,
          teaches: "日文歌曲歌詞、漢字讀音、假名",
          educationalLevel: "beginner",
          url: window.location.origin + window.location.pathname,
          image: imageUrl,
          byArtist: byArtistData,
          genre: ["J-Pop"],
          lyrics:
            plainLyricsText.value.replace(/\n/g, " ").slice(0, 90) + "...",
          video: videoObject,
        },
        {
          "@type": "MusicRecording",
          name: video.name,
          byArtist: byArtistData,
          url: window.location.origin + window.location.pathname,
          image: imageUrl,
          video: videoObject,
          // MusicRecording 建議透過 recordingOf (MusicComposition) 來關聯歌詞
          recordingOf: {
            "@type": "MusicComposition",
            name: video.name,
            lyrics:
              plainLyricsText.value.replace(/\n/g, " ").slice(0, 90) + "...",
          },
        },
      ],
    });
  },
  { immediate: true },
);

const fetchVideoData = async (id) => {
  if (!id) return;
  try {
    const response = await MYAPI.get(`/get_song/${id}`);
    if (response.data) {
      videoData.value = response.data;
    } else {
      // 歌曲不存在：切到 404 頁並保留原網址，讓搜尋引擎判定為不存在的頁面而非轉址
      router.replace({
        name: "notFound",
        params: { pathMatch: route.path.substring(1).split("/") },
        query: route.query,
      });
    }
  } catch (error) {
    console.log(error);
    if (error.message === "Network Error") {
      ElMessage.error(t("network_error"));
    } else {
      ElMessage.error(t("unexpect_error"));
    }
  }
};

/*-- 歌手歌曲列表與自動播下一首 --*/
const playlist = ref([]);

const fetchplaylist = async () => {
  const fromParam = route.query.from;

  if (fromParam === "favorites" || fromParam === "playlist") {
    try {
      if (!playlistStore.isInitialized) {
        await playlistStore.fetchPlaylists();
      }
      if (fromParam === "favorites") {
        playlist.value = [...playlistStore.favorites];
      } else {
        const playlistId = route.query.playlist_id;
        const pl = playlistStore.customPlaylists.find(
          (p) => String(p.playlist_id) === String(playlistId),
        );
        playlist.value = pl ? [...pl.songs] : [];
      }
    } catch (error) {
      console.error("Error fetching playlist:", error);
      playlist.value = [];
    }
    shufflePool.value = [];
    playHistory.value = [];
    if (songStore.playMode === "shuffle") {
      computeShuffleNextIndex();
    }
    return;
  }

  try {
    const params = {
      artist_id: route.query.artist_id || currentVideo.value?.artist_id || "",
    };
    const res = await MYAPI.get("/get_artist_songs", params);
    playlist.value = res.data;
  } catch (error) {
    console.error("Error fetching all videos:", error);
    playlist.value = [];
  }
  // playlist 更新後重置 shuffle 池、歷史紀錄，並預計算下一首
  shufflePool.value = [];
  playHistory.value = [];
  if (songStore.playMode === "shuffle") {
    computeShuffleNextIndex();
  }
};

// 保留 playlist 上下文 query params 的路徑產生器
const buildSongPath = (sourceId) => {
  const base = localePath(`/SongPractice/${sourceId}`);
  const from = route.query.from;
  const playlistId = route.query.playlist_id;
  const artistId = route.query.artist_id;
  if (from === "favorites")
    return `${base}?from=favorites${artistId ? `&artist_id=${artistId}` : ""}`;
  if (from === "playlist" && playlistId)
    return `${base}?from=playlist&playlist_id=${playlistId}${artistId ? `&artist_id=${artistId}` : ""}`;
  if (artistId) return `${base}?artist_id=${artistId}`;
  return base;
};

const currentVideoIndexInArtistList = computed(() => {
  if (!currentVideo.value || !playlist.value.length) return -1;
  return playlist.value.findIndex((v) => v.source_id === videoId.value);
});

// 換歌：YouTube → YouTube 直接在現有播放器換片（保留自動播放權限，避免背景/行動裝置被封鎖）；
// 牽涉自訂影片時，要等歌曲資料（影片網址）載入後再換片或重建播放器
const switchToSong = (song) => {
  let handled = false;
  if (
    player &&
    !player.isHtml5 &&
    !isCustomSong(song) &&
    player.loadVideoById
  ) {
    player.loadVideoById(song.source_id);
    player.setPlaybackRate(songStore.playbackRate);
    handled = true;
  }

  // 標記為自動換歌，讓 watcher 跳過 initializePlayer()
  isAutoNavigating.value = true;

  // 更新網址（保留瀏覽歷史）並更新歌詞資料
  router.push(buildSongPath(song.source_id));
  loadSongWithLyricsReset(song.source_id).then(() => {
    if (handled || videoData.value?.source_id !== song.source_id) return;
    if (player?.isHtml5 && isCustomSong(videoData.value)) {
      // 沿用同一個 <video> 換片
      player.loadVideoUrl(videoData.value.video_url);
      player.setPlaybackRate(songStore.playbackRate);
    } else {
      initializePlayer();
    }
  });
};

const playNextSong = () => {
  // 單曲循環：直接重播當前歌曲
  if (isLoopingSong.value) {
    if (player && player.seekTo) {
      player.seekTo(0);
      player.playVideo();
    }
    return;
  }

  if (currentVideoIndexInArtistList.value === -1) {
    if (player && player.seekTo) player.seekTo(0);
    return;
  }

  let nextSong = null;

  if (songStore.playMode === "shuffle") {
    // 隨機模式：使用預計算的下一首索引
    if (nextShuffleIndex.value < 0) computeShuffleNextIndex();
    nextSong = playlist.value[nextShuffleIndex.value] ?? null;
  } else {
    const nextIndex = currentVideoIndexInArtistList.value + 1;
    if (nextIndex < playlist.value.length) {
      nextSong = playlist.value[nextIndex];
    }
  }

  if (nextSong) {
    // 記錄當前歌曲到歷史，供「上一首」回溯
    playHistory.value.push(videoId.value);

    switchToSong(nextSong);
  } else {
    if (player && player.seekTo) player.seekTo(0);
  }
};

/*-- 歌手歌曲列表導航 (上一首) --*/
const goToPreviousSong = () => {
  if (playHistory.value.length === 0) {
    // ElMessage.info(t("previous_song") + ": " + (playlist.value[0]?.song_name ?? ""));
    return;
  }
  const prevId = playHistory.value.pop();
  const prevSong = playlist.value.find((s) => s.source_id === prevId);
  if (!prevSong) {
    ElMessage.warning(t("previous_song") + ": 找不到歌曲");
    return;
  }
  switchToSong(prevSong);
  if (songStore.playMode === "shuffle") {
    computeShuffleNextIndex();
  }
};

/*-- 播放模式循環切換 (normal → loop → shuffle → normal) --*/
const cyclePlayMode = () => {
  if (songStore.playMode === "normal") {
    songStore.playMode = "loop";
    // ElMessage.success(t("loop_song"));
  } else if (songStore.playMode === "loop") {
    songStore.playMode = "shuffle";
    shufflePool.value = []; // 清空舊池，讓下次重新填充
    computeShuffleNextIndex();
    // ElMessage.success(t("shuffle_playback"));
  } else {
    songStore.playMode = "normal";
    // ElMessage.success(t("auto_play_next_song"));
  }
};

/*-- 從播放列表 Drawer 跳轉歌曲 --*/
const navigateToSong = (song) => {
  if (song.source_id === videoId.value) {
    isPlaylistDrawerOpen.value = false;
    return;
  }
  // 記錄當前歌曲到歷史，供「上一首」回溯
  playHistory.value.push(videoId.value);
  // ElMessage.info(`${t("play_next_song")}: ${song.name}`);
  switchToSong(song);
  isPlaylistDrawerOpen.value = false;
};

/*-- 歌詞 scrollbar ref --*/
const lyricsScrollbarRef = ref(null);
// 歌詞字級（px），預設 20 = 原本的 text-xl；GIF 依比例縮放
const DEFAULT_LYRIC_FONT_SIZE = 20;
const lyricFontSize = computed(
  () => songStore.lyricFontSize || DEFAULT_LYRIC_FONT_SIZE,
);
const lyricScale = computed(
  () => lyricFontSize.value / DEFAULT_LYRIC_FONT_SIZE,
);
const scrollLyricsToTop = () => {
  // 歌詞區 scrollbar 直接歸零（不依賴舊歌詞 DOM）
  lyricsScrollbarRef.value?.setScrollTop?.(0);
  const lyricElement = document.getElementById(`lyric-0`);
  if (lyricElement) {
    lyricElement.scrollIntoView({ behavior: "smooth", block: "center" });
  }
};

/*-- 換歌時重置歌詞高亮與位置 --*/
// 換歌期間暫停 updateCurrentLyric，避免舊歌詞 + 播放器殘留的舊時間
// 把高亮重新設回上一首的最後一行並捲到底部
const isSwitchingSong = ref(false);
const loadSongWithLyricsReset = async (id) => {
  isSwitchingSong.value = true;
  currentLyricIndex.value = -1;
  isLooping.value = false;
  scrollLyricsToTop();
  try {
    await fetchVideoData(id);
    await nextTick();
    currentLyricIndex.value = -1;
    scrollLyricsToTop();
  } finally {
    isSwitchingSong.value = false;
  }
};

/*-- 播放器狀態與設定 --*/
const isPlaying = ref(false);
const isAutoNavigating = ref(false);

/*-- Bottom Control Bar State --*/
const isLoopingSong = computed(() => songStore.playMode === "loop");
const isPlaylistDrawerOpen = ref(false);

/*-- 快速點擊標題 3 下跳到歌曲編輯頁 --*/
const TITLE_TAP_COUNT = 3;
const TITLE_TAP_INTERVAL = 500; // 兩次點擊間隔超過此毫秒數就重新計數
let titleTapCount = 0;
let titleTapTimer = null;

const handleTitleTap = () => {
  titleTapCount += 1;
  clearTimeout(titleTapTimer);
  if (titleTapCount >= TITLE_TAP_COUNT) {
    titleTapCount = 0;
    if (videoId.value) window.open(`/S/${videoId.value}`, "_blank");
    return;
  }
  titleTapTimer = setTimeout(() => {
    titleTapCount = 0;
  }, TITLE_TAP_INTERVAL);
};

/*-- Marquee --*/
const marqueeRef = ref(null);
const shouldMarquee = ref(false);

const checkMarquee = async () => {
  await nextTick();
  if (!marqueeRef.value) return;
  const span = marqueeRef.value.querySelector("span");
  if (span) {
    shouldMarquee.value = span.offsetWidth > marqueeRef.value.clientWidth;
  }
};

watch(currentVideo, checkMarquee);

/*-- 我的最愛 & 自訂清單 --*/
const showCreatePlaylistDialog = ref(false);
const newPlaylistName = ref("");
const pendingAddVideo = ref(null);

const handleToggleFavorite = async () => {
  try {
    await playlistStore.toggleFavorite(currentVideo.value.source_id);
  } catch (error) {
    console.error("Error toggling favorite:", error);
  }
};

const handleAddToPlaylist = async (command) => {
  if (command === "__new__") {
    pendingAddVideo.value = currentVideo.value;
    newPlaylistName.value = "";
    showCreatePlaylistDialog.value = true;
    return;
  }
  try {
    const result = await playlistStore.addSongToCustomPlaylist(
      command,
      currentVideo.value.source_id,
    );
    ElMessage.success(result?.message);
  } catch (error) {
    console.error("Error adding to playlist:", error);
    ElMessage({ type: "error", message: t("error_loading_data") });
  }
};

const handleRemoveFromPlaylist = async (playlistId) => {
  try {
    const result = await playlistStore.removeSongFromCustomPlaylist(
      playlistId,
      currentVideo.value.source_id,
    );
    ElMessage.success(result?.message);
  } catch (error) {
    console.error("Error removing from playlist:", error);
    ElMessage({ type: "error", message: t("error_loading_data") });
  }
};

const handleCreatePlaylist = async () => {
  if (!newPlaylistName.value.trim()) return;
  try {
    const pl = await playlistStore.createPlaylist(newPlaylistName.value);
    if (pendingAddVideo.value) {
      await playlistStore.addSongToCustomPlaylist(
        pl.playlist_id,
        pendingAddVideo.value.source_id,
      );
      pendingAddVideo.value = null;
      ElMessage({ type: "success", message: t("added_to_playlist") });
    } else {
      ElMessage({ type: "success", message: t("playlist_created") });
    }
    newPlaylistName.value = "";
    showCreatePlaylistDialog.value = false;
  } catch (error) {
    console.error("Error creating playlist:", error);
    const errorMessage = error instanceof Error ? error.message : String(error);
    if (errorMessage === "playlist_already_exists") {
      ElMessage({ type: "error", message: t("playlist_already_exists") });
    } else {
      ElMessage({ type: "error", message: t("error_loading_data") });
    }
  }
};

/*-- 播放歷史記錄（用於「上一首」正確回溯） --*/
const playHistory = ref([]); // source_id 堆疊，記錄每次切換的來源歌曲

/*-- Shuffle 下一首預計算（剩餘池算法） --*/
const nextShuffleIndex = ref(-1);
const shufflePool = ref([]); // 尚未播放的索引池

const refillShufflePool = () => {
  const currIdx = currentVideoIndexInArtistList.value;
  shufflePool.value = playlist.value
    .map((_, i) => i)
    .filter((i) => i !== currIdx);
};

const computeShuffleNextIndex = () => {
  if (!playlist.value.length) {
    nextShuffleIndex.value = -1;
    return;
  }
  if (playlist.value.length === 1) {
    nextShuffleIndex.value = 0;
    return;
  }
  // 池空了就重新填充（新一輪）
  if (!shufflePool.value.length) {
    refillShufflePool();
  }
  // 從池中隨機取出一個索引
  const pickPos = Math.floor(Math.random() * shufflePool.value.length);
  nextShuffleIndex.value = shufflePool.value[pickPos];
  shufflePool.value.splice(pickPos, 1);
};

// 依照當前模式計算「下一首」的 source_id
const nextSongId = computed(() => {
  if (!playlist.value.length || currentVideoIndexInArtistList.value === -1)
    return null;
  if (songStore.playMode === "normal") {
    const nextIndex = currentVideoIndexInArtistList.value + 1;
    return nextIndex < playlist.value.length
      ? playlist.value[nextIndex].source_id
      : null;
  }
  if (songStore.playMode === "shuffle" && nextShuffleIndex.value >= 0) {
    return playlist.value[nextShuffleIndex.value]?.source_id ?? null;
  }
  return null; // loop 模式：同一首，不額外標記
});

/*-- 歌詞同步與循環播放 --*/
const currentLyricIndex = ref(-1);
const isLooping = ref(false);
const loopStart = ref(0);
const loopEnd = ref(0);

const parseTimeToSeconds = (timeString) => {
  if (!timeString) return 0;
  const match = timeString.match(/\[(\d+):(\d+\.\d+)\]/);
  if (match) {
    return parseInt(match[1]) * 60 + parseFloat(match[2]);
  }
  return 0;
};

// 把播放時間廣播給同瀏覽器的其他分頁／視窗（編輯頁 /S/:video_id 會跟著捲到對應行）
const playbackChannel =
  typeof BroadcastChannel !== "undefined"
    ? new BroadcastChannel("mygojuon-playback")
    : null;
let lastBroadcastTime = null;
const broadcastPlayback = (time) => {
  if (!playbackChannel || time === lastBroadcastTime) return; // 暫停時不重複送
  lastBroadcastTime = time;
  playbackChannel.postMessage({ videoId: videoId.value, time });
};

const updateCurrentLyric = () => {
  if (
    isSwitchingSong.value ||
    !player ||
    typeof player.getCurrentTime !== "function" ||
    lyrics.value.length === 0
  )
    return;

  const currentTime = player.getCurrentTime();

  // 循環播放檢查
  if (isLooping.value && loopEnd.value > 0 && currentTime >= loopEnd.value) {
    player.seekTo(loopStart.value);
    return;
  }

  // 更新當前歌詞索引（加上偏移，補償慢速裝置的延遲）
  const lyricTime = currentTime + (songStore.lyricOffset || 0);
  broadcastPlayback(lyricTime);
  // 尚未到第一行（例如新歌前奏）：清除高亮，避免殘留上一首的索引
  if (lyricTime < parseTimeToSeconds(lyrics.value[0].timestamp)) {
    currentLyricIndex.value = -1;
    return;
  }
  for (let i = 0; i < lyrics.value.length; i++) {
    const lineStartTime = parseTimeToSeconds(lyrics.value[i].timestamp);
    const nextLineStartTime =
      i < lyrics.value.length - 1
        ? parseTimeToSeconds(lyrics.value[i + 1].timestamp)
        : player.getDuration() || Infinity;

    if (lyricTime >= lineStartTime && lyricTime < nextLineStartTime) {
      if (currentLyricIndex.value !== i) {
        currentLyricIndex.value = i;
        if (songStore.autoScroll) scrollToCurrentLyric(i);
      }
      break;
    }
  }
};

const scrollToCurrentLyric = (index) => {
  const lyricElement = document.getElementById(`lyric-${index}`);
  if (lyricElement) {
    lyricElement.scrollIntoView({ behavior: "smooth", block: "center" });
  }
};

const toggleLoopCurrentLyric = () => {
  if (lyrics.value.length === 0 || currentLyricIndex.value < 0) {
    ElMessage.warning("沒有可循環的歌詞行");
    return;
  }
  isLooping.value = !isLooping.value;
  if (isLooping.value) {
    loopStart.value = parseTimeToSeconds(
      lyrics.value[currentLyricIndex.value].timestamp,
    );
    loopEnd.value =
      currentLyricIndex.value < lyrics.value.length - 1
        ? parseTimeToSeconds(
            lyrics.value[currentLyricIndex.value + 1].timestamp,
          )
        : player && player.getDuration
          ? player.getDuration()
          : Infinity;
    ElMessage.success("開始循環當前行");
  } else {
    loopStart.value = 0;
    loopEnd.value = 0;
    ElMessage.info("停止循環");
  }
};

/*-- 播放器操作（播放、暫停、跳轉、速率） --*/
const playerRef = ref(null);
let player = null;
let lyricIntervalId = null;

const startVideo = (time) => {
  if (player && player.seekTo) {
    player.seekTo(parseTimeToSeconds(time));
    player.playVideo();
  }
};

const handleStartVideoClick = (time) => {
  if (isLooping.value) toggleLoopCurrentLyric();
  startVideo(time);
};

const togglePlayPause = () => {
  if (player) {
    isPlaying.value ? player.pauseVideo() : player.playVideo();
  }
};

const changePlaybackRate = () => {
  if (player && player.setPlaybackRate) {
    player.setPlaybackRate(songStore.playbackRate);
  }
};

/*-- 歌詞問題回報：開啟匿名回饋表單並帶入歌曲資訊 --*/
const showLyricReport = ref(false);
const lyricReportMessage = ref("");

const openLyricReport = () => {
  const video = currentVideo.value;
  if (!video) return;
  const lines = [
    `【${t("report_lyric_issue")}】`,
    `${t("report_song")}：${video.name} - ${video.artists}`,
    `${t("report_url")}：${window.location.origin}/SongPractice/${video.source_id}`,
  ];
  // 帶入目前播放到的那一句，方便指出是哪裡有問題
  const line = lyrics.value[currentLyricIndex.value];
  if (line) {
    const text = line.lyrics.map((ly) => ly.ori).join("");
    lines.push(`${t("report_current_line")}：${line.timestamp} ${text}`);
  }
  lines.push(`${t("report_description")}：`);
  lyricReportMessage.value = lines.join("\n");
  showLyricReport.value = true;
};

// 重置設定視窗內的項目（羅馬拼音、歌詞大小、播放速度、歌詞偏移）
const resetSongSettings = () => {
  songStore.showRomaji = true;
  songStore.lyricFontSize = DEFAULT_LYRIC_FONT_SIZE;
  songStore.playbackRate = 1;
  songStore.lyricOffset = 0;
  changePlaybackRate();
};

const goToPreviousLyric = () => {
  if (currentLyricIndex.value > 0 && lyrics.value.length > 0) {
    startVideo(lyrics.value[currentLyricIndex.value - 1].timestamp);
  }
};

const goToNextLyric = () => {
  if (currentLyricIndex.value < lyrics.value.length - 1) {
    startVideo(lyrics.value[currentLyricIndex.value + 1].timestamp);
  }
};

const skipBackward = () => {
  if (player && player.getCurrentTime && player.seekTo) {
    player.seekTo(Math.max(0, player.getCurrentTime() - 3));
  }
};

const skipForward = () => {
  if (player && player.getCurrentTime && player.seekTo) {
    const duration = player.getDuration ? player.getDuration() : Infinity;
    player.seekTo(Math.min(duration, player.getCurrentTime() + 3));
  }
};

/*-- YouTube Player 初始化 --*/
const playerEvents = {
  onReady: (event) => {
    if (lyricIntervalId) clearInterval(lyricIntervalId);
    lyricIntervalId = setInterval(updateCurrentLyric, 100);
    event.target.setPlaybackRate(songStore.playbackRate);
  },
  onStateChange: (event) => {
    isPlaying.value = event.data === PLAYER_STATE.PLAYING;
    if (event.data === PLAYER_STATE.ENDED) {
      playNextSong();
    }
  },
};

const initializePlayer = () => {
  // 自訂影片：用 <video> 播放自己 server 上的影片
  if (isCustomSong(videoData.value)) {
    if (!playerRef.value) return;
    if (lyricIntervalId) {
      clearInterval(lyricIntervalId);
      lyricIntervalId = null;
    }
    if (player) {
      player.destroy();
      player = null;
    }
    player = createHtml5Player(playerRef.value, {
      src: videoData.value.video_url,
      autoplay: true,
      events: {
        ...playerEvents,
        onError: (event) => {
          console.error("Video Player Error:", event.data);
          ElMessage.error(`播放器錯誤: ${event.data}`);
        },
      },
    });
    return;
  }

  if (
    typeof window.YT === "undefined" ||
    typeof window.YT.Player === "undefined"
  ) {
    setTimeout(initializePlayer, 100);
    return;
  }
  if (!playerRef.value) return;

  if (lyricIntervalId) {
    clearInterval(lyricIntervalId);
    lyricIntervalId = null;
  }
  if (player) {
    player.destroy();
    player = null;
  }

  player = new window.YT.Player(playerRef.value, {
    videoId: videoId.value,
    height: "100%",
    width: "100%",
    playerVars: { autoplay: 1, playsinline: 1 },
    events: {
      ...playerEvents,
      onError: (event) => {
        console.error("YouTube Player Error:", event.data);
        ElMessage.error(`播放器錯誤: ${event.data}`);
      },
    },
  });
};

/*-- 鍵盤快捷鍵 --*/
const handleKeyPress = (event) => {
  if (
    document.activeElement.tagName === "INPUT" ||
    document.activeElement.tagName === "TEXTAREA"
  ) {
    return;
  }
  switch (event.key.toLowerCase()) {
    case "a":
      goToPreviousLyric();
      break;
    case "d":
      goToNextLyric();
      break;
    case "s":
      toggleLoopCurrentLyric();
      break;
    case "z":
      skipBackward();
      break;
    case "x":
      togglePlayPause();
      break;
    case "c":
      skipForward();
      break;
  }
};

/*-- 版面拖拉調整（左右寬度） --*/
const isResizing = ref(false);
const windowWidth = ref(0);
const windowHeight = ref(0);
const isMobile = computed(() => windowWidth.value < 1024);

const updateWindowSize = () => {
  windowWidth.value = window.innerWidth;
  windowHeight.value = window.innerHeight;
  checkMarquee();
  updatePlayerFloating();
};

/*-- 手機版：往下捲動時讓播放器懸浮在畫面中上方 --*/
const playerContainerRef = ref(null);
const isPlayerFloating = ref(false);
const playerNaturalHeight = ref(0); // 懸浮時保留的佔位高度
const playerFloatTop = ref(0);
let scrollContainerEl = null;
let floatingRafId = null;

const PLAYER_HANDLE_HEIGHT = 22; // 拖曳把手高度（需與 CSS 一致）
const PLAYER_TAB_WIDTH = 28; // 收起後露出的標籤寬度
const PLAYER_HIDE_THRESHOLD = 60; // 拖曳多少距離才視為收起/展開
const PLAYER_MAX_HEIGHT_RATIO = 1 / 3; // 懸浮時最多佔畫面高度的幾分之幾

// 懸浮時的迷你播放器尺寸：寬度取裝置寬度 95%，但整體高度不超過畫面高度的 1/3；
// 超過就改以高度回推寬度，維持原本的長寬比
const floatingPlayerSize = computed(() => {
  const width = Math.round(windowWidth.value * 0.95);
  const height = Math.round((width * 8) / 16) + PLAYER_HANDLE_HEIGHT;
  const maxHeight = Math.round(windowHeight.value * PLAYER_MAX_HEIGHT_RATIO);
  if (height <= maxHeight) return { width, height };
  return {
    width: Math.round(((maxHeight - PLAYER_HANDLE_HEIGHT) * 16) / 8),
    height: maxHeight,
  };
});

const floatingPlayerWidth = computed(() => floatingPlayerSize.value.width);

const playerHiddenSide = ref(null); // null | "left" | "right"
const isPlayerDragging = ref(false);
const playerDragDx = ref(0);
let playerDragStartX = 0;
let playerDragPointerId = null;
let playerDragMoved = false;

// 收起/展開時的水平定點
const playerBaseX = computed(() => {
  const width = floatingPlayerWidth.value;
  if (playerHiddenSide.value === "left") return PLAYER_TAB_WIDTH - width;
  if (playerHiddenSide.value === "right")
    return windowWidth.value - PLAYER_TAB_WIDTH;
  return Math.round((windowWidth.value - width) / 2);
});

// 實際位置 = 定點 + 拖曳位移（兩側至少留一個標籤寬）
const playerFloatX = computed(() => {
  const width = floatingPlayerWidth.value;
  const min = PLAYER_TAB_WIDTH - width;
  const max = windowWidth.value - PLAYER_TAB_WIDTH;
  return Math.min(Math.max(playerBaseX.value + playerDragDx.value, min), max);
});

const floatingPlayerStyle = computed(() => {
  if (!isPlayerFloating.value) return {};
  const { width, height } = floatingPlayerSize.value;
  return {
    position: "fixed",
    top: `${playerFloatTop.value}px`,
    left: `${playerFloatX.value}px`,
    width: `${width}px`,
    height: `${height}px`,
    zIndex: 40,
  };
});

const onPlayerDragStart = (event) => {
  if (!isPlayerFloating.value) return;
  playerDragPointerId = event.pointerId;
  playerDragStartX = event.clientX;
  playerDragMoved = false;
  playerDragDx.value = 0;
  isPlayerDragging.value = true;
  event.currentTarget.setPointerCapture?.(event.pointerId);
};

const onPlayerDragMove = (event) => {
  if (!isPlayerDragging.value || event.pointerId !== playerDragPointerId)
    return;
  playerDragDx.value = event.clientX - playerDragStartX;
  if (Math.abs(playerDragDx.value) > 4) playerDragMoved = true;
};

const onPlayerDragEnd = (event) => {
  if (!isPlayerDragging.value) return;
  event.currentTarget.releasePointerCapture?.(playerDragPointerId);
  const dx = playerDragDx.value;
  isPlayerDragging.value = false;
  playerDragDx.value = 0;
  playerDragPointerId = null;

  if (playerHiddenSide.value) {
    // 已收起：點一下或往畫面內拖就展開
    const pulledBack =
      playerHiddenSide.value === "right"
        ? dx <= -PLAYER_HIDE_THRESHOLD / 2
        : dx >= PLAYER_HIDE_THRESHOLD / 2;
    if (!playerDragMoved || pulledBack) playerHiddenSide.value = null;
  } else if (dx <= -PLAYER_HIDE_THRESHOLD) {
    playerHiddenSide.value = "left";
  } else if (dx >= PLAYER_HIDE_THRESHOLD) {
    playerHiddenSide.value = "right";
  }
};

const updatePlayerFloating = () => {
  const el = playerContainerRef.value;
  if (!el) return;
  if (!isMobile.value) {
    isPlayerFloating.value = false;
    return;
  }

  // 捲動容器頂端（NavBar 下方）就是懸浮時要對齊的位置
  const containerTop = scrollContainerEl
    ? scrollContainerEl.getBoundingClientRect().top
    : 0;
  const threshold = containerTop;
  playerFloatTop.value = threshold;

  const rectTop = el.getBoundingClientRect().top;
  if (isPlayerFloating.value) {
    // 佔位高度仍在，捲回原位就還原
    if (rectTop >= threshold) isPlayerFloating.value = false;
  } else {
    playerNaturalHeight.value = el.offsetHeight;
    if (rectTop < threshold) isPlayerFloating.value = true;
  }
};

const handleContentScroll = () => {
  if (floatingRafId !== null) return;
  floatingRafId = requestAnimationFrame(() => {
    floatingRafId = null;
    updatePlayerFloating();
  });
};

const startResize = (event) => {
  isResizing.value = true;
  document.addEventListener("mousemove", onResize);
  document.addEventListener("mouseup", stopResize);
  event.preventDefault();
};

const onResize = (event) => {
  if (!isResizing.value) return;
  const container = document.querySelector(".lg\\:flex-row");
  if (!container) return;
  const containerRect = container.getBoundingClientRect();
  const newLeftWidth =
    ((event.clientX - containerRect.left) / containerRect.width) * 100;
  if (newLeftWidth >= 20 && newLeftWidth <= 80) {
    songStore.leftWidth = newLeftWidth;
  }
};

const stopResize = () => {
  isResizing.value = false;
  document.removeEventListener("mousemove", onResize);
  document.removeEventListener("mouseup", stopResize);
};

/*-- Watchers（監聽狀態變化並同步 localStorage） --*/
watch(videoId, async (newId, oldId) => {
  if (newId && newId !== oldId) {
    if (isAutoNavigating.value) {
      // 自動換歌已透過 loadVideoById 處理，不需重建播放器
      isAutoNavigating.value = false;
      // 換歌後重新預計算下一首（shuffle 模式）
      if (songStore.playMode === "shuffle") {
        computeShuffleNextIndex();
      }
      return;
    }
    await loadSongWithLyricsReset(newId);
    await fetchplaylist();
    initializePlayer();
  }
});

/*-- 生命週期（初始化 & 清理） --*/
// Swipe from right edge to open Playlist Drawer
let touchStartX = 0;
let touchStartY = 0;

let skipEdgeSwipe = false;

const handleTouchStart = (e) => {
  // 從懸浮播放器把手/標籤開始的手勢不算邊緣滑動
  skipEdgeSwipe = !!e.target?.closest?.(
    ".player-drag-handle, .player-peek-tab",
  );
  touchStartX = e.touches[0].clientX;
  touchStartY = e.touches[0].clientY;
};

const handleTouchEnd = (e) => {
  if (skipEdgeSwipe) {
    skipEdgeSwipe = false;
    return;
  }
  const dx = e.changedTouches[0].clientX - touchStartX;
  const dy = e.changedTouches[0].clientY - touchStartY;
  const screenWidth = window.innerWidth;
  // 從右側 30px 內往左滑超過 60px，且水平移動量大於垂直
  if (
    touchStartX > screenWidth - 30 &&
    dx < -60 &&
    Math.abs(dx) > Math.abs(dy)
  ) {
    isPlaylistDrawerOpen.value = true;
  }
};

onMounted(async () => {
  isLoading.value = true;

  await fetchVideoData(uid);
  // 歌曲不存在時已切到 404 頁，後續初始化（播放清單、播放器）都不需要
  if (!videoData.value) return;
  checkMarquee();

  updateWindowSize();
  window.addEventListener("resize", updateWindowSize);
  window.addEventListener("keypress", handleKeyPress, true);
  window.addEventListener("touchstart", handleTouchStart, { passive: true });
  window.addEventListener("touchend", handleTouchEnd, { passive: true });

  fetchplaylist();

  // 監聽外層捲動容器，控制手機版懸浮播放器
  await nextTick();
  scrollContainerEl =
    playerContainerRef.value?.closest(".content") ??
    document.querySelector("main.content");
  (scrollContainerEl ?? window).addEventListener(
    "scroll",
    handleContentScroll,
    {
      passive: true,
    },
  );
  updatePlayerFloating();

  // 初始化播放器（自訂影片不需要等 YouTube API）
  if (isCustomSong(videoData.value) || (window.YT && window.YT.Player)) {
    initializePlayer();
  } else {
    window.onYouTubeIframeAPIReady = () => {
      initializePlayer();
    };
  }

  isLoading.value = false;
});

onUnmounted(() => {
  playbackChannel?.close();
  if (lyricIntervalId) {
    clearInterval(lyricIntervalId);
    lyricIntervalId = null;
  }
  if (player) {
    player.destroy();
    player = null;
  }
  (scrollContainerEl ?? window).removeEventListener(
    "scroll",
    handleContentScroll,
  );
  if (floatingRafId !== null) {
    cancelAnimationFrame(floatingRafId);
    floatingRafId = null;
  }
  window.removeEventListener("keypress", handleKeyPress);
  window.removeEventListener("resize", updateWindowSize);
  window.removeEventListener("touchstart", handleTouchStart);
  window.removeEventListener("touchend", handleTouchEnd);
  document.removeEventListener("mousemove", onResize);
  document.removeEventListener("mouseup", stopResize);
  clearTimeout(titleTapTimer);
  window.onYouTubeIframeAPIReady = null;
  document.getElementById(STRUCTURED_DATA_ID)?.remove();
});
</script>

<style scoped>
@reference "tailwindcss";

.gradient-text-tech-animated {
  background: linear-gradient(120deg, #4caf50, #2196f3, #673ab7, #4caf50);
  background-size: 300% 100%;
  -webkit-background-clip: text;
  background-clip: text;
  -webkit-text-fill-color: transparent;
  letter-spacing: 0.5px;
  animation: gradient-animation 8s ease infinite;
}

@keyframes gradient-animation {
  0% {
    background-position: 0% 50%;
  }

  50% {
    background-position: 100% 50%;
  }

  100% {
    background-position: 0% 50%;
  }
}

/* 來源資訊與備註：不被 flex 壓扁而裁掉文字，右側留空間給關閉鈕 */
.song-note {
  flex-shrink: 0;
  padding: 4px 40px 4px 16px;
}

.song-note :deep(.el-alert__close-btn) {
  top: 8px;
}

/* 當前歌詞底色：用 hex 而非 Tailwind v4 的 oklch，舊版電視瀏覽器不支援 oklch */
.current-lyric {
  background-color: #fef08a;
}

/* 點擊發音的假名單元 */
.kana-clickable {
  cursor: pointer;
  border-radius: 2px;
  transition: background-color 0.15s ease;
}

.kana-clickable:hover {
  background-color: rgba(64, 158, 255, 0.2);
}

/* 歌詞下方的羅馬拼音 */
.lyric-romaji {
  margin-top: -2px;
  font-size: 0.6em;
  line-height: 1.2;
  letter-spacing: 0;
  color: #6b7280;
  white-space: nowrap;
}

/* 歌詞中插入的 GIF：維持比例、不被 flex 壓扁 */
.lyric-gif {
  align-self: center;
  width: auto;
  max-width: none;
  flex-shrink: 0;
  user-select: none;
}

/* 手機版懸浮播放器 */
.floating-player {
  border-radius: 12px;
  overflow: hidden;
  background: #000;
  box-shadow: 0 8px 24px rgba(0, 0, 0, 0.28);
  animation: floating-player-in 0.18s ease-out;
  transition: left 0.22s cubic-bezier(0.22, 0.61, 0.36, 1);
}

/* 拖曳中不做過渡，讓它跟著手指走 */
.floating-player.is-dragging {
  transition: none;
}

@keyframes floating-player-in {
  from {
    opacity: 0.4;
    transform: translateY(-12px);
  }
  to {
    opacity: 1;
    transform: translateY(0);
  }
}

/* 懸浮播放器的拖曳把手（高度需與 PLAYER_HANDLE_HEIGHT 一致） */
.player-drag-handle {
  display: flex;
  height: 22px;
  align-items: center;
  justify-content: center;
  background: rgba(0, 0, 0, 0.85);
  touch-action: none;
}

.player-drag-grip {
  width: 42px;
  height: 4px;
  border-radius: 2px;
  background: rgba(255, 255, 255, 0.55);
}

/* 收起後露出的小標籤 */
.player-peek-tab {
  position: absolute;
  top: 0;
  bottom: 0;
  z-index: 2;
  display: flex;
  width: 28px;
  align-items: center;
  justify-content: center;
  background: rgba(0, 0, 0, 0.82);
  color: #fff;
  font-size: 20px;
  line-height: 1;
  touch-action: none;
}

.player-peek-tab.is-left {
  right: 0;
}

.player-peek-tab.is-right {
  left: 0;
}

/* 防止拖動時選取文字 */
.cursor-col-resize {
  user-select: none;
  -webkit-user-select: none;
  -moz-user-select: none;
  -ms-user-select: none;
}

/* Drawer 已 append-to-body，不在元件根節點底下，需用 :global */
:global(.playlist-drawer .el-drawer__header) {
  margin-bottom: 0px;
}

.marquee-wrapper {
  overflow: hidden;
  white-space: nowrap;
}

.marquee-item {
  display: inline-block;
}

.is-marquee {
  display: inline-block;
  animation: marquee-scroll 12s linear infinite;
}

@keyframes marquee-scroll {
  0% {
    transform: translateX(0);
  }
  100% {
    transform: translateX(-50%);
  }
}

:deep(.in-playlist),
:deep(.in-playlist:hover) {
  background-color: #ecf5ff !important;
  color: #409eff !important;
}

:deep(.el-button:not(.is-disabled):hover),
:deep(.el-button:not(.is-disabled):focus) {
  background-color: var(--el-button-bg-color) !important;
  border-color: var(--el-button-border-color) !important;
  color: var(--el-button-text-color) !important;
}

ruby {
  ruby-align: center;
}

/* 英文單字之間的間距（gap-1 之外再補約一個空白寬） */
.lyric-latin-gap {
  margin-inline-end: 0.3em;
}
</style>
