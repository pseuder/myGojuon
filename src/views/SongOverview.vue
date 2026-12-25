<template>
  <div class="flex w-full flex-col p-2 lg:h-full">
    <el-tabs
      v-model="activeTabName"
      type="border-card"
      class="song-overview-tabs flex h-full flex-col overflow-hidden"
      @tab-remove="handleTabRemove"
    >
      <!-- ===== Tab 1: 歌手 ===== -->
      <el-tab-pane :label="t('artists')" name="artists">
        <div
          ref="artistListRef"
          class="flex h-full w-full flex-1 flex-wrap content-start justify-center gap-4 overflow-y-auto p-2"
        >
          <!-- 歌手 loading -->
          <template v-if="isArtistsLoading && allArtists.length === 0">
            <div class="flex w-full cursor-pointer flex-col sm:w-fit">
              <div
                v-for="i in 6"
                :key="`skeleton-artist-${i}`"
                class="flex w-full flex-col"
              >
                <el-card class="h-52 w-full p-0 sm:w-80 md:w-96" shadow="hover">
                  <el-skeleton animated>
                    <template #template>
                      <el-skeleton-item variant="image" class="h-52 w-full" />
                    </template>
                  </el-skeleton>
                </el-card>
                <el-skeleton animated class="mt-2">
                  <template #template>
                    <el-skeleton-item variant="text" class="w-48" />
                  </template>
                </el-skeleton>
              </div>
            </div>
          </template>
          <!-- 歌手卡片 -->
          <!-- 用真正的 <a href> 讓搜尋引擎能爬到各歌手頁；點擊時攔截改走站內分頁邏輯 -->
          <template v-else v-for="artist in allArtists" :key="artist.artist_id">
            <a
              :href="localePath(`/SongOverview?artist=${artist.artist_id}`)"
              class="flex w-full cursor-pointer flex-col text-inherit no-underline sm:w-fit"
              @click.prevent="handleArtistSelect(artist.artist_id, artist.name)"
            >
              <el-card class="h-52 w-full p-0 sm:w-80 md:w-96" shadow="hover">
                <!-- 優先載入 WebP；新歌手若尚未轉檔則退回 jpg -->
                <img
                  :src="`/thumbnails/${artist.name}.webp`"
                  @error="handleThumbnailError($event, artist.name)"
                  loading="lazy"
                  decoding="async"
                  width="384"
                  height="208"
                  class="h-full w-full"
                  :alt="artist.name"
                  style="object-fit: cover; object-position: top"
                />
              </el-card>
              <div class="text-lg font-bold">
                {{ artist.name }} - {{ artist.song_count }} {{ t("songs") }}
              </div>
            </a>
          </template>
        </div>
      </el-tab-pane>

      <!-- ===== Tab 2: 我的清單 ===== -->
      <el-tab-pane :label="t('my_playlists')" name="playlists">
        <!-- 未登入提示 (moved playlist-detail content to its own tab) -->
        <div
          v-if="!authStore.isLoggedIn"
          class="flex h-full flex-col items-center justify-center gap-4 text-gray-400"
          v-loading="playlistStore.isFetching"
        >
          <el-icon class="text-6xl"><StarFilled /></el-icon>
          <p class="text-lg">{{ t("login_to_use_playlist") }}</p>
        </div>

        <!-- 播放清單總覽 -->
        <div
          v-else-if="authStore.isLoggedIn"
          class="flex h-full flex-col overflow-hidden"
          v-loading="playlistStore.isFetching"
        >
          <!-- 標題列 -->
          <div class="mb-4 flex flex-none items-center justify-end">
            <el-button type="primary" @click="showCreatePlaylistDialog = true">
              <el-icon class="mr-1"><Plus /></el-icon>
              {{ t("create_playlist") }}
            </el-button>
          </div>

          <!-- 清單卡片 grid -->
          <div
            class="flex w-full flex-1 flex-wrap content-start justify-center gap-4 overflow-y-auto p-2"
          >
            <!-- 我的最愛 (固定第一個) -->
            <div class="flex w-full cursor-pointer flex-col sm:w-fit">
              <el-card class="h-52 w-full p-0 sm:w-80 md:w-96" shadow="hover">
                <div
                  class="flex h-full w-full items-center justify-center bg-linear-to-br from-red-100 to-pink-200"
                  @click="openFavoritesPlaylist"
                >
                  <el-icon class="text-8xl text-red-400"
                    ><StarFilled
                  /></el-icon>
                </div>

                <template #footer
                  ><div
                    class="bg-linear-to-br from-red-100 to-pink-200 p-2 text-lg font-bold"
                  >
                    {{ t("my_favorites") }} —
                    {{ playlistStore.favorites.length }}
                    {{ t("songs") }}
                  </div></template
                >
              </el-card>
            </div>

            <!-- 自訂清單 -->
            <template
              v-for="pl in playlistStore.customPlaylists"
              :key="pl.playlist_id"
            >
              <div
                v-if="pl.name !== 'My Favorite'"
                class="flex w-full flex-col sm:w-fit"
              >
                <el-card
                  class="relative h-52 w-full cursor-pointer p-0 sm:w-80 md:w-96"
                  shadow="hover"
                  @click="openCustomPlaylist(pl)"
                >
                  <div
                    class="flex h-full w-full items-center justify-center bg-linear-to-br from-blue-100 to-indigo-200"
                  >
                    <el-icon class="text-8xl text-blue-400"
                      ><Headset
                    /></el-icon>
                  </div>
                  <!-- 操作按鈕 (右上角) -->
                  <div class="absolute top-2 right-2 flex gap-1" @click.stop>
                    <el-button
                      circle
                      size="small"
                      type="warning"
                      @click="openRenameDialog(pl)"
                    >
                      <el-icon><Edit /></el-icon>
                    </el-button>
                    <el-button
                      circle
                      size="small"
                      type="danger"
                      @click="handleDeletePlaylist(pl.playlist_id)"
                    >
                      <el-icon><Delete /></el-icon>
                    </el-button>
                  </div>

                  <template #footer
                    ><div
                      class="bg-linear-to-br from-blue-100 to-indigo-200 p-2 text-lg font-bold"
                    >
                      {{ pl.name }} — {{ pl.songs.length }} {{ t("songs") }}
                    </div></template
                  >
                </el-card>
                <!-- <div class="mt-1 text-lg font-bold">
                  {{ pl.name }} — {{ pl.songs.length }} {{ t("songs") }}
                </div> -->
              </div>
            </template>

            <!-- 空清單提示 -->
            <div
              v-if="playlistStore.customPlaylists.length === 0"
              class="w-full pt-8 text-center text-gray-400"
            >
              {{ t("no_playlists_yet") }}
            </div>
          </div>
        </div>
      </el-tab-pane>

      <!-- ===== Tab 3: 歌手歌曲 (dynamic, closable)：每位歌手一個 tab，只能由使用者按 x 關閉 ===== -->
      <el-tab-pane
        v-for="tab in artistTabs"
        :key="tab.artist_id"
        :label="tab.name"
        :name="artistTabName(tab.artist_id)"
        :closable="true"
      >
        <div class="flex h-full flex-col overflow-hidden">
          <!-- Sorting controls（每個 tab 各自保存搜尋與排序） -->
          <div class="mb-2 flex gap-4">
            <el-input
              v-model="tab.query"
              class="grow"
              :placeholder="t('search_placeholder')"
              clearable
            />

            <button
              @click="toggleSort(tab, 'views')"
              class="flex shrink-0 items-center gap-1 rounded transition-colors hover:bg-gray-100 dark:hover:bg-gray-700"
              :class="{
                'bg-gray-100 dark:bg-gray-700': tab.sortBy === 'views',
              }"
            >
              <el-icon><View /></el-icon>
              <span class="flex flex-col text-xs leading-none">
                <span
                  :class="{
                    'text-blue-500':
                      tab.sortBy === 'views' && tab.sortOrder === 'desc',
                  }"
                  >▲</span
                >
                <span
                  :class="{
                    'text-blue-500':
                      tab.sortBy === 'views' && tab.sortOrder === 'asc',
                  }"
                  >▼</span
                >
              </span>
            </button>

            <button
              @click="toggleSort(tab, 'publish_date')"
              class="flex shrink-0 items-center gap-1 rounded transition-colors hover:bg-gray-100 dark:hover:bg-gray-700"
              :class="{
                'bg-gray-100 dark:bg-gray-700': tab.sortBy === 'publish_date',
              }"
            >
              <el-icon><Calendar /></el-icon>
              <span class="flex flex-col text-xs leading-none">
                <span
                  :class="{
                    'text-blue-500':
                      tab.sortBy === 'publish_date' && tab.sortOrder === 'desc',
                  }"
                  >▲</span
                >
                <span
                  :class="{
                    'text-blue-500':
                      tab.sortBy === 'publish_date' && tab.sortOrder === 'asc',
                  }"
                  >▼</span
                >
              </span>
            </button>
          </div>

          <!-- Video cards -->
          <el-space
            class="w-full flex-1 justify-center overflow-x-hidden overflow-y-auto sm:w-fit"
            style="touch-action: pan-y; overflow-x: hidden !important"
            wrap
          >
            <template v-if="tab.isLoading && tab.videos.length === 0">
              <el-card
                v-for="i in 8"
                :key="`skeleton-video-${i}`"
                class="h-52 w-full p-0 sm:w-80 md:w-96"
                shadow="hover"
              >
                <div class="p-4">
                  <el-skeleton animated>
                    <template #template>
                      <el-skeleton-item variant="image" class="h-48 w-full" />
                      <div class="mt-4">
                        <el-skeleton-item variant="text" class="w-full" />
                      </div>
                      <div class="mt-2 flex gap-2">
                        <el-skeleton-item variant="text" class="w-16" />
                        <el-skeleton-item variant="text" class="w-20" />
                      </div>
                    </template>
                  </el-skeleton>
                </div>
              </el-card>
            </template>

            <template
              v-else
              v-for="video in getSortedVideos(tab)"
              :key="video.source_id"
            >
              <VideoCard
                :video="video"
                :url="resolveVideoUrl(tab.artist_id, video.source_id)"
                @toggle-favorite="handleToggleFavorite"
                @add-to-playlist="handleAddToPlaylist"
                @remove-from-playlist="handleRemoveFromPlaylist"
              />
            </template>
          </el-space>
        </div>
      </el-tab-pane>

      <!-- ===== Tab 4: 播放清單詳情 (dynamic, closable) ===== -->
      <el-tab-pane
        v-if="playlistTab"
        :label="playlistTab.name"
        name="playlist-detail"
        :closable="true"
      >
        <div class="flex h-full flex-col overflow-hidden">
          <el-space
            v-if="selectedPlaylistSongs.length > 0"
            class="w-full flex-1 justify-center overflow-x-hidden overflow-y-auto"
            wrap
          >
            <VideoCard
              v-for="video in selectedPlaylistSongs"
              :key="video.source_id"
              :video="video"
              :url="resolvePlaylistVideoUrl(video.source_id)"
              @toggle-favorite="handleToggleFavorite"
              @add-to-playlist="handleAddToPlaylist"
              @remove-from-playlist="handleRemoveFromPlaylist"
            />
          </el-space>
          <div
            v-else
            class="flex flex-1 items-center justify-center text-gray-400"
          >
            {{ t("empty_playlist") }}
          </div>
        </div>
      </el-tab-pane>
    </el-tabs>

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

    <!-- 回到頂部按鈕 (只在 sm 以下顯示) -->
    <el-button
      class="fixed right-6 bottom-6 z-999 shadow-[0_4px_12px_rgba(0,0,0,0.2)] sm:hidden"
      style="width: 40px; height: 40px; font-size: 20px"
      type="primary"
      @click="scrollToTop"
      title="回到最上方"
      circle
    >
      <el-icon><Upload /></el-icon>
    </el-button>

    <!-- 改名 Dialog -->
    <el-dialog
      v-model="showRenameDialog"
      :title="t('new_playlist_name')"
      width="320px"
      :close-on-click-modal="false"
    >
      <el-input
        v-model="renameInput"
        :placeholder="t('enter_playlist_name')"
        @keyup.enter="handleRenamePlaylist"
        maxlength="50"
        show-word-limit
      />
      <template #footer>
        <el-button @click="showRenameDialog = false">{{
          t("cancel")
        }}</el-button>
        <el-button
          type="primary"
          :disabled="!renameInput.trim()"
          @click="handleRenamePlaylist"
        >
          {{ t("confirm") }}
        </el-button>
      </template>
    </el-dialog>
  </div>
</template>

<script setup>
import {
  ref,
  onMounted,
  onActivated,
  onDeactivated,
  onUnmounted,
  nextTick,
  computed,
  watch,
} from "vue";
import { useRouter, useRoute } from "vue-router";
import { ElMessage, ElMessageBox } from "element-plus";
import {
  StarFilled,
  Plus,
  Delete,
  Edit,
  Headset,
  View,
  Calendar,
  Upload,
} from "@element-plus/icons-vue";
import VideoCard from "@/components/VideoCard.vue";
import { findIconTags } from "@/utils/songTags.js";
import { useLocalePath } from "@/composables/useLocalePath.js";

/*-- router --*/
const router = useRouter();
const route = useRoute();
const localePath = useLocalePath();

/*-- i18n --*/
import { useI18n } from "vue-i18n";
const { t, locale } = useI18n();

/*-- API --*/
import { useApi } from "@/composables/useApi.js";
const MYAPI = useApi();

/*-- Playlist Store --*/
import { usePlaylistStore, useAuthStore } from "@/stores";
const playlistStore = usePlaylistStore();
const authStore = useAuthStore();

// --- 歌手資料 ---
const allArtists = ref([]);
const isArtistsLoading = ref(true);

// --- Tab 狀態 ---
// 'artists' | 'playlists' | 'artist-<artist_id>' | 'playlist-detail'
const activeTabName = ref("artists");
// 每位開啟的歌手一個 tab，各自保存歌曲、載入狀態、搜尋與排序
// { artist_id, name, videos, isLoading, query, sortBy, sortOrder }
const artistTabs = ref([]);
const ARTIST_TAB_PREFIX = "artist-";
const artistTabName = (artistId) => `${ARTIST_TAB_PREFIX}${artistId}`;
const isArtistTabName = (name) =>
  typeof name === "string" && name.startsWith(ARTIST_TAB_PREFIX);
const activeArtistTab = computed(
  () =>
    artistTabs.value.find(
      (tab) => artistTabName(tab.artist_id) === activeTabName.value,
    ) || null,
);

// --- 我的清單分頁狀態 ---
const playlistTab = ref(null); // { name: string, type: 'favorites' | 'custom', playlist_id?: string } | null
const showCreatePlaylistDialog = ref(false);
const newPlaylistName = ref("");
const showRenameDialog = ref(false);
const renameInput = ref("");
const renamingPlaylistId = ref(null);

// 當前選中清單的歌曲列表 (computed)
const selectedPlaylistSongs = computed(() => {
  if (!playlistTab.value) return [];
  if (playlistTab.value.type === "favorites") {
    return playlistStore.favorites;
  }
  const pl = playlistStore.customPlaylists.find(
    (p) => p.playlist_id === playlistTab.value.playlist_id,
  );
  return pl ? pl.songs : [];
});

// 輔助函式: 解析路由
const resolveVideoUrl = (artistId, source_id) => {
  const base = "/SongPractice/" + source_id;
  if (artistId) {
    return localePath(base + `?artist_id=${artistId}`);
  }
  return localePath(base);
};

// 輔助函式: 解析路由（帶 playlist 上下文，供清單內歌曲使用）
const resolvePlaylistVideoUrl = (source_id) => {
  const base = "/SongPractice/" + source_id;
  if (!playlistTab.value) return localePath(base);
  if (playlistTab.value.type === "favorites") {
    return localePath(base + "?from=favorites");
  }
  if (playlistTab.value.type === "custom" && playlistTab.value.playlist_id) {
    return localePath(
      base + `?from=playlist&playlist_id=${playlistTab.value.playlist_id}`,
    );
  }
  return localePath(base);
};

// 縮圖 WebP 載入失敗時改用 jpg（只退回一次，避免無限觸發 error）
const handleThumbnailError = (event, artistName) => {
  const img = event.target;
  if (img.dataset.fallback) return;
  img.dataset.fallback = "1";
  img.src = `/thumbnails/${artistName}.jpg`;
};

/*-- 歌手列表捲動位置（離開歌手分頁時記住，回來時還原） --*/
const artistListRef = ref(null);
const artistListScrollPosition = ref(0);

/*-- 過濾&排序（每個歌手 tab 各自一份） --*/
const getSortedVideos = (tab) => {
  const searchTerm = tab.query.toLowerCase().trim();
  const videos = searchTerm
    ? tab.videos.filter((video) => {
        const nameMatch = video.song_name?.toLowerCase().includes(searchTerm);
        const tagsMatch = video.tags?.toLowerCase().includes(searchTerm);
        // 圖案標籤與應援標記也能用顯示的文字搜尋（例如「合唱」找到 🎤）
        const labels = findIconTags(video.tags).map((item) => t(item.labelKey));
        if (video.is_fanchant) labels.push(t("fanchant"));
        const labelsMatch = labels.some((label) =>
          label.toLowerCase().includes(searchTerm),
        );
        return nameMatch || tagsMatch || labelsMatch;
      })
    : [...tab.videos];

  if (tab.sortBy === "views") {
    videos.sort((a, b) => {
      const viewsA = parseInt(a.views) || 0;
      const viewsB = parseInt(b.views) || 0;
      return tab.sortOrder === "desc" ? viewsB - viewsA : viewsA - viewsB;
    });
  } else if (tab.sortBy === "publish_date") {
    videos.sort((a, b) => {
      const dateA = new Date(a.publish_date || 0);
      const dateB = new Date(b.publish_date || 0);
      return tab.sortOrder === "desc" ? dateB - dateA : dateA - dateB;
    });
  }

  return videos;
};

// Event: 排序
const toggleSort = (tab, field) => {
  if (tab.sortBy === field) {
    if (tab.sortOrder === "desc") {
      tab.sortOrder = "asc";
    } else {
      tab.sortBy = null;
      tab.sortOrder = "desc";
    }
  } else {
    tab.sortBy = field;
    tab.sortOrder = "desc";
  }
};

// 開啟歌手 tab：已開啟就切過去，否則新增一個並載入歌曲
const openArtistTab = (artistId, artistName) => {
  const id = String(artistId);
  if (!artistTabs.value.some((tab) => tab.artist_id === id)) {
    artistTabs.value.push({
      artist_id: id,
      name: artistName || id,
      videos: [],
      isLoading: true,
      query: "",
      sortBy: null,
      sortOrder: "desc",
    });
    // 取回 reactive proxy，之後寫入 videos 才會觸發畫面更新
    fetchArtistSongs(artistTabs.value[artistTabs.value.length - 1]);
  }
  activeTabName.value = artistTabName(id);
};

// Event: 點擊歌手
const handleArtistSelect = (artistId, artistName) => {
  openArtistTab(artistId, artistName);
};

// Event: 關閉 Tab（歌手 or 播放清單詳情）
const handleTabRemove = (tabName) => {
  if (isArtistTabName(tabName)) {
    const index = artistTabs.value.findIndex(
      (tab) => artistTabName(tab.artist_id) === tabName,
    );
    if (index === -1) return;
    artistTabs.value.splice(index, 1);
    // 關掉的是目前分頁 → 切到相鄰的歌手 tab，沒有就回歌手列表
    if (activeTabName.value === tabName) {
      const next = artistTabs.value[index] || artistTabs.value[index - 1];
      activeTabName.value = next ? artistTabName(next.artist_id) : "artists";
    }
  } else if (tabName === "playlist-detail") {
    playlistTab.value = null;
    activeTabName.value = "playlists";
  }
};

// 切換分頁時：同步網址的 ?artist=，並保存/還原歌手列表捲動位置
watch(activeTabName, async (newName, oldName) => {
  // flush: 'pre' → 此時 DOM 尚未切換，歌手列表仍可讀到 scrollTop
  if (oldName === "artists" && artistListRef.value) {
    artistListScrollPosition.value = artistListRef.value.scrollTop;
  }

  const artistQuery = activeArtistTab.value?.artist_id;
  if (route.query.artist !== artistQuery) {
    router.replace({ query: artistQuery ? { artist: artistQuery } : {} });
  }

  if (newName === "artists") {
    await nextTick();
    if (artistListRef.value && artistListScrollPosition.value > 0) {
      artistListRef.value.scrollTop = artistListScrollPosition.value;
    }
  }
});

// 載入歌手列表（共用同一個請求，避免 onMounted / onActivated 重複打 API）
let artistsListPromise = null;
const ensureArtistsList = () => {
  if (allArtists.value.length > 0) return Promise.resolve();
  if (!artistsListPromise) {
    isArtistsLoading.value = true;
    artistsListPromise = MYAPI.get("/get_artists_list")
      .then((res) => {
        allArtists.value = res.data;
      })
      .catch((error) => {
        console.error("Error fetching artists:", error);
        ElMessage({ type: "error", message: t("error_loading_data") });
        artistsListPromise = null;
      })
      .finally(() => {
        isArtistsLoading.value = false;
      });
  }
  return artistsListPromise;
};

// 獲取某歌手所有影片（結果寫回該 tab，不會被其他歌手的請求覆蓋）
const fetchArtistSongs = async (tab) => {
  tab.isLoading = true;
  try {
    const videoRes = await MYAPI.get("/get_artist_songs", {
      artist_id: tab.artist_id,
    });
    if (videoRes["status"] == "success") {
      tab.videos = videoRes["data"];
    } else {
      ElMessage({
        type: videoRes["status"],
        message: videoRes["message"],
      });
    }
  } catch (error) {
    console.error("Error fetching data:", error);
    ElMessage({
      type: "error",
      message: t("error_loading_data"),
    });
  } finally {
    tab.isLoading = false;
  }
};

// 網址帶 ?artist=xxx 時開啟（或切到）該歌手 tab
const openArtistFromRoute = async () => {
  const artistId = route.query.artist;
  if (!artistId || typeof artistId !== "string") return;
  await ensureArtistsList();
  const found = allArtists.value.find(
    (a) => String(a.artist_id) === String(artistId),
  );
  openArtistTab(artistId, found?.name);
};

// ===== 歌單 Events =====

// Event: 切換我的最愛
const handleToggleFavorite = async (video) => {
  try {
    const result = await playlistStore.toggleFavorite(video);
    // ElMessage.success(result?.message);
  } catch (error) {
    console.error("Error toggling favorite:", error);
  }
};

// Event: 加入自訂清單
const handleAddToPlaylist = async (command, video) => {
  if (command === "__new__") {
    pendingAddVideo.value = video;
    newPlaylistName.value = "";
    showCreatePlaylistDialog.value = true;
    return;
  }
  let playlistID = command;
  try {
    const result = await playlistStore.addSongToCustomPlaylist(
      playlistID,
      video.source_id,
    );
    ElMessage.success(result?.message);
  } catch (error) {
    console.error("Error adding to playlist:", error);
    ElMessage({ type: "error", message: t("error_loading_data") });
  }
};

const handleRemoveFromPlaylist = async (playlistId, video) => {
  try {
    const result = await playlistStore.removeSongFromCustomPlaylist(
      playlistId,
      video.source_id,
    );
    ElMessage.success(result?.message);
  } catch (error) {
    console.error("Error removing from playlist:", error);
    ElMessage({ type: "error", message: t("error_loading_data") });
  }
};

// 暫存從「加入清單下拉」觸發的「建立新清單並加入」的歌曲
const pendingAddVideo = ref(null);

// Event: 建立清單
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

// Event: 刪除清單
const handleDeletePlaylist = (playlistId) => {
  ElMessageBox.confirm(t("confirm_delete_playlist"), t("warning"), {
    confirmButtonText: t("confirm"),
    cancelButtonText: t("cancel"),
    type: "warning",
  })
    .then(async () => {
      try {
        await playlistStore.deletePlaylist(playlistId);
        ElMessage({ type: "success", message: t("playlist_deleted") });
      } catch (error) {
        console.error("Error deleting playlist:", error);
        ElMessage({ type: "error", message: t("error_loading_data") });
      }
    })
    .catch(() => {});
};

// Event: 開啟改名 Dialog
const openRenameDialog = (pl) => {
  renamingPlaylistId.value = pl.playlist_id;
  renameInput.value = pl.name;
  showRenameDialog.value = true;
};

// Event: 改名清單
const handleRenamePlaylist = async () => {
  if (!renameInput.value.trim()) return;
  try {
    await playlistStore.renamePlaylist(
      renamingPlaylistId.value,
      renameInput.value,
    );
    ElMessage({ type: "success", message: t("playlist_renamed") });
    showRenameDialog.value = false;
    renamingPlaylistId.value = null;
  } catch (error) {
    console.error("Error renaming playlist:", error);
    ElMessage({ type: "error", message: t("error_loading_data") });
  }
};

// Event: 點擊「我的最愛」卡片
const openFavoritesPlaylist = () => {
  playlistTab.value = { type: "favorites", name: t("my_favorites") };
  activeTabName.value = "playlist-detail";
};

// Event: 點擊自訂清單卡片
const openCustomPlaylist = (pl) => {
  playlistTab.value = {
    type: "custom",
    playlist_id: pl.playlist_id,
    name: pl.name,
  };
  activeTabName.value = "playlist-detail";
};

// ===== 回到頂部 =====
const scrollToTop = () => {
  const scrollEl = document.querySelector(".content");
  scrollEl?.scrollTo({ top: 0, behavior: "smooth" });
};

// 目前選中的歌手（名稱一律從 allArtists 取，避免載入中把 artist_id 當成名稱寫進標題）
const selectedArtistInfo = computed(() => {
  const tab = activeArtistTab.value;
  if (!tab) return null;
  return (
    allArtists.value.find((a) => String(a.artist_id) === tab.artist_id) || null
  );
});

// 依是否選了歌手，產生不同的 title / description，讓每位歌手在搜尋結果可被辨識
const buildMeta = () => {
  const artist = selectedArtistInfo.value;
  if (!artist) {
    return {
      title: `${t("song_practice")} | ${t("meta.title")}`,
      description: t("meta.description"),
    };
  }
  const isEn = locale.value === "en";
  const videos = activeArtistTab.value?.videos ?? [];
  const sampleSongs = videos
    .map((v) => v.song_name)
    .filter(Boolean)
    .slice(0, 8);
  const songs = sampleSongs.length
    ? isEn
      ? `${sampleSongs.join(", ")}...`
      : `${sampleSongs.join("、")}…`
    : "";
  const count = videos.length || artist.song_count || "";
  return {
    title: `${t("artist_songs_title", { artist: artist.name })} | ${t("meta.title")}`,
    description: t("artist_songs_description", {
      artist: artist.name,
      count,
      songs,
    }),
  };
};

const updateMeta = () => {
  const { title, description } = buildMeta();
  document.title = title;

  document
    .querySelector('meta[name="description"]')
    .setAttribute("content", description);

  document
    .querySelector('meta[property="og:title"]')
    .setAttribute("content", title);
  document
    .querySelector('meta[property="og:description"]')
    .setAttribute("content", description);
  document
    .querySelector('meta[property="og:url"]')
    .setAttribute("content", window.location.href);
};

// keep-alive 下元件離開後仍存活，只在顯示中才改 <head>，避免蓋掉其他頁面的標題
const isPageActive = ref(false);
// 中英文頁共用同一個快取元件，語言切換時也要重產 meta
watch([selectedArtistInfo, () => activeArtistTab.value?.videos, locale], () => {
  if (isPageActive.value) updateMeta();
});

onActivated(() => {
  isPageActive.value = true;
  updateMeta();
  // keep-alive 回到此頁時，依網址的 ?artist= 開啟/切到對應歌手 tab
  openArtistFromRoute();
});

onDeactivated(() => {
  isPageActive.value = false;
});

onMounted(async () => {
  updateMeta();
  await Promise.all([
    ensureArtistsList(),
    openArtistFromRoute(),
    playlistStore.fetchPlaylists(),
  ]);
});

onUnmounted(() => {});
</script>

<style scoped>
.gradient-text-tech {
  background: linear-gradient(120deg, #4caf50, #2196f3, #673ab7, #4caf50);
  background-size: 300% 100%;
  -webkit-background-clip: text;
  background-clip: text;
  color: transparent;
  animation: gradient-animation 8s ease infinite;
  font-weight: bold;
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

:deep(.el-card__body) {
  height: 100%;
  width: 100%;
  padding: 0px;
}

/* Make el-tabs fill available height */
.song-overview-tabs {
  display: flex;
  flex-direction: column;
}

:deep(.song-overview-tabs .el-tabs__content) {
  flex: 1;
  overflow: hidden;
}

:deep(.song-overview-tabs .el-tab-pane) {
  height: 100%;
  overflow: hidden;
}

:deep(.el-space__item) {
  width: 100%;
}

:deep(.el-card__footer) {
  padding: 0;
}

@media (min-width: 576px) {
  :deep(.el-space__item) {
    width: fit-content;
  }
}
</style>
