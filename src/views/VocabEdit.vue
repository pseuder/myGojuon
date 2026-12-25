<template>
  <div v-loading="loadingSet" class="flex h-full flex-col gap-4 px-2 py-4 md:px-4">
    <div class="flex flex-wrap items-center justify-between gap-2">
      <h1 class="text-2xl font-bold text-indigo-700">
        {{ isEdit ? t("vocab.edit_set") : t("vocab.create_set") }}
      </h1>
      <el-button :icon="Back" @click="router.push(listPath)">
        {{ t("vocab.back_to_list") }}
      </el-button>
    </div>

    <div
      v-if="!authStore.isLoggedIn"
      class="py-20 text-center text-lg text-gray-400"
    >
      {{ t("vocab.login_required") }}
    </div>

    <div
      v-else-if="!authStore.isAdmin"
      class="py-20 text-center text-lg text-gray-400"
    >
      {{ t("vocab.admin_only") }}
    </div>

    <template v-else>
      <!-- 標題 / 說明 -->
      <div class="flex flex-col gap-2">
        <el-input
          v-model="title"
          :maxlength="100"
          show-word-limit
          size="large"
          :placeholder="t('vocab.title_placeholder')"
        />
        <el-input
          v-model="description"
          type="textarea"
          :autosize="{ minRows: 1, maxRows: 4 }"
          :maxlength="500"
          :placeholder="t('vocab.description_placeholder')"
        />
      </div>

      <!-- 匯入單字 -->
      <div
        v-if="showImport"
        class="flex flex-col gap-2 rounded-lg border border-indigo-100 bg-indigo-50/50 p-3"
      >
        <div class="flex items-center justify-between">
          <span class="font-bold text-indigo-700">
            {{ rows.length ? t("vocab.append_words") : t("vocab.import_words") }}
          </span>
          <el-button v-if="rows.length" text :icon="Close" @click="showImport = false" />
        </div>
        <p class="text-sm whitespace-pre-line text-gray-600">{{ t("vocab.import_hint") }}</p>
        <el-input
          v-model="importText"
          type="textarea"
          class="import-input"
          :autosize="{ minRows: 6, maxRows: 16 }"
          :placeholder="t('vocab.import_placeholder')"
        />
        <div class="flex flex-wrap items-center justify-between gap-2">
          <div class="flex flex-wrap items-center gap-4">
            <el-checkbox v-model="autoTranslate">{{ t("vocab.auto_translate") }}</el-checkbox>
            <span class="text-sm text-gray-500">
              {{ t("vocab.parsed_count", { n: parsedImport.length }) }}
            </span>
          </div>
          <el-button
            type="primary"
            :loading="converting"
            :disabled="!parsedImport.length"
            @click="handleImport"
          >
            {{ t("vocab.convert") }}
          </el-button>
        </div>
      </div>

      <!-- 轉換結果：編輯 & 確認 -->
      <div v-if="rows.length" class="flex flex-col gap-2">
        <div class="flex flex-wrap items-center justify-between gap-2">
          <span class="text-gray-600">
            {{ t("vocab.confirm_hint", { n: rows.length }) }}
          </span>
          <div class="flex gap-2">
            <el-button v-if="!showImport" :icon="Upload" @click="showImport = true">
              {{ t("vocab.append_words") }}
            </el-button>
            <el-button :icon="Plus" @click="addRow">{{ t("vocab.add_row") }}</el-button>
          </div>
        </div>

        <div class="flex flex-col gap-2">
          <div
            v-for="(row, idx) in rows"
            :key="row.key"
            class="word-row flex flex-col gap-2 rounded-lg border p-2 md:flex-row md:items-start"
            :class="rowError(row) ? 'border-red-300 bg-red-50/40' : 'border-gray-200'"
          >
            <!-- 編號 + 發音 + 預覽 -->
            <div class="flex min-w-0 items-center gap-2 md:w-56 md:shrink-0">
              <span class="w-7 shrink-0 text-right text-sm text-gray-400">{{ idx + 1 }}</span>
              <button
                type="button"
                class="shrink-0 rounded-full p-1 hover:bg-indigo-100"
                :title="t('tools.speak')"
                :disabled="!row.word"
                @click="speak(rowSpeech(row), row.key)"
              >
                <img
                  :src="speakingKey === row.key ? '/images/volume2.png' : '/images/volume.png'"
                  alt=""
                  class="h-5 w-5"
                />
              </button>
              <!-- 自訂發音：覺得音調怪時上傳正確的音檔取代自動發音 -->
              <el-dropdown
                trigger="click"
                :disabled="!rowSpeech(row).text"
                @command="(cmd) => handleAudioCommand(cmd, row)"
              >
                <button
                  type="button"
                  class="-ml-1 shrink-0 rounded-full p-1 text-xs hover:bg-indigo-100"
                  :class="rowOverride(row) ? 'text-amber-500' : 'text-gray-300'"
                  :title="rowOverride(row) ? t('vocab.custom_audio') : t('vocab.upload_audio')"
                >
                  <el-icon v-if="row.uploadingAudio" class="is-loading"><Loading /></el-icon>
                  <el-icon v-else><Microphone /></el-icon>
                </button>
                <template #dropdown>
                  <el-dropdown-menu>
                    <el-dropdown-item disabled class="!text-xs">
                      {{ t("vocab.audio_hint", { text: speechLabel(rowSpeech(row)) }) }}
                    </el-dropdown-item>
                    <el-dropdown-item command="google" :icon="Download">
                      {{ t("vocab.google_audio") }}
                    </el-dropdown-item>
                    <el-dropdown-item command="upload" :icon="Upload">
                      {{ rowOverride(row) ? t("vocab.replace_audio") : t("vocab.upload_audio") }}
                    </el-dropdown-item>
                    <el-dropdown-item
                      v-if="rowOverride(row)"
                      command="delete"
                      :icon="Delete"
                    >
                      {{ t("vocab.delete_audio") }}
                    </el-dropdown-item>
                  </el-dropdown-menu>
                </template>
              </el-dropdown>
              <div class="flex min-w-0 flex-col">
                <RubyWord :word="row.word" :tokens="row.tokens" class="truncate text-2xl" />
                <span class="truncate text-xs text-gray-500">
                  {{ row.kana }}<template v-if="row.romaji"> ・ {{ row.romaji }}</template>
                </span>
              </div>
              <el-icon v-if="row.converting" class="is-loading shrink-0 text-indigo-500">
                <Loading />
              </el-icon>
            </div>

            <!-- 單字 / 意思 / 讀音 -->
            <div class="flex min-w-0 flex-1 flex-col gap-1">
              <div class="flex flex-col gap-1 sm:flex-row">
                <el-input
                  v-model="row.word"
                  class="sm:w-48"
                  :maxlength="100"
                  :placeholder="t('vocab.word')"
                  @change="reconvertRow(row)"
                />
                <el-input
                  v-model="row.meaning"
                  class="flex-1"
                  :class="{ 'auto-meaning': row.auto_meaning }"
                  :maxlength="500"
                  :placeholder="t('vocab.meaning')"
                  @input="row.auto_meaning = false"
                />
              </div>
              <div class="flex flex-wrap items-center gap-2 text-xs">
                <el-tag v-if="row.auto_meaning" size="small" type="warning">
                  {{ t("vocab.auto_translated") }}
                </el-tag>
                <el-tag v-if="duplicateKeys.has(row.key)" size="small" type="info">
                  {{ t("vocab.duplicate") }}
                </el-tag>
                <span v-if="rowError(row)" class="text-red-500">{{ rowError(row) }}</span>
                <el-button
                  v-if="kanjiTokens(row).length"
                  link
                  size="small"
                  type="primary"
                  @click="row.editReading = !row.editReading"
                >
                  {{ t("vocab.edit_reading") }}
                </el-button>
              </div>

              <!-- 讀音編輯：每個漢字/片假名段一個輸入框，相鄰段可合併 -->
              <div
                v-if="row.editReading"
                class="flex flex-wrap items-start gap-1 rounded bg-gray-50 p-2"
              >
                <template v-for="(token, tIdx) in row.tokens" :key="tIdx">
                  <button
                    v-if="tIdx > 0 && canMerge(row, tIdx)"
                    type="button"
                    class="h-[22px] rounded px-1 text-xs text-indigo-400 hover:bg-indigo-100 hover:text-indigo-700"
                    :title="t('vocab.merge_tokens')"
                    @click="mergeTokens(row, tIdx)"
                  >
                    ⇔
                  </button>
                  <div class="flex flex-col items-center">
                    <input
                      v-if="token.cvt !== '' || !isKana(token.ori)"
                      v-model="token.cvt"
                      class="w-20 rounded border border-gray-300 px-1 text-center text-sm"
                      @change="onReadingChange(row)"
                    />
                    <span v-else class="h-[22px]"></span>
                    <span class="text-lg">{{ token.ori }}</span>
                  </div>
                </template>
                <el-button
                  class="ml-auto self-center"
                  link
                  size="small"
                  :title="t('vocab.resegment_hint')"
                  @click="resegmentRow(row)"
                >
                  {{ t("vocab.resegment") }}
                </el-button>
              </div>
            </div>

            <div class="flex shrink-0 items-center gap-2 self-end md:self-start">
              <el-dropdown trigger="click" @command="(offset) => insertRow(idx + offset)">
                <el-button circle plain type="primary" :icon="Plus" :title="t('vocab.insert_row')" />
                <template #dropdown>
                  <el-dropdown-menu>
                    <el-dropdown-item :command="0" :icon="Top">
                      {{ t("vocab.insert_above") }}
                    </el-dropdown-item>
                    <el-dropdown-item :command="1" :icon="Bottom">
                      {{ t("vocab.insert_below") }}
                    </el-dropdown-item>
                  </el-dropdown-menu>
                </template>
              </el-dropdown>
              <el-button
                circle
                plain
                type="danger"
                :icon="Delete"
                :title="t('vocab.delete')"
                @click="removeRow(idx)"
              />
            </div>
          </div>
        </div>

        <!-- 從 Google 翻譯取得發音：可改寫要念的文字（例如換成漢字讓音調正確），試聽滿意再套用 -->
        <el-dialog
          v-model="googleDialog.visible"
          :title="t('vocab.google_audio')"
          width="min(92vw, 420px)"
          @closed="resetGoogleDialog"
        >
          <div class="flex flex-col gap-3">
            <div class="text-sm text-gray-600">
              {{ t("vocab.google_audio_target", { text: speechLabel(googleDialog.target) }) }}
            </div>
            <div class="flex gap-2">
              <el-input
                v-model="googleDialog.source"
                :maxlength="200"
                :placeholder="t('vocab.google_audio_placeholder')"
                @input="googleDialog.blob = null"
                @keyup.enter="previewGoogleAudio"
              />
              <el-button
                :loading="googleDialog.loading"
                :disabled="!googleDialog.source.trim()"
                @click="previewGoogleAudio"
              >
                {{ t("vocab.google_audio_preview") }}
              </el-button>
            </div>
            <p class="text-xs text-gray-400">{{ t("vocab.google_audio_hint") }}</p>
          </div>
          <template #footer>
            <el-button @click="googleDialog.visible = false">{{ t("vocab.cancel") }}</el-button>
            <el-button
              type="primary"
              :disabled="!googleDialog.blob"
              :loading="googleDialog.saving"
              @click="applyGoogleAudio"
            >
              {{ t("vocab.google_audio_apply") }}
            </el-button>
          </template>
        </el-dialog>

        <input
          ref="audioInput"
          type="file"
          accept="audio/*"
          class="hidden"
          @change="onAudioFileChange"
        />

        <div class="sticky bottom-0 flex justify-end gap-2 bg-white/90 py-3">
          <el-button @click="router.push(listPath)">{{ t("vocab.cancel") }}</el-button>
          <el-button type="primary" size="large" :loading="saving" @click="handleSave">
            {{ isEdit ? t("vocab.save") : t("vocab.confirm_create") }}
          </el-button>
        </div>
      </div>
    </template>
  </div>
</template>

<script setup>
import { ref, reactive, computed, onMounted } from "vue";
import { useRoute, useRouter } from "vue-router";
import { useLocalePath } from "@/composables/useLocalePath.js";
import { useI18n } from "vue-i18n";
import { ElMessage } from "element-plus";
import {
  Back,
  Close,
  Plus,
  Upload,
  Delete,
  Loading,
  Top,
  Bottom,
  Microphone,
  Download,
} from "@element-plus/icons-vue";
import { useAuthStore, useVocabStore } from "@/stores/index.js";
import { useGoogleTTS, clearTTSCache } from "@/composables/useGoogleTTS.js";
import {
  findOverride,
  isSameOverride,
  kataToHira,
  overrideTarget,
  vocabSpeech,
} from "@/utils/vocabSpeech.js";
import RubyWord from "@/components/vocab/RubyWord.vue";

const MAX_WORDS = 500;

const { t, locale } = useI18n();
const route = useRoute();
const router = useRouter();
// 保留 /en 前綴
const listPath = useLocalePath()("/VocabSets");
const authStore = useAuthStore();
const vocabStore = useVocabStore();
const { speak, speakingKey } = useGoogleTTS("ja");

const setId = computed(() => (route.params.id ? Number(route.params.id) : null));
const isEdit = computed(() => !!setId.value);

const title = ref("");
const description = ref("");
const importText = ref("");
const autoTranslate = ref(true);
const showImport = ref(true);
const rows = ref([]);
const converting = ref(false);
const saving = ref(false);
const loadingSet = ref(false);

let rowSeq = 0;
const makeRow = (w = {}) => ({
  key: ++rowSeq,
  vocab_word_id: w.vocab_word_id ?? null,
  word: w.word ?? "",
  tokens: (w.tokens ?? []).map((tk) => ({ ori: tk.ori, cvt: tk.cvt ?? "" })),
  kana: w.kana ?? "",
  romaji: w.romaji ?? "",
  meaning: w.meaning ?? "",
  auto_meaning: !!w.auto_meaning,
  convertedWord: w.word ?? "", // 上次轉換時的原文，用來判斷是否需要重轉
  editReading: false,
  converting: false,
  uploadingAudio: false,
});

// 日文介面翻成日文沒有意義，非中文介面一律翻成英文
const translateTarget = () => (locale.value === "zh-TW" ? "zh-TW" : "en");

// --- 匯入解析 ---
// 每行一個單字；分隔依序判斷：Tab > 逗號（半形/全形）> 第一個空白（半形/全形）
const parseLine = (line) => {
  const text = line.trim();
  if (!text) return null;
  let m = text.match(/^([^\t]+)\t+(.*)$/);
  if (!m) m = text.match(/^([^,，]+)[,，](.*)$/);
  if (!m) m = text.match(/^(\S+)[\s　]+(.*)$/);
  const word = (m ? m[1] : text).trim();
  const meaning = (m ? m[2] : "").trim();
  return word ? { word, meaning } : null;
};

const parsedImport = computed(() =>
  importText.value.split(/\r?\n/).map(parseLine).filter(Boolean),
);

const handleImport = async () => {
  const items = parsedImport.value;
  if (rows.value.length + items.length > MAX_WORDS) {
    ElMessage.warning(t("vocab.too_many", { n: MAX_WORDS }));
    return;
  }
  converting.value = true;
  try {
    const converted = await vocabStore.convertWords(
      items,
      autoTranslate.value,
      translateTarget(),
    );
    rows.value.push(...converted.map(makeRow));
    importText.value = "";
    showImport.value = false;
  } catch (err) {
    ElMessage.error(err.message || t("vocab.convert_failed"));
  } finally {
    converting.value = false;
  }
};

// --- 單列編輯 ---
const isKana = (text) => /^[぀-ゟー\s]*$/.test(text);
const kanjiTokens = (row) => row.tokens.filter((tk) => tk.cvt || !isKana(tk.ori));

// 原文改過還沒重轉時，舊的假名不能用
const rowSpeech = (row) =>
  vocabSpeech(row.word, row.word.trim() === row.convertedWord ? row.kana : "");

// --- 自訂發音 ---
// 顯示用：風景（ふうけい）；讀音就是原文時不重複顯示
const speechLabel = ({ text, reading } = {}) =>
  reading && reading !== kataToHira(text) ? `${text}（${reading}）` : text;
const overrides = ref([]); // [{ text, reading }]
const rowOverride = (row) => findOverride(overrides.value, rowSpeech(row));
const audioInput = ref(null);
let audioTargetRow = null;

const loadOverrides = async () => {
  try {
    overrides.value = await vocabStore.listTtsOverrides("ja");
  } catch {
    // 拿不到清單只是不顯示標記，不影響編輯
  }
};

const handleAudioCommand = async (cmd, row) => {
  const speech = rowSpeech(row);
  if (!speech.text) return;
  if (cmd === "upload") {
    audioTargetRow = row;
    audioInput.value.value = "";
    audioInput.value.click();
    return;
  }
  if (cmd === "google") {
    Object.assign(googleDialog, {
      visible: true,
      row,
      target: overrideTarget(speech),
      source: speech.text,
      blob: null,
    });
    return;
  }
  const target = rowOverride(row);
  if (!target) return;
  row.uploadingAudio = true;
  try {
    await vocabStore.deleteTtsOverride(target, "ja");
    overrides.value = overrides.value.filter((o) => !isSameOverride(o, target));
    clearTTSCache();
    ElMessage.success(t("vocab.audio_deleted"));
  } catch (err) {
    ElMessage.error(err.message);
  } finally {
    row.uploadingAudio = false;
  }
};

const googleDialog = reactive({
  visible: false,
  row: null,
  target: { text: "", reading: "" }, // 覆寫哪個字的發音
  source: "", // 送去 Google 翻譯念的文字
  blob: null,
  loading: false,
  saving: false,
});
let previewAudio = null;

const stopPreview = () => {
  if (!previewAudio) return;
  previewAudio.pause();
  URL.revokeObjectURL(previewAudio.src);
  previewAudio = null;
};

const resetGoogleDialog = () => {
  stopPreview();
  Object.assign(googleDialog, { row: null, blob: null, loading: false, saving: false });
};

const previewGoogleAudio = async () => {
  const source = googleDialog.source.trim();
  if (!source || googleDialog.loading) return;
  stopPreview();
  googleDialog.loading = true;
  try {
    const blob = await vocabStore.fetchGoogleTranslateTts(source, "ja");
    if (!googleDialog.visible) return;
    googleDialog.blob = blob;
    previewAudio = new Audio(URL.createObjectURL(blob));
    previewAudio.play().catch(() => {});
  } catch (err) {
    ElMessage.error(err.message);
  } finally {
    googleDialog.loading = false;
  }
};

const applyGoogleAudio = async () => {
  const { row, target, blob } = googleDialog;
  if (!row || !blob) return;
  googleDialog.saving = true;
  const file = new File([blob], "google.mp3", { type: "audio/mpeg" });
  if (await saveOverride(row, target, file)) googleDialog.visible = false;
  googleDialog.saving = false;
};

const onAudioFileChange = async (e) => {
  const file = e.target.files?.[0];
  const row = audioTargetRow;
  audioTargetRow = null;
  if (!file || !row) return;
  saveOverride(row, overrideTarget(rowSpeech(row)), file);
};

// 存成自訂發音並播一次確認；回傳是否成功
const saveOverride = async (row, target, file) => {
  row.uploadingAudio = true;
  try {
    await vocabStore.uploadTtsOverride(target, file, "ja");
    overrides.value = [
      ...overrides.value.filter((o) => !isSameOverride(o, target)),
      target,
    ];
    clearTTSCache();
    ElMessage.success(t("vocab.audio_uploaded"));
    stopPreview();
    speak(target, row.key);
    return true;
  } catch (err) {
    ElMessage.error(err.message);
    return false;
  } finally {
    row.uploadingAudio = false;
  }
};

const convertRow = async (row, payload) => {
  row.converting = true;
  try {
    const [res] = await vocabStore.convertWords([payload], false, translateTarget());
    if (res) {
      row.tokens = res.tokens;
      row.kana = res.kana;
      row.romaji = res.romaji;
      row.convertedWord = res.word;
    }
  } catch (err) {
    ElMessage.error(err.message || t("vocab.convert_failed"));
  } finally {
    row.converting = false;
  }
};

// 改了單字原文：重新斷詞標註（意思保留）
const reconvertRow = (row) => {
  row.word = row.word.trim();
  if (!row.word || row.word === row.convertedWord) return;
  row.editReading = false;
  convertRow(row, { word: row.word });
};

// 手動改讀音：依 tokens 重算全假名與羅馬拼音
const onReadingChange = (row) => {
  row.tokens.forEach((tk) => (tk.cvt = tk.cvt.trim()));
  convertRow(row, { word: row.word, tokens: row.tokens });
};

// 段落沒有標讀音時，讀音就是它自己（片假名轉平假名）
const tokenReading = (tk) =>
  tk.cvt || kataToHira(tk.ori);

// 兩段都沒有讀音（純假名）就不必合併
const canMerge = (row, idx) => {
  const [a, b] = [row.tokens[idx - 1], row.tokens[idx]];
  return !!(a.cvt || b.cvt || !isKana(a.ori) || !isKana(b.ori));
};

// 把第 idx 段併入前一段；全假名不變，所以不用重新轉換
const mergeTokens = (row, idx) => {
  const [a, b] = [row.tokens[idx - 1], row.tokens[idx]];
  row.tokens.splice(idx - 1, 2, {
    ori: a.ori + b.ori,
    cvt: (a.cvt || b.cvt) ? tokenReading(a) + tokenReading(b) : "",
  });
};

// 捨棄手動修改，回到自動斷詞結果
const resegmentRow = (row) => convertRow(row, { word: row.word });

// 在指定位置插入一列空白列；不給位置就加在最後
const insertRow = (index = rows.value.length) => {
  if (rows.value.length >= MAX_WORDS) {
    ElMessage.warning(t("vocab.too_many", { n: MAX_WORDS }));
    return;
  }
  rows.value.splice(index, 0, makeRow());
};

const addRow = () => insertRow();

const removeRow = (idx) => rows.value.splice(idx, 1);

// --- 驗證 ---
const duplicateKeys = computed(() => {
  const seen = new Map();
  const dup = new Set();
  for (const row of rows.value) {
    const w = row.word.trim();
    if (!w) continue;
    if (seen.has(w)) {
      dup.add(row.key);
      dup.add(seen.get(w));
    } else seen.set(w, row.key);
  }
  return dup;
});

const showErrors = ref(false);
const rowError = (row) => {
  if (!showErrors.value) return "";
  if (!row.word.trim()) return t("vocab.word_required");
  if (!row.meaning.trim()) return t("vocab.meaning_required");
  return "";
};

const handleSave = async () => {
  showErrors.value = true;
  if (!title.value.trim()) {
    ElMessage.warning(t("vocab.title_required"));
    return;
  }
  // 完全空白的列直接略過
  const filled = rows.value.filter((r) => r.word.trim() || r.meaning.trim());
  if (!filled.length) {
    ElMessage.warning(t("vocab.words_required"));
    return;
  }
  if (filled.some((r) => rowError(r))) {
    ElMessage.warning(t("vocab.fix_errors"));
    return;
  }
  if (rows.value.some((r) => r.converting)) {
    ElMessage.warning(t("vocab.converting_wait"));
    return;
  }

  saving.value = true;
  try {
    await vocabStore.saveSet({
      vocab_set_id: setId.value,
      title: title.value.trim(),
      description: description.value.trim(),
      words: filled.map((r) => {
        // 原文改過但還沒轉換成功時，不送出舊的讀音
        const fresh = r.word.trim() === r.convertedWord;
        return {
          vocab_word_id: r.vocab_word_id,
          word: r.word.trim(),
          tokens: fresh ? r.tokens : [],
          kana: fresh ? r.kana : "",
          romaji: fresh ? r.romaji : "",
          meaning: r.meaning.trim(),
        };
      }),
    });
    ElMessage.success(isEdit.value ? t("vocab.saved") : t("vocab.created"));
    router.push(listPath);
  } catch (err) {
    ElMessage.error(err.message);
  } finally {
    saving.value = false;
  }
};

// --- 編輯模式：載入既有單字 ---
const loadSet = async () => {
  if (!isEdit.value || !authStore.isAdmin) return;
  loadingSet.value = true;
  try {
    const data = await vocabStore.getSet(setId.value);
    title.value = data.title;
    if (data.title) document.title = `${data.title} - ${t("site_title")}`;
    description.value = data.description;
    rows.value = data.words.map(makeRow);
    showImport.value = false;
  } catch (err) {
    ElMessage.error(err.message);
    router.replace(listPath);
  } finally {
    loadingSet.value = false;
  }
};

onMounted(() => {
  document.title = `${isEdit.value ? t("vocab.edit_set") : t("vocab.create_set")} - ${t("site_title")}`;
  loadSet();
  if (authStore.isAdmin) loadOverrides();
});
</script>

<style scoped>
.import-input :deep(textarea) {
  font-size: 1.05rem;
}
.auto-meaning :deep(.el-input__wrapper) {
  background-color: #fffbeb;
}
</style>
