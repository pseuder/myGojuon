<template>
  <div class="h-full px-4 py-4">
    <el-tabs
      v-model="activeTab"
      class="backend-tabs h-full"
      @tab-change="handleTabChange"
    >
      <el-tab-pane label="歌手列表" name="artists">
        <div class="flex flex-col gap-4">
          <div class="text-right">
            <el-button type="primary" @click="openImportDialog">
              從網址匯入歌曲
            </el-button>
          </div>
          <div class="table-container">
            <table ref="authorTableRef" class="native-table">
              <thead>
                <tr>
                  <th class="drag-handle-header"></th>
                  <th class="sortable">顯示順序</th>
                  <th class="sortable">作者</th>
                  <th class="sortable">歌曲數量</th>
                  <th class="sortable">公開</th>
                  <th class="operations"></th>
                </tr>
              </thead>
              <tbody>
                <tr
                  v-for="row in songTableData"
                  :key="row.artist_id"
                  :data-id="row.artist_id"
                  class="table-row"
                >
                  <td class="drag-handle"><DragIcon /></td>
                  <td>{{ row.display_order }}</td>
                  <td>{{ row.name }}</td>
                  <td>{{ row.song_count }}</td>
                  <td>{{ row.artist_is_public ? "是" : "否" }}</td>
                  <td class="operations">
                    <el-button
                      type="primary"
                      size="small"
                      @click="authorhandleEdit(row)"
                    >
                      顯示歌手所有歌曲
                    </el-button>
                  </td>
                </tr>
              </tbody>
            </table>
          </div>
        </div>
      </el-tab-pane>

      <el-tab-pane
        v-for="view in viewTabs"
        :key="view.name"
        :label="view.label"
        :name="view.name"
        lazy
      >
        <div class="flex flex-col gap-4">
          <div class="flex items-center justify-between">
            <span class="text-sm text-gray-500">
              {{ view.name }}，共 {{ viewStates[view.name].total }} 筆
            </span>
            <el-button
              :loading="viewStates[view.name].loading"
              @click="fetchViewData(view.name)"
            >
              重新整理
            </el-button>
          </div>
          <el-table
            :data="viewStates[view.name].rows"
            v-loading="viewStates[view.name].loading"
            border
            stripe
            max-height="70vh"
          >
            <el-table-column
              v-for="col in viewStates[view.name].columns"
              :key="col"
              :prop="col"
              :label="col"
              :min-width="columnMinWidth(view, col)"
              show-overflow-tooltip
            >
              <template #default="{ row }">
                {{ formatCell(row[col], col) }}
              </template>
            </el-table-column>
          </el-table>
          <el-pagination
            v-model:current-page="viewStates[view.name].page"
            v-model:page-size="viewStates[view.name].pageSize"
            :total="viewStates[view.name].total"
            :page-sizes="[20, 50, 100, 200]"
            layout="total, sizes, prev, pager, next, jumper"
            @current-change="fetchViewData(view.name)"
            @size-change="handleViewSizeChange(view.name)"
          />
        </div>
      </el-tab-pane>

      <el-tab-pane
        v-for="trend in usageTrendTabs"
        :key="trend.name"
        :label="trend.label"
        :name="trend.name"
        lazy
      >
        <UsageTrendChart
          :view-name="trend.view"
          :guest="trend.guest"
          :limit="trend.limit"
        />
      </el-tab-pane>
    </el-tabs>
  </div>

  <el-dialog
    :title="authorDialogTitle"
    v-model="authorDialogVisible"
    width="80%"
    top="5vh"
    style="height: 85vh; overflow: auto"
    body-class="h-[85%]"
  >
    <div class="h-full">
      <el-form
        :model="authorformData"
        ref="authorform"
        label-width="80px"
        label-position="left"
        v-loading="authorDialogLoading"
        class="h-full overflow-auto"
      >
        <el-form-item label="作者名稱" prop="name">
          <el-input v-model="authorformData.name" />
        </el-form-item>
        <el-form-item label="公開" prop="is_public">
          <el-switch v-model="authorformData.is_public" />
        </el-form-item>
        <el-form-item label="歌曲列表">
          <div class="mb-2 w-full text-right">
            <el-button
              type="primary"
              :disabled="!authorformData.songs.length"
              @click="sortSongsByViews"
            >
              依觀看次數排序
            </el-button>
          </div>
          <div class="table-container">
            <table class="native-table" ref="songTableRef">
              <thead>
                <tr>
                  <th class="drag-handle-header"></th>
                  <th>顯示順序</th>
                  <th>歌曲名稱</th>
                  <th>影片ID</th>
                  <th class="whitespace-nowrap">觀看次數</th>
                  <th class="whitespace-nowrap">發布日期</th>
                  <th>公開</th>
                  <th>標籤</th>
                  <th class="operations">操作</th>
                </tr>
              </thead>
              <tbody>
                <tr
                  v-for="song in authorformData.songs"
                  :key="song.song_id"
                  class="song-row"
                >
                  <td class="drag-handle"><DragIcon /></td>
                  <td>{{ song.display_order }}</td>
                  <td>{{ song.name }}</td>
                  <td>{{ song.source_id }}</td>
                  <td class="whitespace-nowrap">
                    {{ formatViews(song.views) }}
                  </td>
                  <td class="whitespace-nowrap">
                    {{ song.publish_date?.slice(0, 10) || "-" }}
                  </td>
                  <td>{{ song.is_public ? "是" : "否" }}</td>
                  <td>{{ song.tags }}</td>
                  <td class="operations">
                    <el-button
                      type="success"
                      size="small"
                      @click="songhandleJumpEdit(song)"
                      >跳轉編輯</el-button
                    >
                    <el-button
                      type="danger"
                      size="small"
                      @click="handleSongDelete(song)"
                    >
                      刪除歌曲
                    </el-button>
                  </td>
                </tr>
              </tbody>
            </table>
          </div>
        </el-form-item>
      </el-form>
    </div>
    <template #footer>
      <div class="shrink-0 text-right">
        <el-button type="primary" @click="updateAuthorInfo">更新</el-button>
        <el-button @click="authorDialogVisible = false">取消</el-button>
      </div>
    </template>
  </el-dialog>

  <el-dialog
    title="從網址匯入歌曲"
    v-model="importDialogVisible"
    width="80%"
    top="5vh"
    :close-on-click-modal="!importRunning"
    :close-on-press-escape="!importRunning"
    :show-close="!importRunning"
  >
    <el-form label-width="80px" label-position="left">
      <el-form-item label="歌曲網址">
        <el-input
          v-model="importForm.urls"
          type="textarea"
          :rows="5"
          placeholder="每行一個網址，例如 https://www.marumaru-x.com/japanese-song/play-xxxx"
          :disabled="importRunning"
        />
      </el-form-item>
      <el-form-item label="歌手名稱">
        <el-select
          v-model="importForm.artist"
          filterable
          allow-create
          default-first-option
          placeholder="選擇既有歌手或輸入新名稱"
          :disabled="importRunning"
          class="w-full"
        >
          <el-option
            v-for="row in songTableData"
            :key="row.artist_id"
            :label="row.name"
            :value="row.name"
          />
        </el-select>
      </el-form-item>
      <el-form-item label="公開">
        <el-switch v-model="importForm.is_public" :disabled="importRunning" />
      </el-form-item>
    </el-form>

    <div v-if="importResults.length" class="table-container">
      <table class="native-table">
        <thead>
          <tr>
            <th>網址</th>
            <th>狀態</th>
            <th>歌曲名稱</th>
            <th>發布網址 / 錯誤訊息</th>
          </tr>
        </thead>
        <tbody>
          <tr v-for="item in importResults" :key="item.url">
            <td class="break-all">{{ item.url }}</td>
            <td class="whitespace-nowrap">
              <el-tag :type="importStatusMap[item.status].type">
                {{ importStatusMap[item.status].label }}
              </el-tag>
            </td>
            <td>{{ item.name }}</td>
            <td class="break-all">
              <a
                v-if="item.status === 'success'"
                :href="`/S/${item.source_id}`"
                target="_blank"
                class="text-blue-500 underline"
              >
                {{ publishedUrl(item.source_id) }}
              </a>
              <span v-else-if="item.status === 'error'" class="text-red-500">
                {{ item.message }}
              </span>
            </td>
          </tr>
        </tbody>
      </table>
    </div>

    <template #footer>
      <div class="text-right">
        <el-button type="primary" :loading="importRunning" @click="startImport">
          {{ importRunning ? "發布中..." : "開始發布" }}
        </el-button>
        <el-button
          :disabled="importRunning"
          @click="importDialogVisible = false"
        >
          關閉
        </el-button>
      </div>
    </template>
  </el-dialog>
</template>

<script setup>
import { ref, reactive, onMounted, nextTick } from "vue";
import { ElMessageBox, ElMessage } from "element-plus";
import Sortable from "sortablejs";
import { useApi } from "@/composables/useApi.js";
import UsageTrendChart from "@/components/UsageTrendChart.vue";

const MYAPI = useApi();

// ========================================
// 通用工具
// ========================================

const DragIcon = {
  template: `
    <svg xmlns="http://www.w3.org/2000/svg" width="16" height="16" viewBox="0 0 16 16" fill="currentColor">
      <path d="M5 3a1 1 0 1 1 0 2 1 1 0 0 1 0-2zm6 0a1 1 0 1 1 0 2 1 1 0 0 1 0-2zM5 7a1 1 0 1 1 0 2 1 1 0 0 1 0-2zm6 0a1 1 0 1 1 0 2 1 1 0 0 1 0-2zm-6 4a1 1 0 1 1 0 2 1 1 0 0 1 0-2zm6 0a1 1 0 1 1 0 2 1 1 0 0 1 0-2z"/>
    </svg>
  `,
};

// 建立拖曳排序，若已有實例則先銷毀避免重複綁定
const createSortable = (prevInstance, tbodyEl, onEndCallback) => {
  if (prevInstance) prevInstance.destroy();
  return Sortable.create(tbodyEl, {
    animation: 150,
    handle: ".drag-handle",
    onEnd: onEndCallback,
  });
};

// 依陣列位置重新編號 display_order（從 1 開始）
const buildOrderData = (list, mapFn) =>
  list.map((item, index) => {
    item.display_order = index + 1;
    return mapFn(item, index);
  });

// ========================================
// 歌手列表（主表格）
// ========================================

const songTableData = ref([]);
const authorTableRef = ref(null);
let authorSortableInstance = null;

const authorfetchData = () => {
  MYAPI.get("/get_artists_list").then((res) => {
    if (res.status === "success") {
      songTableData.value = res.data;
      nextTick(() => authorinitSortable());
    } else {
      ElMessage({ type: res.status, message: res.message });
    }
  });
};

const authorinitSortable = () => {
  const tbody = authorTableRef.value.querySelector("tbody");
  authorSortableInstance = createSortable(
    authorSortableInstance,
    tbody,
    async ({ oldIndex, newIndex }) => {
      if (oldIndex === newIndex) return;
      ElMessage.info("拖曳結束，正在更新順序...");

      const [item] = songTableData.value.splice(oldIndex, 1);
      songTableData.value.splice(newIndex, 0, item);

      const orderData = buildOrderData(songTableData.value, (item) => ({
        artist_id: item.artist_id,
        display_order: item.display_order,
      }));

      await updateAuthorOrder(orderData);
    },
  );
};

const updateAuthorOrder = async (orderData) => {
  try {
    const res = await MYAPI.post("/update_artist_order", {
      new_orders: orderData,
    });
    if (res.status === "success") {
      ElMessage.success("作者順序更新成功！");
    } else {
      ElMessage.error(res.message || "更新順序失敗");
      authorfetchData();
    }
  } catch (error) {
    console.error("更新作者順序時發生錯誤:", error);
    ElMessage.error("更新順序時發生網路錯誤");
    authorfetchData();
  }
};

// ========================================
// 歌手 Dialog（編輯 + 歌曲列表）
// ========================================

const authorDialogTitle = "編輯作者";
const authorDialogVisible = ref(false);
const authorDialogLoading = ref(false);
const authorformData = ref({
  artist_id: null,
  name: "",
  is_public: false,
  songs: [],
});

const resetAuthorForm = () => {
  authorformData.value = {
    artist_id: null,
    name: "",
    is_public: false,
    songs: [],
  };
};

const authorhandleEdit = async (row) => {
  resetAuthorForm();
  authorDialogVisible.value = true;
  authorDialogLoading.value = true;
  try {
    const res = await MYAPI.get("/get_artist_info/" + row.artist_id);
    if (res.status !== "success") {
      ElMessage.error(res.message || "無法取得作者資訊");
      return;
    }
    const data = res.data;
    authorformData.value = {
      artist_id: data.artist_id,
      name: data.name,
      // PGSQL 回傳 boolean
      is_public: Boolean(data.is_public),
      songs: data.songs || [],
    };
    nextTick(() => songinitSortable());
  } finally {
    authorDialogLoading.value = false;
  }
};

// 以目前畫面上的歌曲順序組出送往後端的資料
const currentSongOrder = () =>
  buildOrderData(authorformData.value.songs, (item) => ({
    song_id: item.song_id,
    display_order: item.display_order,
  }));

const saveArtistInfoAndSongOrder = () =>
  MYAPI.post("/update_artist_info_and_song_order", {
    artist_id: authorformData.value.artist_id,
    artist_name: authorformData.value.name,
    artist_is_public: authorformData.value.is_public ? 1 : 0,
    new_orders: currentSongOrder(),
  });

const formatViews = (views) =>
  views == null ? "-" : Number(views).toLocaleString();

// 依觀看次數由高到低排序（無資料者排最後），只改畫面，按「更新」才儲存
const sortSongsByViews = () => {
  const viewsOf = (song) => (song.views == null ? -1 : Number(song.views));
  authorformData.value.songs.sort((a, b) => viewsOf(b) - viewsOf(a));
  currentSongOrder(); // 重新編號顯示順序
  ElMessage.info("已依觀看次數排序，按「更新」後儲存");
};

const updateAuthorInfo = async () => {
  if (!authorformData.value.songs.length) {
    return ElMessage.warning("此作者沒有歌曲，無法更新");
  }
  try {
    const res = await saveArtistInfoAndSongOrder();
    if (res.status === "success") {
      ElMessage.success("作者資訊更新成功！");
      authorDialogVisible.value = false;
      authorfetchData();
    } else {
      ElMessage.error(res.message || "更新失敗");
    }
  } catch (error) {
    console.error("更新作者資訊時發生錯誤:", error);
    ElMessage.error("更新時發生網路錯誤");
  }
};

// ========================================
// 歌曲操作（Dialog 內的歌曲表格）
// ========================================

const songTableRef = ref(null);
let songSortableInstance = null;

const songinitSortable = () => {
  const tbody = songTableRef.value.querySelector("tbody");
  songSortableInstance = createSortable(
    songSortableInstance,
    tbody,
    async ({ oldIndex, newIndex }) => {
      if (oldIndex === newIndex) return;
      ElMessage.info("拖曳結束，正在更新順序...");

      const [item] = authorformData.value.songs.splice(oldIndex, 1);
      authorformData.value.songs.splice(newIndex, 0, item);

      await updateSongOrder();
    },
  );
};

const updateSongOrder = async () => {
  const artistId = authorformData.value.artist_id;
  try {
    const res = await saveArtistInfoAndSongOrder();
    if (res.status === "success") {
      ElMessage.success("歌曲順序更新成功！");
    } else {
      ElMessage.error(res.message || "更新順序失敗");
      authorhandleEdit({ artist_id: artistId });
    }
  } catch (error) {
    console.error("更新歌曲順序時發生錯誤:", error);
    ElMessage.error("更新順序時發生網路錯誤");
    authorhandleEdit({ artist_id: artistId });
  }
};

const songhandleJumpEdit = (row) => {
  if (row.source_id) window.open(`/S/${row.source_id}`, "_blank");
};

const handleSongDelete = (row) => {
  ElMessageBox.confirm("確定刪除此影片嗎?", "提示", {
    confirmButtonText: "OK",
    cancelButtonText: "Cancel",
    type: "warning",
  })
    .then(async () => {
      const res = await MYAPI.del("/delete_song/" + row.source_id);
      if (res.status !== "success") {
        return ElMessage.error(res.message || "刪除失敗");
      }
      authorformData.value.songs = authorformData.value.songs.filter(
        (song) => song.song_id !== row.song_id,
      );
      authorfetchData();
      ElMessage({ type: "success", message: "刪除成功" });
    })
    .catch(() => {
      ElMessage({ type: "info", message: "已取消刪除" });
    });
};

// ========================================
// 資料檢視（各 view 分頁）
// ========================================

const viewTabs = [
  {
    name: "v_users",
    label: "使用者列表",
    columnWidths: { email: 220 },
  },
  { name: "v_songs", label: "歌曲統計" },
  { name: "v_song_logs", label: "歌曲瀏覽紀錄" },
  { name: "v_song_logs_usa", label: "歌曲瀏覽紀錄(美國)" },
  { name: "v_artist_logs", label: "歌手瀏覽紀錄" },
  { name: "v_playlist_songs", label: "播放清單" },
  { name: "v_rec_logs", label: "辨識紀錄" },
  { name: "v_writing_logs", label: "書寫紀錄" },
  { name: "v_ai_logs", label: "AI 紀錄" },
  {
    name: "v_feedbacks",
    label: "意見回饋",
    defaultColumnWidth: 100,
    columnWidths: { content: 600, feedback_email: 160 },
  },
  { name: "v_contact_logs", label: "聯絡紀錄" },
  { name: "v_special_activity_logs", label: "特殊活動紀錄" },
  { name: "v_play_kana_activity_logs", label: "假名遊戲紀錄" },
  { name: "v_play_word_activity_logs", label: "單字遊戲紀錄" },
  { name: "v_user_vocab_progress", label: "單字學習進度" },
];

const activeTab = ref("artists");
const viewStates = reactive(
  Object.fromEntries(
    viewTabs.map((view) => [
      view.name,
      {
        columns: [],
        rows: [],
        total: 0,
        page: 1,
        pageSize: 50,
        loading: false,
        loaded: false,
      },
    ]),
  ),
);

const fetchViewData = async (viewName) => {
  const state = viewStates[viewName];
  state.loading = true;
  try {
    const res = await MYAPI.get("/get_view_data/" + viewName, {
      page: state.page,
      page_size: state.pageSize,
    });
    if (res.status === "success") {
      state.columns = res.data.columns;
      state.rows = res.data.rows;
      state.total = res.data.total;
      state.loaded = true;
    } else {
      ElMessage.error(res.message || "無法取得資料");
    }
  } catch (error) {
    console.error("取得 view 資料時發生錯誤:", error);
    ElMessage.error("取得資料時發生網路錯誤");
  } finally {
    state.loading = false;
  }
};

// 第一次切換到該分頁時才載入資料
const handleTabChange = (name) => {
  if (viewStates[name] && !viewStates[name].loaded) fetchViewData(name);
};

const handleViewSizeChange = (viewName) => {
  viewStates[viewName].page = 1;
  fetchViewData(viewName);
};

// ========================================
// 用量趨勢（各使用者每日用量折線圖）
// ========================================

const usageTrendTabs = [
  { name: "trend_writing", view: "v_writing_logs", label: "手寫用量趨勢" },
  // 訪客：未登入的紀錄，以 IP 區分使用者
  {
    name: "trend_writing_guest",
    view: "v_writing_logs",
    label: "訪客手寫用量趨勢",
    guest: true,
    limit: 500,
  },
  { name: "trend_rec", view: "v_rec_logs", label: "辨識用量趨勢" },
  { name: "trend_song", view: "v_song_logs", label: "歌曲用量趨勢" },
];

// 時間欄位（例：2026-12-20 11:43:37）固定給足寬度，手機上表格橫向捲動時也不會被截斷
const TIME_COLUMN_RE = /(_time|_at|^last_login)$/;
const TIME_COLUMN_WIDTH = 190;

// 欄寬至少能容納標題文字，避免表頭換行導致表頭高度改變、捲軸錯位
const columnMinWidth = (view, col) => {
  const configured =
    view.columnWidths?.[col] ??
    (TIME_COLUMN_RE.test(col) ? TIME_COLUMN_WIDTH : null) ??
    view.defaultColumnWidth ??
    140;
  const labelWidth = col.length * 9 + 40;
  return Math.max(configured, labelWidth);
};

// 國家代碼（Cloudflare CF-IPCountry）加上中文名稱，例：TW 台灣
const regionNames = new Intl.DisplayNames(["zh-TW"], { type: "region" });
const formatCountry = (code) => {
  try {
    const name = regionNames.of(code);
    return name && name !== code ? `${code} ${name}` : code;
  } catch {
    return code; // XX（未知）、T1（Tor）等非標準代碼
  }
};

const formatCell = (value, col) => {
  if (value === null || value === undefined) return "";
  if (col === "country" && value) return formatCountry(value);
  if (typeof value === "boolean") return value ? "是" : "否";
  return value;
};

// ========================================
// 從網址匯入歌曲（抓取 marumaru 歌詞並發布）
// ========================================

// 抓取一首歌需要開啟瀏覽器並可能重試，給較長的逾時
const IMPORT_TIMEOUT = 3 * 60 * 1000;

const importStatusMap = {
  pending: { label: "等待中", type: "info" },
  running: { label: "處理中", type: "warning" },
  success: { label: "已發布", type: "success" },
  error: { label: "失敗", type: "danger" },
};

const importDialogVisible = ref(false);
const importRunning = ref(false);
const importForm = ref({ urls: "", artist: "", is_public: false });
const importResults = ref([]);

const publishedUrl = (sourceId) =>
  `${import.meta.env.VITE_SITE_BASE}/S/${sourceId}`;

const openImportDialog = () => {
  importResults.value = [];
  importDialogVisible.value = true;
};

const startImport = async () => {
  const urls = [
    ...new Set(
      importForm.value.urls
        .split("\n")
        .map((url) => url.trim())
        .filter(Boolean),
    ),
  ];
  const artist = (importForm.value.artist || "").trim();
  if (!urls.length) return ElMessage.warning("請填寫至少一個網址");
  if (!artist) return ElMessage.warning("請填寫歌手名稱");

  importRunning.value = true;
  importResults.value = urls.map((url) => ({ url, status: "pending" }));

  // 逐一處理，避免後端同時開啟多個瀏覽器
  for (const item of importResults.value) {
    item.status = "running";
    try {
      const res = await MYAPI.post(
        "/import_maru_song",
        { url: item.url, artist, is_public: importForm.value.is_public },
        {},
        IMPORT_TIMEOUT,
      );
      if (res.status === "success") {
        Object.assign(item, res.data, { status: "success" });
      } else {
        Object.assign(item, { status: "error", message: res.message });
      }
    } catch (error) {
      Object.assign(item, { status: "error", message: error.message });
    }
  }

  importRunning.value = false;
  const successCount = importResults.value.filter(
    (item) => item.status === "success",
  ).length;
  ElMessage({
    type: successCount === urls.length ? "success" : "warning",
    message: `發布完成：成功 ${successCount} / ${urls.length}`,
  });
  authorfetchData();
};

onMounted(() => {
  authorfetchData();
});
</script>

<style scoped>
/* el-tabs 高度固定為 h-full，而 .el-tabs__content 預設 overflow: hidden，內容超出會被裁切 */
.backend-tabs :deep(.el-tabs__content) {
  overflow-y: auto;
}

.table-container {
  width: 100%;
  overflow-x: auto;
}

.native-table {
  width: 100%;
  border-collapse: collapse;
  border: 1px solid #ddd;
  background-color: white;
}

.native-table th,
.native-table td {
  padding: 12px 8px;
  text-align: left;
  border-bottom: 1px solid #ddd;
}

.native-table th {
  background-color: #f5f7fa;
  font-weight: 600;
  color: #606266;
  border-bottom: 2px solid #ddd;
}

.native-table th.sortable {
  cursor: pointer;
  user-select: none;
  transition: background-color 0.3s;
}

.native-table th.sortable:hover {
  background-color: #ebeef5;
}

.native-table tbody tr {
  transition: background-color 0.3s;
}

.native-table tbody tr:hover {
  background-color: #f5f7fa;
}

.native-table tbody tr.table-row {
  cursor: default;
}

.native-table .operations {
  text-align: center;
  white-space: nowrap;
}

.native-table .operations .el-button {
  margin: 0 2px;
}

/* 拖動手柄樣式 */
.drag-handle-header {
  width: 30px;
  padding: 8px 4px !important;
}

.drag-handle {
  width: 30px;
  text-align: center;
  cursor: move;
  color: #909399;
  padding: 12px 4px !important;
}

.drag-handle:hover {
  color: #409eff;
}

.drag-handle svg {
  display: inline-block;
  vertical-align: middle;
}

.sortable-drag {
  opacity: 0.6;
}

.sortable-ghost {
  background-color: #409eff !important;
  color: white;
}
</style>
