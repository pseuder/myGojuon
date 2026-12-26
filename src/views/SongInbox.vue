<template>
  <div class="flex flex-col gap-4 px-3 py-4 md:px-6">
    <h1 class="text-2xl font-bold text-indigo-700">歌曲輸入</h1>

    <p v-if="!authStore.isAdmin">
      此頁僅限管理員使用，請先
      <router-link class="text-indigo-700 underline" to="/Profile"
        >登入</router-link
      >。
    </p>

    <template v-else>
      <el-form label-position="top" @submit.prevent="save">
        <el-form-item label="歌手（須與網站上的名稱相同；留空＝待整理）">
          <el-input v-model="form.artist" />
        </el-form-item>
        <el-form-item label="YouTube source_id 或網址">
          <el-input v-model="form.source" :disabled="!!editing" />
        </el-form-item>
        <el-form-item label="歌名（選填，留空由 Claude 依影片判斷）">
          <el-input v-model="form.name">
            <template #append>
              <el-button :disabled="!form.name.trim()" @click="searchLyrics">
                搜尋歌詞
              </el-button>
            </template>
          </el-input>
        </el-form-item>
        <el-form-item
          :label="`歌詞（一行一句，段落空行會自動移除）${lineCount(form.lyrics)} 行`"
        >
          <el-input v-model="form.lyrics" type="textarea" :rows="14" />
        </el-form-item>
        <el-button type="primary" native-type="submit" :loading="isSaving">
          {{ editing ? "儲存修改" : "儲存" }}
        </el-button>
        <el-button v-if="editing" @click="resetForm">取消修改</el-button>
      </el-form>

      <h2 class="text-xl font-bold">清單</h2>
      <div class="flex flex-wrap items-center gap-2">
        <el-radio-group v-model="statusFilter">
          <el-radio-button
            v-for="(label, status) in STATUS_LABELS"
            :key="status"
            :value="status"
          >
            {{ label }} {{ countOf(status) }}
          </el-radio-button>
        </el-radio-group>
        <!-- 待補歌詞是自動收集的，數量多，可只看一位歌手（依觀看數排序） -->
        <el-select
          v-if="statusFilter === 'collected'"
          v-model="artistFilter"
          class="!w-56"
          placeholder="全部歌手"
          clearable
          filterable
        >
          <el-option
            v-for="[artist, count] in collectedArtists"
            :key="artist"
            :label="`${artist}（${count}）`"
            :value="artist"
          />
        </el-select>
      </div>
      <ul v-loading="isLoading" class="flex min-h-16 flex-col gap-2">
        <li
          v-for="song in shownSongs"
          :key="song.source_id"
          class="flex flex-wrap items-center justify-between gap-2 rounded-lg border border-gray-200 bg-white p-3"
        >
          <div class="min-w-0 flex-1 basis-60 break-words">
            <!-- 已發布到網站的歌才有編輯頁 -->
            <a
              v-if="isOnSite(song)"
              class="font-bold text-indigo-700 underline"
              :href="`/S/${song.source_id}`"
              target="_blank"
              >{{ titleOf(song) }}</a
            >
            <div v-else class="font-bold">{{ titleOf(song) }}</div>
            <div class="text-sm text-gray-600">
              {{ song.artist }}・
              <template v-if="song.status === 'collected'">
                {{ KIND_LABELS[song.kind] || song.kind }}・{{
                  formatViews(song.views)
                }}・
              </template>
              <template v-else>{{ lineCount(song.lyrics) }} 行・</template>
              <a
                class="underline"
                :href="`https://www.youtube.com/watch?v=${song.source_id}`"
                target="_blank"
                rel="noopener"
                >{{ song.source_id }}</a
              >
            </div>
            <div
              v-if="song.status === 'collected'"
              class="text-sm text-gray-500"
            >
              {{ song.video_title }}
            </div>
            <div v-else-if="!song.video_title" class="text-sm text-red-700">
              查不到影片標題，請確認 ID
            </div>
          </div>
          <el-tag :type="STATUS_TAG_TYPES[song.status]">
            {{ STATUS_LABELS[song.status] }}
          </el-tag>
          <el-tag
            v-if="isOnSite(song)"
            :type="song.is_public ? 'success' : 'info'"
          >
            {{ song.is_public ? "公開" : "未公開" }}
          </el-tag>
          <div>
            <el-button size="small" @click="edit(song)">
              {{ song.status === "collected" ? "補歌詞" : "修改" }}
            </el-button>
            <el-button size="small" type="danger" plain @click="remove(song)">
              刪除
            </el-button>
          </div>
        </li>
      </ul>
    </template>
  </div>
</template>

<script setup>
import { computed, reactive, ref, watch } from "vue";
import { ElMessage, ElMessageBox } from "element-plus";
import { useApi } from "@/composables/useApi.js";
import { useAuthStore } from "@/stores/index.js";

const api = useApi();
const authStore = useAuthStore();

// 未儲存的內容留在瀏覽器：手機切去複製歌詞時，分頁可能被系統回收重新載入
const DRAFT_KEY = "songInboxDraft";
const EMPTY = { artist: "", source: "", name: "", lyrics: "" };
const loadDraft = () => {
  try {
    return JSON.parse(localStorage.getItem(DRAFT_KEY)) || {};
  } catch {
    return {};
  }
};
const draft = loadDraft();
const form = reactive({ ...EMPTY, ...draft.form });
const editing = ref(draft.editing ?? null);
watch([form, editing], () =>
  localStorage.setItem(
    DRAFT_KEY,
    JSON.stringify({ form, editing: editing.value }),
  ),
);

const songs = ref([]);
const isLoading = ref(false);
const isSaving = ref(false);

const lineCount = (text) => text.split("\n").filter((l) => l.trim()).length;
const titleOf = (song) => song.name || song.video_title || song.source_id;
const isOnSite = (song) => typeof song.is_public === "boolean";

// collected：collect_songs.py 自動收集、還沒有歌詞；補上歌詞儲存後變成 pending
const STATUS_LABELS = {
  pending: "待處理",
  collected: "待補歌詞",
  published: "已處理",
};
const STATUS_TAG_TYPES = {
  pending: "warning",
  collected: "info",
  published: "success",
};
const KIND_LABELS = {
  official_mv: "官方 MV",
  official: "官方",
  cover: "Cover",
};
const statusFilter = ref("pending");
const artistFilter = ref("");
const countOf = (status) =>
  songs.value.filter((s) => s.status === status).length;
const formatViews = (views) =>
  views == null ? "" : `${Number(views).toLocaleString()} 次觀看`;
const collectedArtists = computed(() => {
  const counts = new Map();
  for (const s of songs.value)
    if (s.status === "collected")
      counts.set(s.artist, (counts.get(s.artist) || 0) + 1);
  return [...counts];
});
const shownSongs = computed(() =>
  songs.value.filter(
    (s) =>
      s.status === statusFilter.value &&
      (s.status !== "collected" ||
        !artistFilter.value ||
        s.artist === artistFilter.value),
  ),
);

// 後端錯誤一律是 HTTP 200，要看 status
const call = async (request) => {
  const res = await request;
  if (res.status !== "success") throw new Error(res.message);
  return res.data;
};

const fetchSongs = async () => {
  isLoading.value = true;
  try {
    songs.value = await call(api.get("/song_queue"));
  } catch (err) {
    ElMessage.error(err.message);
  } finally {
    isLoading.value = false;
  }
};

// 用 Google 搜尋「歌手 歌名 歌詞」
const searchLyrics = () => {
  const q = [form.artist.trim(), form.name.trim(), "歌詞"]
    .filter(Boolean)
    .join(" ");
  window.open(
    `https://www.google.com/search?${new URLSearchParams({ q })}`,
    "_blank",
    "noopener",
  );
};

// 歌手沿用到下一首
const resetForm = () => {
  editing.value = null;
  Object.assign(form, { ...EMPTY, artist: form.artist });
};

const save = async () => {
  isSaving.value = true;
  try {
    const song = await call(
      api.post("/save_song_queue", { ...form, is_edit: !!editing.value }),
    );
    ElMessage.success(`已儲存：${titleOf(song)}`);
    resetForm();
    await fetchSongs();
  } catch (err) {
    ElMessage.error(err.message);
  } finally {
    isSaving.value = false;
  }
};

const confirm = (message) =>
  ElMessageBox.confirm(message, "提示", {
    confirmButtonText: "確定",
    cancelButtonText: "取消",
    type: "warning",
  }).then(
    () => true,
    () => false,
  );

const edit = async (song) => {
  const saved = songs.value.find((s) => s.source_id === editing.value);
  const isDirty = form.lyrics.trim() && form.lyrics !== saved?.lyrics;
  if (isDirty && !(await confirm("表單裡的歌詞還沒儲存，要捨棄嗎？"))) return;
  editing.value = song.source_id;
  Object.assign(form, {
    artist: song.artist,
    source: song.source_id,
    name: song.name,
    lyrics: song.lyrics,
  });
  document.querySelector(".content")?.scrollTo({ top: 0 });
};

const remove = async (song) => {
  const message =
    song.status === "collected"
      ? `不收錄「${titleOf(song)}」？之後不會再自動收集這支影片。`
      : `從清單刪除「${titleOf(song)}」？刪除後無法復原。`;
  if (!(await confirm(message))) return;
  try {
    await call(api.post("/delete_song_queue", { source_id: song.source_id }));
    if (editing.value === song.source_id) resetForm();
    ElMessage.success("已刪除");
    await fetchSongs();
  } catch (err) {
    ElMessage.error(err.message);
  }
};

watch(
  () => authStore.isAdmin,
  (isAdmin) => isAdmin && fetchSongs(),
  { immediate: true },
);
</script>
