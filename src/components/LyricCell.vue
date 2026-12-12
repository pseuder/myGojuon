<template>
  <!-- GIF 格 -->
  <div
    v-if="ly.gif"
    class="flex w-full flex-col items-center gap-1 sm:w-56"
    :id="`lyric-cvt-${line}-${pos}`"
  >
    <span class="cell-acts">
      <button
        class="text-green-600"
        title="換成另一張 GIF"
        @click="emitAction('gifReplace')"
      >
        換
      </button>
      <button class="text-red-500" @click="emitAction('delete')">刪</button>
      <button class="text-yellow-800" @click="emitAction('add')">加</button>
      <button
        class="text-green-600"
        title="插入 GIF"
        @click="emitAction('gifAfter')"
      >
        圖
      </button>
    </span>
    <img
      :src="gifUrl(ly.gif)"
      :alt="ly.gif"
      :style="{ height: `${gifSize(ly)}px` }"
    />
    <span class="text-xs text-gray-500">{{ ly.gif }}</span>
    <el-input-number
      size="small"
      :model-value="gifSize(ly)"
      :min="16"
      :max="200"
      :step="8"
      title="GIF 高度 (px)"
      @change="onGifSizeChange"
    />
  </div>

  <div
    v-else
    class="flex w-full flex-col sm:w-56"
    :id="`lyric-cvt-${line}-${pos}`"
  >
    <!-- 字元操作按鈕 -->
    <span class="cell-acts">
      <button
        class="text-purple-500"
        title="在前方插入括號組"
        @click="emitAction('bracketBefore')"
      >
        +
      </button>
      <button
        class="text-yellow-500"
        title="推薦假名"
        @click="emitAction('recommend', oriInput)"
      >
        推
      </button>
      <button
        class="text-green-600"
        title="插入 GIF"
        @click="emitAction('gifBefore')"
      >
        圖
      </button>
      <button class="text-blue-500" @click="emitAction('widen')">寬</button>
      <button class="text-red-500" @click="emitAction('delete')">刪</button>
      <button class="text-yellow-800" @click="emitAction('add')">加</button>
      <button
        class="text-pink-600"
        title="從這一格（含）起到列尾，接到上一列的末端"
        @click="emitAction('joinPrev')"
      >
        接
      </button>
      <button
        class="text-teal-600"
        title="與下一格合併成一格"
        @click="emitAction('merge')"
      >
        合
      </button>
      <button
        class="text-orange-600"
        title="從這一格（含）起斷到下一列"
        @click="emitAction('split')"
      >
        斷
      </button>
      <button
        class="text-purple-500"
        title="在後方插入括號組"
        @click="emitAction('bracketAfter')"
      >
        +
      </button>
    </span>

    <!-- 平假名 -->
    <input
      v-model="ly.cvt"
      class="lyric-cvt h-6 w-full rounded border border-gray-300 px-1"
    />

    <!-- 原始歌詞（推薦假名 popover 由父層共用一個，掛在這個輸入框上） -->
    <input
      ref="oriInput"
      v-model="ly.ori"
      class="lyric-ori h-6 w-full cursor-pointer rounded border border-gray-300 p-2"
    />

    <!-- 羅馬拼音：有填、有發布，練習頁才會顯示 -->
    <input
      v-model="ly.roma"
      class="lyric-roma h-6 w-full rounded border border-gray-300 px-1"
      title="羅馬拼音（留空 = 練習頁不顯示）"
    />

    <!-- 顏色 -->
    <input
      v-model="ly.color"
      class="lyric-cvt h-6 w-full rounded border border-gray-300 px-1"
    />

    <!-- 顏色控制 -->
    <div class="mt-1 flex items-center gap-3">
      <button
        class="color-btn h-6 w-8 text-xs"
        :class="ly.color ? '' : 'bg-gray-200'"
        :style="
          ly.color ? { backgroundColor: ly.color, borderColor: ly.color } : null
        "
        title="設定顏色"
        @click="emitAction('colorPicker')"
      >
        色
      </button>
      <button
        class="color-btn h-8 w-14 text-sm text-white"
        style="background-color: #9b59b6; border-color: #9b59b6"
        title="套用紫色"
        @click="ly.color = '#9B59B6'"
      >
        紫
      </button>
      <button
        class="color-btn h-6 w-8 text-xs text-white"
        style="background-color: #fa8072; border-color: #fa8072"
        title="套用鮭魚色"
        @click="ly.color = '#FA8072'"
      >
        鮭
      </button>
      <button
        v-if="ly.color"
        class="cell-clear text-xs text-gray-500"
        title="清除顏色"
        @click="ly.color = ''"
      >
        ✕
      </button>
    </div>
  </div>
</template>

<script setup>
// 歌曲編輯頁的一格歌詞。獨立成元件，打字時只會重繪這一格，不會整頁 500+ 格一起重算。
// 結構性操作（刪、加、接、合、斷…）一律用 action 事件交給父層處理；
// 父層傳入的 onAction 是固定的函式參考，props 不變時這格就不會被重繪。
import { ref } from "vue";
import { DEFAULT_GIF_SIZE, gifUrl, gifSize } from "@/utils/lyricGifs.js";

const props = defineProps({
  ly: { type: Object, required: true },
  line: { type: Number, required: true },
  pos: { type: Number, required: true },
});
const emit = defineEmits(["action"]);

const oriInput = ref(null);

const emitAction = (name, extra) =>
  emit("action", name, props.line, props.pos, extra);

const onGifSizeChange = (value) => {
  /* eslint-disable vue/no-mutating-props */
  if (!value || value === DEFAULT_GIF_SIZE) delete props.ly.gifSize;
  else props.ly.gifSize = value;
};
</script>

<style scoped>
.cell-acts {
  display: flex;
  justify-content: space-between;
  height: 32px;
  align-items: center;
  padding: 0 2px;
}
.cell-acts button,
.cell-clear {
  background: none;
  border: none;
  padding: 0 2px;
  font-size: 14px;
  line-height: 1;
  cursor: pointer;
}
.cell-acts button:hover,
.cell-clear:hover {
  opacity: 0.6;
}
.color-btn {
  display: inline-flex;
  align-items: center;
  justify-content: center;
  border: 1px solid #dcdfe6;
  border-radius: 4px;
  cursor: pointer;
}
.color-btn:hover {
  filter: brightness(1.08);
}

input {
  cursor: pointer;
  color: black;
}
.lyric-cvt {
  background-color: darkgray;
}
.lyric-ori {
  background-color: cadetblue;
}
.lyric-roma {
  background-color: #fde68a;
}
</style>
