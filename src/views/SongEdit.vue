<template>
  <div class="flex flex-col sm:h-[85vh] sm:overflow-hidden">
    <div class="flex h-full flex-col gap-2 px-4 py-4 sm:px-10">
      <!-- 工具列: 面板顯示方式 / 開關抽屜 -->
      <div class="flex shrink-0 items-center gap-3">
        <el-radio-group v-model="panelMode" size="small">
          <el-radio-button value="fixed">固定左側</el-radio-button>
          <el-radio-button value="drawer">抽屜</el-radio-button>
        </el-radio-group>
        <el-button
          v-if="panelMode === 'drawer'"
          type="primary"
          plain
          @click="drawerVisible = !drawerVisible"
        >
          <el-icon class="mr-1"><Operation /></el-icon>
          {{ drawerVisible ? "收起面板" : "影片 / 工具" }}
        </el-button>
        <el-button-group class="shrink-0">
          <el-button
            size="small"
            :disabled="!canUndo"
            title="復原 (Ctrl+Z)"
            @click="undo"
          >
            <el-icon class="mr-1"><RefreshLeft /></el-icon>復原
          </el-button>
          <el-button
            size="small"
            :disabled="!canRedo"
            title="重做 (Ctrl+Y / Ctrl+Shift+Z)"
            @click="redo"
          >
            <el-icon class="mr-1"><RefreshRight /></el-icon>重做
          </el-button>
        </el-button-group>
        <span class="truncate text-gray-600">{{ videoTitle }}</span>
      </div>

      <div
        class="flex min-h-0 flex-1 flex-col gap-2 sm:flex-row"
        :class="{ 'select-none': isDragging }"
        ref="containerRef"
      >
        <!-- 左側面板（固定模式）；抽屜模式時內容會被 Teleport 到抽屜裡 -->
        <div
          v-show="panelMode === 'fixed'"
          class="flex shrink-0 flex-col sm:overflow-y-auto"
          :style="{ width: isMobile ? '100%' : `${leftPanelWidth}%` }"
        >
          <Teleport :to="drawerPanelHost" :disabled="!teleportToDrawer">
            <div class="flex flex-col gap-2">
              <!-- 影片來源 -->
              <div class="flex items-center gap-2">
                <el-radio-group
                  v-model="sourceType"
                  size="small"
                  @change="handleSourceTypeChange"
                >
                  <el-radio-button value="">YouTube</el-radio-button>
                  <el-radio-button value="custom">自訂影片</el-radio-button>
                </el-radio-group>
                <span
                  v-if="sourceType === 'custom'"
                  class="truncate text-xs text-gray-500"
                  :title="videoId"
                  >ID：{{ videoId || "發布後自動產生" }}</span
                >
              </div>

              <!-- 影片資訊區 -->
              <div class="flex">
                <el-input
                  v-if="sourceType === 'custom'"
                  v-model="videoUrl"
                  class="w-full"
                  placeholder="輸入影片網址（例如 https://mygojuon.com/videos/xxx.mp4）"
                  @keyup.enter="handleReloadYT"
                />
                <el-input
                  v-else
                  v-model="videoId"
                  class="w-full"
                  placeholder="輸入YT ID"
                />
                <el-button type="primary" plain @click="handleReloadYT"
                  >載入</el-button
                >
                <el-button
                  v-if="sourceType !== 'custom'"
                  type="primary"
                  @click="openSearchDialog"
                  >搜尋</el-button
                >
                <el-button
                  class="grow"
                  type="success"
                  @click="handlePublishSong"
                  >發布</el-button
                >
                <el-button type="info" @click="handleGoToPractice"
                  >GO</el-button
                >
              </div>
              <div v-if="sourceType === 'custom'" class="flex gap-2">
                <el-input
                  v-model="thumbnailUrl"
                  class="w-full"
                  placeholder="縮圖網址（選填，列表與分享預覽用）"
                />
              </div>
              <div class="flex gap-2">
                <el-input
                  v-model="videoTitle"
                  class="w-full"
                  placeholder="輸入歌名"
                />
              </div>
              <div class="flex gap-2">
                <el-select
                  v-model="videoChannel"
                  filterable
                  allow-create
                  default-first-option
                  clearable
                  placeholder="選擇既有歌手或輸入新名稱"
                  class="w-full"
                  :loading="artistsLoading"
                >
                  <el-option
                    v-for="artist in artistList"
                    :key="artist.artist_id"
                    :label="artist.name"
                    :value="artist.name"
                  />
                </el-select>
              </div>
              <div class="flex gap-2">
                <el-input
                  v-model="tag"
                  class="w-full"
                  placeholder="輸入標籤(用,分隔)"
                />
              </div>
              <div class="flex gap-2">
                <el-input
                  v-model="formData.remark"
                  class="w-full"
                  placeholder="輸入備註"
                />
              </div>

              <!-- 歌詞操作區 -->
              <div class="flex gap-2">
                <el-button
                  type="info"
                  plain
                  @click="handleClearLyrics"
                  class="flex-1"
                  >清空</el-button
                >
                <el-button
                  class="flex-1"
                  type="primary"
                  plain
                  @click="handleLyricsDialogOpen"
                  >貼上歌詞</el-button
                >
                <el-button
                  class="flex-1"
                  type="primary"
                  plain
                  @click="convertedLyricsDialogVisible = true"
                  >貼上轉換歌詞</el-button
                >
              </div>
              <div class="flex gap-2">
                <el-button
                  class="flex-1"
                  type="warning"
                  plain
                  @click="handleClearTime"
                  >清空時間部分</el-button
                >
                <el-button
                  class="flex-1"
                  type="warning"
                  plain
                  @click="handleCopy"
                  >複製歌詞</el-button
                >
                <el-button
                  class="flex-1"
                  type="warning"
                  plain
                  @click="handleCopyHiragana"
                  >複製轉換歌詞</el-button
                >
              </div>
              <div class="flex gap-2">
                <el-button
                  class="flex-1"
                  type="success"
                  plain
                  @click="handleRefineLyrics"
                  >AI 校正轉換歌詞</el-button
                >
                <el-button
                  class="flex-1"
                  type="success"
                  plain
                  title="為還沒填羅馬拼音的格子自動產生（不會覆蓋已填寫的格子；想重新產生就先清空該格）"
                  @click="handleFillRomaji"
                  >補上羅馬拼音</el-button
                >
              </div>

              <!-- 時間控制區 -->
              <div class="flex gap-2">
                <el-input
                  v-model="timeDiff"
                  class="w-full"
                  placeholder="輸入時間差"
                ></el-input>
                <el-button
                  type="primary"
                  plain
                  @click="handleBulkTimeDiff('minus')"
                  >減時</el-button
                >
                <el-button type="info" plain @click="handleBulkTimeDiff('add')"
                  >加時</el-button
                >
              </div>

              <!-- GIF 統一大小 -->
              <div class="flex items-center gap-2">
                <span class="shrink-0 text-sm text-gray-600">GIF 高度</span>
                <el-input-number
                  v-model="bulkGifSize"
                  :min="16"
                  :max="200"
                  :step="8"
                  class="flex-1"
                />
                <el-button type="success" plain @click="handleBulkGifSize"
                  >套用全部 GIF</el-button
                >
              </div>

              <!-- 播放控制區 -->
              <div class="flex w-full items-center gap-2">
                <el-checkbox v-model="autoScroll">scrolling</el-checkbox>
                <el-input-number
                  v-model="playbackRate"
                  :precision="1"
                  :step="0.1"
                  :max="2"
                  :min="0.3"
                  @change="changePlaybackRate(playbackRate)"
                />
                <el-checkbox v-model="formData.is_public">publish</el-checkbox>
              </div>

              <!-- 影片播放器 -->
              <div class="flex h-[10%] flex-col gap-2">
                <div
                  id="player-container"
                  ref="playerContainerRef"
                  class="h-fit"
                >
                  <div
                    :key="playerKey"
                    id="player"
                    ref="playerRef"
                    style="max-height: 430px; aspect-ratio: 4/3"
                  ></div>
                </div>
                <div class="w-full">
                  <el-space wrap>
                    <el-tag type="info">a - 往前3秒</el-tag>
                    <el-tag type="info">s - 暫停/開始</el-tag>
                    <el-tag type="info">d - 往後3秒</el-tag>
                    <el-tag type="info">enter - 紀錄時間</el-tag>
                    <el-tag type="info">f - 清除上一格時間</el-tag>
                    <el-tag type="info">ctrl+z - 復原</el-tag>
                    <el-tag type="info">ctrl+y - 重做</el-tag>
                  </el-space>
                </div>
              </div>
            </div>
          </Teleport>
        </div>

        <!-- 可拖動的分隔線（固定模式） -->
        <div
          v-if="panelMode === 'fixed' && !isMobile"
          class="resizer"
          :class="{ 'resizer-dragging': isDragging }"
          @mousedown="handleMouseDown"
        ></div>

        <!-- 歌詞列表 -->
        <el-scrollbar
          class="lyrics-container min-h-0 min-w-0 flex-1 overflow-x-auto"
          v-loading="lyricsLoading"
        >
          <!-- 輸入框失焦時先把打字內容記成一步，避免跟下一個操作併在一起 -->
          <div @focusout="commitHistory">
            <div
              v-for="(line, index) in allLyrics"
              :key="index"
              :id="`lyric-${index}`"
              :class="{ 'bg-yellow-100': currentLyricIndex === index }"
              class="flex flex-col items-stretch gap-2 py-4 sm:flex-row sm:items-center sm:gap-4"
              style="border-block-width: 6px; border-block-color: #e5e7eb"
            >
              <!-- 行控制區（手機：橫排在歌詞上方；電腦：直排在左側） -->
              <div
                class="flex shrink-0 flex-row flex-wrap items-center justify-center gap-x-2 sm:flex-col sm:gap-x-0"
              >
                <div class="flex">
                  <el-button link plain @click="startVideoOn(line.timestamp)">
                    <el-icon :size="25"><Switch /></el-icon>
                  </el-button>
                  <el-button link plain @click="handleCopyLine(line)">
                    <el-icon :size="25"><CopyDocument /></el-icon>
                  </el-button>
                  <el-button link plain @click="handleDelete(index)">
                    <el-icon :size="25" color="red"><Delete /></el-icon>
                  </el-button>
                  <el-button
                    link
                    class="text-sm text-blue-500"
                    @click="handleAddNewLyricLine(index)"
                  >
                    <el-icon :size="25" color="blue"><Plus /></el-icon>
                  </el-button>
                  <el-button
                    link
                    class="text-sm text-blue-500"
                    @click="handleDuplicateLyricLine(index)"
                  >
                    <el-icon :size="25" color="blue"><CopyDocument /></el-icon>
                  </el-button>
                </div>

                <input
                  v-model="line.timestamp"
                  class="h-6 w-28 cursor-auto rounded border border-gray-300 px-1"
                  placeholder="輸入時間"
                />

                <div class="flex">
                  <el-button link @click="handleDecreaseTime(index, 5)"
                    >-5</el-button
                  >
                  <el-button link @click="handleDecreaseTime(index, 10)"
                    >-10</el-button
                  >
                  <el-button link @click="handleIncreaseTime(index, 5)"
                    >+5</el-button
                  >
                  <el-button link @click="handleIncreaseTime(index, 10)"
                    >+10</el-button
                  >
                </div>

                <!-- 整列上色 -->
                <div class="mt-1 flex items-center gap-1">
                  <el-button
                    size="small"
                    class="h-8 w-14 p-0 text-white"
                    style="background-color: #9b59b6; border-color: #9b59b6"
                    title="整列套用紫色"
                    @click="handleColorLine(index, '#9B59B6')"
                  >
                    <span class="text-sm">整列紫</span>
                  </el-button>
                  <el-button
                    size="small"
                    class="h-8 w-14 p-0 text-white"
                    style="background-color: #fa8072; border-color: #fa8072"
                    title="整列套用鮭魚色"
                    @click="handleColorLine(index, '#FA8072')"
                  >
                    <span class="text-sm">整列鮭</span>
                  </el-button>
                  <!-- 插入 JSON 歌詞（往前 / 往後） -->
                  <div class="flex flex-col">
                    <el-button
                      link
                      class="!h-4 !p-0"
                      style="margin-left: 0"
                      title="在此行之前插入 JSON 歌詞"
                      @click="openInsertJsonDialog(index, 'before')"
                    >
                      <el-icon :size="16" color="#409eff"><ArrowUp /></el-icon>
                    </el-button>
                    <el-button
                      link
                      class="!h-4 !p-0"
                      style="margin-left: 0"
                      title="在此行之後插入 JSON 歌詞"
                      @click="openInsertJsonDialog(index, 'after')"
                    >
                      <el-icon :size="16" color="#409eff"
                        ><ArrowDown
                      /></el-icon>
                    </el-button>
                  </div>
                </div>
              </div>

              <!-- 歌詞字元區（手機：兩欄 grid；電腦：固定寬度換行） -->
              <div
                class="grid w-full grid-cols-2 gap-2 sm:flex sm:flex-wrap sm:items-center"
              >
                <template v-for="(ly, lyIndex) in line.lyrics" :key="lyIndex">
                  <!-- GIF 格 -->
                  <div
                    v-if="ly.gif"
                    class="flex w-full flex-col items-center gap-1 sm:w-56"
                    :id="`lyric-cvt-${index}-${lyIndex}`"
                  >
                    <span class="flex">
                      <el-button
                        class="text-sm text-green-600"
                        @click="openGifPicker(index, lyIndex, 'replace')"
                        type="text"
                        title="換成另一張 GIF"
                        >換</el-button
                      >
                      <el-button
                        class="text-sm text-red-500"
                        @click="handleDeleteLyric(index, lyIndex)"
                        type="text"
                        >刪</el-button
                      >
                      <el-button
                        class="text-sm text-yellow-800"
                        @click="handleAddLyric(index, lyIndex)"
                        type="text"
                        >加</el-button
                      >
                      <el-button
                        class="text-sm text-green-600"
                        @click="openGifPicker(index, lyIndex, 'after')"
                        type="text"
                        title="插入 GIF"
                        >圖</el-button
                      >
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
                      @change="(val) => handleGifSizeChange(ly, val)"
                    />
                  </div>

                  <div
                    v-else
                    class="flex w-full flex-col sm:w-56"
                    :id="`lyric-cvt-${index}-${lyIndex}`"
                  >
                    <!-- 字元操作按鈕 -->
                    <span class="lyric-btn-row flex">
                      <el-button
                        class="text-sm text-purple-500"
                        @click="handleAddBracketBefore(index, lyIndex)"
                        type="text"
                        title="在前方插入括號組"
                        >+</el-button
                      >

                      <el-button
                        class="text-sm text-yellow-500"
                        @click="handleDoubleClick(index, lyIndex, ly.ori)"
                        type="text"
                        >推</el-button
                      >
                      <el-button
                        class="text-sm text-blue-500"
                        @click="handleWidthenLyric(index, lyIndex)"
                        type="text"
                      >
                        寬
                      </el-button>
                      <el-button
                        class="text-sm text-red-500"
                        @click="handleDeleteLyric(index, lyIndex)"
                        type="text"
                      >
                        刪
                      </el-button>
                      <el-button
                        class="text-sm text-yellow-800"
                        @click="handleAddLyric(index, lyIndex)"
                        type="text"
                      >
                        加
                      </el-button>
                      <el-button
                        class="text-sm text-green-600"
                        @click="openGifPicker(index, lyIndex, 'before')"
                        type="text"
                        title="插入 GIF"
                        >圖</el-button
                      >
                      <el-button
                        class="text-sm text-teal-600"
                        @click="handleMergeLyric(index, lyIndex)"
                        type="text"
                        title="與下一格合併成一格"
                        >合</el-button
                      >
                      <el-button
                        class="text-sm text-orange-600"
                        @click="handleSplitLine(index, lyIndex)"
                        type="text"
                        title="從這一格（含）起斷到下一列"
                        >斷</el-button
                      >
                      <el-button
                        class="text-sm text-purple-500"
                        @click="handleAddBracketAfter(index, lyIndex)"
                        type="text"
                        title="在後方插入括號組"
                        >+</el-button
                      >
                    </span>

                    <!-- 平假名 -->
                    <input
                      v-model="ly.cvt"
                      class="lyric-cvt h-6 w-full rounded border border-gray-300 px-1"
                      placeholder=""
                    />

                    <!-- 原始歌詞 -->
                    <el-popover
                      placement="bottom"
                      title="推薦假名"
                      :width="200"
                      trigger="manual"
                      :trigger-keys="[]"
                      :visible="isPopoverVisible(index, lyIndex)"
                      @update:visible="(val) => !val && closePopover()"
                    >
                      <template #reference>
                        <input
                          v-model="ly.ori"
                          class="lyric-ori h-6 w-full cursor-pointer rounded border border-gray-300 p-2"
                          placeholder=""
                        />
                      </template>
                      <div v-loading="recommendLoading" class="flex flex-col">
                        <template
                          v-for="(hiragana, hIndex) in recommendHiraganas"
                          :key="hIndex"
                        >
                          <div
                            @click="
                              ly.cvt = hiragana;
                              closePopover();
                            "
                            class="w-full cursor-pointer p-1 text-center text-blue-400 hover:text-blue-600"
                          >
                            {{ hiragana }}
                          </div>
                        </template>
                      </div>
                    </el-popover>

                    <!-- 羅馬拼音：有填、有發布，練習頁才會顯示 -->
                    <input
                      v-model="ly.roma"
                      class="lyric-roma h-6 w-full rounded border border-gray-300 px-1"
                      placeholder=""
                      title="羅馬拼音（留空 = 練習頁不顯示）"
                    />

                    <!-- 顏色 -->
                    <input
                      v-model="ly.color"
                      class="lyric-cvt h-6 w-full rounded border border-gray-300 px-1"
                      placeholder=""
                    />

                    <!-- 意思 -->
                    <!-- <input
                    v-model="ly.meaning"
                    class="lyric-meaning h-6 w-full rounded border border-gray-300 px-1"
                    placeholder=""
                  /> -->

                    <!-- 顏色控制 -->
                    <div class="mt-1 flex items-center gap-1">
                      <el-button
                        size="small"
                        @click="openColorPicker(index, lyIndex)"
                        :style="
                          ly.color
                            ? {
                                backgroundColor: ly.color,
                                borderColor: ly.color,
                              }
                            : {}
                        "
                        class="h-6 w-8 p-0"
                        :class="ly.color ? '' : 'bg-gray-200'"
                        title="設定顏色"
                      >
                        <span class="text-xs">色</span>
                      </el-button>
                      <el-button
                        size="small"
                        class="h-8 w-14 p-0 text-white"
                        style="background-color: #9b59b6; border-color: #9b59b6"
                        title="套用紫色"
                        @click="ly.color = '#9B59B6'"
                      >
                        <span class="text-sm">紫</span>
                      </el-button>
                      <el-button
                        size="small"
                        class="h-6 w-8 p-0 text-white"
                        style="background-color: #fa8072; border-color: #fa8072"
                        title="套用鮭魚色"
                        @click="ly.color = '#FA8072'"
                      >
                        <span class="text-xs">鮭</span>
                      </el-button>
                      <el-button
                        v-if="ly.color"
                        link
                        size="small"
                        class="text-xs text-gray-500"
                        @click="ly.color = ''"
                      >
                      </el-button>
                    </div>
                  </div>
                </template>
              </div>
            </div>
          </div>
        </el-scrollbar>
      </div>

      <!-- 左側面板（抽屜模式） -->
      <el-drawer
        v-model="drawerVisible"
        direction="ltr"
        :size="isMobile ? '90%' : '33%'"
        :modal="false"
        modal-penetrable
        :lock-scroll="false"
        resizable
        title="影片 / 工具"
      >
        <div ref="drawerPanelHost"></div>
      </el-drawer>
    </div>

    <!-- Dialog: 貼上原始歌詞 -->
    <el-dialog title="貼上原始歌詞" v-model="lyricsDialogVisible" width="80%">
      <div v-loading="lyricsLoading">
        <el-input v-model="originalLyrics" type="textarea" rows="10" />
        <div class="mt-4 flex justify-end gap-4">
          <el-button @click="handleLyricsDialogClose">取消</el-button>
          <el-button type="primary" @click="handleLyricsDialogSubmit"
            >貼上</el-button
          >
        </div>
      </div>
    </el-dialog>

    <!-- Dialog: 貼上轉換歌詞 -->
    <el-dialog
      title="貼上轉換歌詞"
      v-model="convertedLyricsDialogVisible"
      width="80%"
    >
      <div>
        <el-input v-model="convertedLyrics" type="textarea" rows="10" />
        <div class="mt-4 flex justify-end gap-4">
          <el-button type="primary" @click="convertedLyricsDialogSubmit"
            >貼上</el-button
          >
        </div>
      </div>
    </el-dialog>

    <!-- Dialog: 插入 JSON 歌詞 -->
    <el-dialog
      :title="`插入 JSON 歌詞（第 ${insertJsonTarget.index + 1} 行${insertJsonTarget.position === 'before' ? '之前' : '之後'}）`"
      v-model="insertJsonDialogVisible"
      width="80%"
    >
      <div>
        <el-input
          v-model="insertJsonText"
          type="textarea"
          rows="10"
          placeholder='貼上「複製轉換歌詞」產生的 JSON，例如：[{"timestamp": "[00:10.00]", "lyrics": [{"cvt": "ねえ", "ori": "ねえ"}]}]'
        />
        <div class="mt-4 flex justify-end gap-4">
          <el-button @click="insertJsonDialogVisible = false">取消</el-button>
          <el-button type="primary" @click="handleInsertJsonSubmit"
            >插入</el-button
          >
        </div>
      </div>
    </el-dialog>

    <!-- Dialog: 選擇 GIF -->
    <el-dialog
      :title="gifPickerTarget.mode === 'replace' ? '更換 GIF' : '插入 GIF'"
      v-model="gifPickerVisible"
      width="min(560px, 94vw)"
    >
      <div class="flex flex-col gap-4">
        <div
          v-if="gifPickerTarget.mode !== 'replace'"
          class="flex flex-wrap items-center gap-3"
        >
          <el-radio-group v-model="gifPickerTarget.mode">
            <el-radio-button value="before">插入在此格之前</el-radio-button>
            <el-radio-button value="after">插入在此格之後</el-radio-button>
          </el-radio-group>
          <span class="flex items-center gap-1">
            數量
            <el-input-number
              v-model="gifInsertCount"
              :min="1"
              :max="20"
              :step="1"
              step-strictly
              class="!w-28"
            />
          </span>
        </div>
        <div
          v-if="LYRIC_GIFS.length"
          class="grid max-h-[60vh] grid-cols-3 gap-2 overflow-y-auto sm:grid-cols-4"
        >
          <button
            v-for="name in LYRIC_GIFS"
            :key="name"
            type="button"
            class="flex cursor-pointer flex-col items-center gap-1 rounded border border-gray-200 p-2 hover:border-green-500 hover:bg-green-50"
            @click="handlePickGif(name)"
          >
            <img :src="gifUrl(name)" :alt="name" class="h-16" loading="lazy" />
            <span class="text-xs break-all text-gray-600">{{ name }}</span>
          </button>
        </div>
        <div v-else class="text-gray-500">public/gifs 內沒有 GIF 檔</div>
      </div>
    </el-dialog>

    <!-- Dialog: YouTube 搜尋 -->
    <el-dialog
      title="搜尋 YouTube 影片"
      v-model="searchDialogVisible"
      width="90%"
      top="5vh"
    >
      <div class="h-[75vh]">
        <div class="mb-4 flex h-[7%] gap-2">
          <el-input v-model="searchQuery" placeholder="輸入搜尋關鍵字" />
          <el-button type="primary" @click="searchYouTube">搜尋</el-button>
          <el-button
            v-if="nextPageToken"
            type="warning"
            @click="loadMoreResults"
            >載入更多</el-button
          >
        </div>
        <div class="h-[90%] overflow-y-auto">
          <el-list v-if="searchResults.length > 0">
            <template v-for="item in searchResults" :key="item.id.videoId">
              <el-list-item>
                <div class="flex items-center gap-4">
                  <el-image
                    :src="item.snippet.thumbnails.high.url"
                    :alt="item.snippet.title"
                    style="width: 40%; height: auto; object-fit: cover"
                    class="shrink-0"
                  />
                  <div class="flex flex-col gap-2" style="width: 60%">
                    <p class="font-medium">{{ item.snippet.title }}</p>
                    <p class="text-gray-500">{{ item.snippet.channelTitle }}</p>
                    <el-button
                      class="w-full"
                      type="success"
                      size="small"
                      @click="selectVideo(item)"
                      >選擇</el-button
                    >
                  </div>
                </div>
              </el-list-item>
              <el-divider />
            </template>
          </el-list>
          <div v-else-if="loading">載入中...</div>
          <div v-else>找不到相關影片</div>
        </div>
      </div>
    </el-dialog>

    <!-- Dialog: 顏色選擇 -->
    <el-dialog title="選擇顏色" v-model="colorPickerVisible" width="300px">
      <div class="flex flex-col gap-4">
        <div class="flex items-center justify-center">
          <input
            type="color"
            v-model="selectedColor"
            class="h-32 w-32 cursor-pointer rounded border border-gray-300"
          />
        </div>
        <div class="text-center text-gray-600">
          當前顏色: {{ selectedColor || "未設定" }}
        </div>
        <div class="flex justify-end gap-2">
          <el-button @click="colorPickerVisible = false">取消</el-button>
          <el-button type="primary" @click="applyColor">確定</el-button>
        </div>
      </div>
    </el-dialog>
  </div>
</template>

<script setup>
import { ref, computed, onMounted, onUnmounted, nextTick, watch } from "vue";
import {
  Delete,
  Switch,
  Plus,
  CopyDocument,
  ArrowUp,
  ArrowDown,
  Operation,
  RefreshLeft,
  RefreshRight,
} from "@element-plus/icons-vue";
import { ElMessage, ElMessageBox } from "element-plus";
import axios from "axios";
import { useApi } from "@/composables/useApi.js";
import {
  LYRIC_GIFS,
  DEFAULT_GIF_SIZE,
  gifUrl,
  gifSize,
} from "@/utils/lyricGifs.js";
import {
  createHtml5Player,
  isCustomSourceId,
  PLAYER_STATE,
} from "@/utils/videoSource.js";
const MYAPI = useApi();

import { useRoute } from "vue-router";
const route = useRoute();

const isDirty = ref(false);

// ============================================================
// 影片資訊
// ============================================================
const videoId = ref("");
// "" = YouTube（videoId 即 YT ID）；"custom" = 自訂影片（videoUrl 為影片網址，videoId 由後端產生）
const sourceType = ref("");
const videoUrl = ref("");
const thumbnailUrl = ref("");
const isCustomSource = computed(() => sourceType.value === "custom");
const videoTitle = ref("");
const videoChannel = ref("");
const tag = ref("");

const formData = ref({
  id: "",
  source_id: "",
  name: "",
  artist: "",
  tags: "",
  is_public: true,
  original: "",
  converted: "",
  remark: "",
});

// ============================================================
// 歌手名單（提供下拉選擇，仍可手動輸入新名稱）
// ============================================================
const artistList = ref([]);
const artistsLoading = ref(false);

const fetchArtistList = async () => {
  artistsLoading.value = true;
  try {
    const res = await MYAPI.get("/get_artists_list");
    if (res.status === "success") {
      artistList.value = res.data || [];
    } else {
      ElMessage.error(res.message || "無法取得歌手名單");
    }
  } catch {
    ElMessage.error("取得歌手名單時發生錯誤");
  } finally {
    artistsLoading.value = false;
  }
};

// ============================================================
// YouTube Player
// ============================================================
const playerRef = ref(null);
const playerContainerRef = ref(null);
let player = null;
const isPlaying = ref(false);
const playbackRate = ref(1);
const autoScroll = ref(false);
const apiKey = ref("");

const loadYouTubeAPI = () => {
  return new Promise((resolve) => {
    if (window.YT?.Player) {
      resolve();
    } else if (window.YT?.ready) {
      // index.html 已非同步載入 API，YT 物件先出現但 Player 尚未就緒
      window.YT.ready(resolve);
    } else {
      const tag = document.createElement("script");
      tag.src = "https://www.youtube.com/iframe_api";
      const firstScriptTag = document.getElementsByTagName("script")[0];
      firstScriptTag.parentNode.insertBefore(tag, firstScriptTag);
      window.onYouTubeIframeAPIReady = resolve;
    }
  });
};

// 面板在「固定 / 抽屜」之間搬移時，iframe 被移動會重新載入、原本的 player 會失效，
// 所以每次搬移都銷毀並重建 player，並還原影片、進度與播放狀態
const playerKey = ref(0);
let playerGen = 0;

const snapshotPlayer = () => {
  if (!player?.getCurrentTime) return null;
  // 播放器種類跟目前來源不同（剛切換 YouTube / 自訂）就不還原
  if (!!player.isHtml5 !== isCustomSource.value) return null;
  return {
    videoId: player.isHtml5
      ? videoUrl.value
      : player.getVideoData?.()?.video_id || videoId.value,
    time: player.getCurrentTime(),
    playing: isPlaying.value,
  };
};

const destroyPlayer = () => {
  try {
    player?.destroy?.();
  } catch {
    /* ignore */
  }
  player = null;
  window.player = null;
  isPlaying.value = false;
};

// 必須在 DOM 搬移「之前」同步呼叫 destroy（由 flush: "pre" 的 watch 觸發）
const rebuildPlayer = async () => {
  const gen = ++playerGen;
  const snap = snapshotPlayer();
  destroyPlayer();
  playerKey.value++; // 換一個全新的 #player div 給新 player
  await nextTick();
  if (gen !== playerGen) return;
  await initializePlayer(snap, gen);
};

const onPlayerStateChange = (event) => {
  isPlaying.value = event.data === PLAYER_STATE.PLAYING;
  if (event.data === PLAYER_STATE.ENDED) {
    event.target.seekTo(0);
    event.target.playVideo();
  }
};

const initializeHtml5Player = (snap) => {
  player = createHtml5Player(playerRef.value, {
    src: videoUrl.value,
    events: {
      onReady: (event) => {
        event.target.setPlaybackRate(playbackRate.value);
        window.player = event.target;
        if (snap) {
          event.target.seekTo(snap.time);
          if (snap.playing) event.target.playVideo();
        }
      },
      onStateChange: onPlayerStateChange,
      onError: () => ElMessage.error("影片載入失敗，請確認網址是否正確"),
    },
  });
};

const initializePlayer = async (snap = null, gen = playerGen) => {
  if (isCustomSource.value) {
    if (gen !== playerGen || !playerRef.value) return;
    initializeHtml5Player(snap);
    return;
  }
  await loadYouTubeAPI();
  if (gen !== playerGen || !playerRef.value || isCustomSource.value) return;
  player = new YT.Player(playerRef.value, {
    videoId: snap?.videoId || videoId.value,
    height: "100%",
    width: "100%",
    playerVars: { autoplay: 0, playsinline: 1 },
    events: {
      onReady: (event) => {
        event.target.setPlaybackRate(playbackRate.value);
        window.player = event.target;
        if (snap?.videoId) {
          event.target.seekTo(snap.time, true);
          if (snap.playing) event.target.playVideo();
          else event.target.pauseVideo();
        } else if (videoId.value) handleReloadYT();
      },
      onStateChange: onPlayerStateChange,
    },
  });
};

const handleReloadYT = () => {
  if (isCustomSource.value) {
    if (!videoUrl.value.trim()) return;
    videoUrl.value = videoUrl.value.trim();
    if (player?.isHtml5) player.loadVideoUrl(videoUrl.value);
    else rebuildPlayer();
    return;
  }
  if (!videoId.value) return;
  if (player?.loadVideoById) {
    player.loadVideoById(videoId.value);
    player.playVideo();
  } else {
    rebuildPlayer();
  }
};

// 切換 YouTube / 自訂影片：換掉播放器，ID 交給各自來源決定
const handleSourceTypeChange = () => {
  if (isCustomSource.value) {
    // 自訂影片的 ID 由後端產生；切過來時清掉 YT ID，避免誤把 YT 歌曲改成自訂
    if (videoId.value && !isCustomSourceId(videoId.value))
      videoId.value = "";
  } else if (isCustomSourceId(videoId.value)) {
    videoId.value = "";
  }
  rebuildPlayer().catch((error) => console.error("切換播放器失敗:", error));
};

const handleGoToPractice = () => {
  if (!videoId.value)
    return ElMessage.error(
      isCustomSource.value ? "自訂影片請先發布" : "請先載入影片",
    );
  window.open(`/SongPractice/${videoId.value}`, "_blank");
};

const handleYTBack = (seconds) => {
  if (player) player.seekTo(player.getCurrentTime() - seconds, true);
};

const handleYTForward = (seconds) => {
  if (player) player.seekTo(player.getCurrentTime() + seconds, true);
};

const handleYTStopStart = () => {
  if (!player) return;
  if (isPlaying.value) {
    player.pauseVideo();
    isPlaying.value = false;
  } else {
    player.playVideo();
    isPlaying.value = true;
  }
};

const changePlaybackRate = (value) => {
  if (player && player.setPlaybackRate) player.setPlaybackRate(value);
};

const startVideoOn = (time) => {
  if (player) {
    player.seekTo(parseTimeToSeconds(time));
    player.playVideo();
  }
};

const getApiKey = async () => {
  try {
    const response = await MYAPI.get("/get_yt_api_key");
    apiKey.value = response.data;
  } catch (error) {
    ElMessage.error("取得 API Key 時發生錯誤");
  }
};

// ============================================================
// YouTube 搜尋 Dialog
// ============================================================
const searchDialogVisible = ref(false);
const searchQuery = ref("");
const searchResults = ref([]);
const loading = ref(false);
const nextPageToken = ref(false);

const openSearchDialog = () => {
  searchDialogVisible.value = true;
};
const closeSearchDialog = () => {
  searchDialogVisible.value = false;
};

const searchYouTube = async () => {
  loading.value = true;
  searchResults.value = [];
  nextPageToken.value = "";
  try {
    const { data } = await axios.get(
      "https://www.googleapis.com/youtube/v3/search",
      {
        params: {
          part: "snippet",
          maxResults: 20,
          q: searchQuery.value,
          type: "video",
          key: apiKey.value,
        },
      },
    );
    searchResults.value = data.items;
    nextPageToken.value = data.nextPageToken || "";
  } catch (error) {
    ElMessage.error("搜尋 YouTube 影片時發生錯誤");
  } finally {
    loading.value = false;
  }
};

const selectVideo = (videoItemFromSearch) => {
  videoId.value = videoItemFromSearch.id.videoId;
  videoTitle.value = videoItemFromSearch.snippet.title;
  videoChannel.value = videoItemFromSearch.snippet.channelTitle;
  closeSearchDialog();
  handleReloadYT();
};

// ============================================================
// 歌詞資料
// ============================================================
const lyricsLoading = ref(false);
const allLyrics = ref([]);
const currentLyricIndex = ref(-1);
const originalLyrics = ref("");

const parseTimeToSeconds = (timeString) => {
  if (!timeString) return 0;
  const match = timeString.match(/\[(\d+):(\d+\.\d+)\]/);
  if (match) return parseInt(match[1]) * 60 + parseFloat(match[2]);
  return 0;
};

const updateCurrentLyric = () => {
  if (!player || !player.getCurrentTime) return;
  const currentTime = player.getCurrentTime();
  for (let i = 0; i < allLyrics.value.length; i++) {
    const nextTime =
      i < allLyrics.value.length - 1
        ? parseTimeToSeconds(allLyrics.value[i + 1].timestamp)
        : Infinity;
    if (
      currentTime >= parseTimeToSeconds(allLyrics.value[i].timestamp) &&
      currentTime < nextTime
    ) {
      if (currentLyricIndex.value !== i) {
        currentLyricIndex.value = i;
        if (autoScroll.value) scrollToCurrentLyric(i);
      }
      break;
    }
  }
};

const scrollToCurrentLyric = (index) => {
  document
    .getElementById(`lyric-${index}`)
    ?.scrollIntoView({ behavior: "smooth", block: "center" });
};

// ============================================================
// 復原 / 重做（Ctrl+Z、Ctrl+Y）：每次歌詞變動後存一份快照
// ============================================================
const HISTORY_LIMIT = 100;
// 打字時停頓這麼久才算一步，避免每個字元都佔一格歷史
const TYPING_COMMIT_DELAY = 500;

let historyStack = ["[]"];
let historyTimer = null;
const historyIndex = ref(0);
const historyLength = ref(1);
const canUndo = computed(() => historyIndex.value > 0);
const canRedo = computed(() => historyIndex.value < historyLength.value - 1);

// 把目前歌詞記成新的一步（內容沒變就略過，所以復原後觸發的 watch 不會多記一筆）
const commitHistory = () => {
  clearTimeout(historyTimer);
  historyTimer = null;
  const snapshot = JSON.stringify(allLyrics.value);
  if (snapshot === historyStack[historyIndex.value]) return;
  historyStack = historyStack.slice(0, historyIndex.value + 1);
  historyStack.push(snapshot);
  if (historyStack.length > HISTORY_LIMIT) historyStack.shift();
  historyIndex.value = historyStack.length - 1;
  historyLength.value = historyStack.length;
};

// 以目前歌詞為起點重新開始（載入歌曲後呼叫，避免復原回空白）
const resetHistory = () => {
  clearTimeout(historyTimer);
  historyTimer = null;
  historyStack = [JSON.stringify(allLyrics.value)];
  historyIndex.value = 0;
  historyLength.value = 1;
};

const restoreHistory = (index) => {
  historyIndex.value = index;
  allLyrics.value = JSON.parse(historyStack[index]);
  closePopover();
};

const undo = () => {
  commitHistory(); // 還在等停頓的打字內容先記下來，才能被復原
  if (!canUndo.value) return;
  restoreHistory(historyIndex.value - 1);
  ElMessage({ message: "已復原", type: "info", duration: 800 });
};

const redo = () => {
  commitHistory();
  if (!canRedo.value) return;
  restoreHistory(historyIndex.value + 1);
  ElMessage({ message: "已重做", type: "info", duration: 800 });
};

watch(
  allLyrics,
  () => {
    // 打字中：等停頓後再記；按鈕 / 快捷鍵操作：立刻記成一步
    if (isTypingTarget(document.activeElement)) {
      clearTimeout(historyTimer);
      historyTimer = setTimeout(commitHistory, TYPING_COMMIT_DELAY);
    } else {
      commitHistory();
    }
  },
  { deep: true },
);

const handleHistoryKeydown = (event) => {
  if (!(event.ctrlKey || event.metaKey) || event.altKey) return;
  const key = event.key.toLowerCase();
  const isUndo = key === "z" && !event.shiftKey;
  const isRedo = key === "y" || (key === "z" && event.shiftKey);
  if (!isUndo && !isRedo) return;
  // 歌詞區以外的輸入框（歌名、貼上歌詞的文字框…）保留瀏覽器原生的復原
  const el = event.target;
  if (isTypingTarget(el) && !el.closest(".lyrics-container")) return;
  event.preventDefault();
  if (isUndo) undo();
  else redo();
};

// ============================================================
// 歌詞貼上 Dialog
// ============================================================
const lyricsDialogVisible = ref(false);

const handleLyricsDialogOpen = () => {
  lyricsDialogVisible.value = true;
};
const handleLyricsDialogClose = () => {
  lyricsDialogVisible.value = false;
};

const handleLyricsDialogSubmit = async () => {
  lyricsLoading.value = true;
  try {
    const response = await MYAPI.post("/convert_lyrics", {
      lyrics: originalLyrics.value,
    });
    if (response.status === "success") {
      ElMessage.success("歌詞轉換成功");
      allLyrics.value = response.data;
    } else {
      ElMessage.error(response.message);
    }
  } catch (error) {
    ElMessage.error("轉換歌詞時發生錯誤");
  } finally {
    lyricsLoading.value = false;
  }
  lyricsDialogVisible.value = false;
};

// ============================================================
// 轉換歌詞 Dialog
// ============================================================
const convertedLyricsDialogVisible = ref(false);
const convertedLyrics = ref("");

const convertedLyricsDialogSubmit = () => {
  allLyrics.value = JSON.parse(convertedLyrics.value);
  convertedLyricsDialogVisible.value = false;
};

// ============================================================
// AI 校正轉換歌詞
// ============================================================
const handleRefineLyrics = async () => {
  if (allLyrics.value.length === 0) return ElMessage.error("請先添加歌詞");

  lyricsLoading.value = true;
  try {
    const lyrics = customStringify(serializeLyricLines());

    const response = await MYAPI.post("/refine_lyrics", { lyrics });

    if (response.status === "success") {
      allLyrics.value = response.data;
      ElMessage.success("歌詞校正成功");
    } else {
      ElMessage.error(response.message || "歌詞校正失敗");
    }
  } catch {
    ElMessage.error("歌詞校正時發生錯誤");
  } finally {
    lyricsLoading.value = false;
  }
};

// ============================================================
// 羅馬拼音：存在每個 token 的 roma，有存才會在練習頁顯示
// 「貼上歌詞」與「AI 校正」會自動填好，這裡是單獨補上還沒填的格子
// ============================================================
const handleFillRomaji = async () => {
  if (allLyrics.value.length === 0) return ElMessage.error("請先添加歌詞");

  lyricsLoading.value = true;
  try {
    const before = JSON.stringify(serializeLyricLines());
    const response = await MYAPI.post("/fill_romaji", {
      lyrics: before,
    });
    if (response.status === "success") {
      const count = (lines) =>
        lines.reduce(
          (sum, line) => sum + line.lyrics.filter((ly) => ly.roma).length,
          0,
        );
      const added = count(response.data) - count(JSON.parse(before));
      allLyrics.value = response.data;
      ElMessage.success(`已補上 ${added} 格羅馬拼音`);
    } else {
      ElMessage.error(response.message || "產生羅馬拼音失敗");
    }
  } catch {
    ElMessage.error("產生羅馬拼音時發生錯誤");
  } finally {
    lyricsLoading.value = false;
  }
};

// ============================================================
// 歌詞行操作（清空、插入、刪除、新增、複製）
// ============================================================
const handleClearLyrics = () => {
  allLyrics.value = [];
};

const handleClearTime = () => {
  allLyrics.value.forEach((line) => {
    line.timestamp = "";
  });
  ElMessage.success("已清空所有時間戳記");
};

const handleClearPreviousTimestamp = () => {
  const emptyIndex = allLyrics.value.findIndex((line) => !line.timestamp);
  let targetIndex;
  if (emptyIndex === -1) {
    targetIndex = allLyrics.value.length - 1;
  } else {
    targetIndex = emptyIndex - 1;
  }
  if (targetIndex < 0) return;
  allLyrics.value[targetIndex].timestamp = "";
};

const handleInsert = () => {
  if (!window.player) return;
  const currentTime = window.player.getCurrentTime();
  const minutes = Math.floor(currentTime / 60);
  const seconds = Math.floor(currentTime % 60);
  const milliseconds = Math.floor((currentTime % 1) * 100);
  const formattedTime = `[${String(minutes).padStart(2, "0")}:${String(seconds).padStart(2, "0")}.${String(milliseconds).padStart(2, "0")}]`;

  const emptyIndex = allLyrics.value.findIndex((line) => !line.timestamp);
  if (emptyIndex !== -1) {
    allLyrics.value[emptyIndex].timestamp = formattedTime;
  } else {
    allLyrics.value.push({ timestamp: formattedTime, lyrics: "" });
  }
  nextTick(() =>
    scrollToCurrentLyric(
      emptyIndex !== -1 ? emptyIndex : allLyrics.value.length - 1,
    ),
  );
};

const handleDelete = (index) => {
  allLyrics.value.splice(index, 1);
};

const handleAddNewLyricLine = (index) => {
  allLyrics.value.splice(index + 1, 0, {
    timestamp: "",
    lyrics: [{ cvt: "", ori: "", color: "", meaning: "" }],
  });
};

const handleDuplicateLyricLine = (index) => {
  const copy = JSON.parse(JSON.stringify(allLyrics.value[index]));
  copy.timestamp = "";
  allLyrics.value.splice(index + 1, 0, copy);
};

// ============================================================
// 插入 JSON 歌詞（貼上「複製轉換歌詞」的結果，往前 / 往後插入）
// ============================================================
const insertJsonDialogVisible = ref(false);
const insertJsonText = ref("");
const insertJsonTarget = ref({ index: 0, position: "after" });

const openInsertJsonDialog = async (index, position) => {
  insertJsonTarget.value = { index, position };
  insertJsonText.value = "";
  insertJsonDialogVisible.value = true;
  // 嘗試自動帶入剪貼簿內容（瀏覽器可能拒絕，失敗就留空讓使用者手動貼）
  try {
    const text = await navigator.clipboard.readText();
    if (text && text.trim().startsWith("[")) insertJsonText.value = text;
  } catch {
    /* ignore */
  }
};

const normalizeLyricLine = (line) => ({
  timestamp: typeof line.timestamp === "string" ? line.timestamp : "",
  lyrics: Array.isArray(line.lyrics)
    ? line.lyrics.map((ly) =>
        ly.gif
          ? toGifToken(ly)
          : {
              cvt: ly.cvt ?? "",
              ori: ly.ori ?? "",
              color: ly.color ?? "",
              meaning: ly.meaning ?? "",
              ...(ly.roma ? { roma: ly.roma } : {}),
            },
      )
    : [],
});

const handleInsertJsonSubmit = () => {
  let parsed;
  try {
    parsed = JSON.parse(insertJsonText.value);
  } catch {
    return ElMessage.error("JSON 格式錯誤，無法解析");
  }
  if (!Array.isArray(parsed)) parsed = [parsed];
  if (
    parsed.length === 0 ||
    !parsed.every(
      (line) => line && typeof line === "object" && "lyrics" in line,
    )
  ) {
    return ElMessage.error(
      "格式不符：需為 [{ timestamp, lyrics: [...] }, ...]",
    );
  }

  const lines = parsed.map(normalizeLyricLine);
  const { index, position } = insertJsonTarget.value;
  const at = position === "before" ? index : index + 1;
  allLyrics.value.splice(at, 0, ...lines);
  insertJsonDialogVisible.value = false;
  ElMessage.success(`已插入 ${lines.length} 行歌詞`);
  nextTick(() => scrollToCurrentLyric(at));
};

// ============================================================
// 歌詞字元操作（刪除、新增、加寬）
// ============================================================
const handleDeleteLyric = (lyricIndex, lyricLineIndex) => {
  allLyrics.value[lyricIndex].lyrics.splice(lyricLineIndex, 1);
};

const handleAddLyric = (lyricIndex, lyricLineIndex) => {
  allLyrics.value[lyricIndex].lyrics.splice(lyricLineIndex + 1, 0, {
    cvt: "",
    ori: "",
    color: "",
    meaning: "",
  });
};

// 合併時補讀音用：純假名的 ori 本身就是讀音（片假名轉成平假名）
const kanaReading = (ori) =>
  /^[ぁ-ゖァ-ヶー]+$/.test(ori)
    ? ori.replace(/[ァ-ヶ]/g, (ch) =>
        String.fromCharCode(ch.charCodeAt(0) - 0x60),
      )
    : "";

// 把這一格與下一格合併成一格（ori / cvt / roma / meaning 依序相接）
const handleMergeLyric = (lyricIndex, lyricLineIndex) => {
  const tokens = allLyrics.value[lyricIndex].lyrics;
  const cur = tokens[lyricLineIndex];
  const next = tokens[lyricLineIndex + 1];
  if (!next) {
    ElMessage.warning("後面沒有可以合併的格子");
    return;
  }
  if (next.gif) {
    ElMessage.warning("下一格是 GIF，無法合併");
    return;
  }

  const curOri = cur.ori ?? "";
  const nextOri = next.ori ?? "";
  const curCvt = cur.cvt ?? "";
  const nextCvt = next.cvt ?? "";
  // 只有一邊有讀音時，另一邊若是假名就用它本身補上，讀音才會完整（朝+の → あさの）
  const cvt =
    curCvt || nextCvt
      ? (curCvt || kanaReading(curOri)) + (nextCvt || kanaReading(nextOri))
      : "";

  const merged = {
    ...cur,
    ori: curOri + nextOri,
    cvt,
    color: cur.color || next.color || "",
    meaning: (cur.meaning ?? "") + (next.meaning ?? ""),
  };
  const roma = (cur.roma ?? "") + (next.roma ?? "");
  if (roma) merged.roma = roma;
  else delete merged.roma;

  tokens.splice(lyricLineIndex, 2, merged);
};

// 從這一格（含）起，把後面所有格子移到下方新的一列（分割長句）
const handleSplitLine = (lyricIndex, lyricLineIndex) => {
  if (lyricLineIndex === 0) {
    ElMessage.warning("已經是這一列的第一格，不需要分割");
    return;
  }
  const tokens = allLyrics.value[lyricIndex].lyrics;
  const moved = tokens.splice(lyricLineIndex);
  allLyrics.value.splice(lyricIndex + 1, 0, {
    timestamp: "",
    lyrics: moved,
  });
};

const BRACKET_CELLS = () => [
  { cvt: "", ori: "(", color: "#9B59B6", meaning: "" },
  { cvt: "", ori: "", color: "#9B59B6", meaning: "" },
  { cvt: "", ori: ")", color: "#9B59B6", meaning: "" },
];

const handleAddBracketBefore = (lyricIndex, lyricLineIndex) => {
  allLyrics.value[lyricIndex].lyrics.splice(
    lyricLineIndex,
    0,
    ...BRACKET_CELLS(),
  );
};

const handleAddBracketAfter = (lyricIndex, lyricLineIndex) => {
  allLyrics.value[lyricIndex].lyrics.splice(
    lyricLineIndex + 1,
    0,
    ...BRACKET_CELLS(),
  );
};

const handleWidthenLyric = (lyricIndex, lyricLineIndex) => {
  const el = document.querySelector(
    `#lyric-cvt-${lyricIndex}-${lyricLineIndex}`,
  );
  if (!el) return;
  const originWidth = el.style.width;
  el.style.width =
    originWidth === "" ? "162px" : `${parseInt(originWidth) + 50}px`;
};

// ============================================================
// GIF：以一格 token 的形式插在歌詞之間 { cvt: "", ori: "", gif, gifSize? }
// ============================================================
const gifPickerVisible = ref(false);
// mode: "before" | "after"（插入在該格前/後）| "replace"（更換該格的 GIF）
const gifPickerTarget = ref({ lineIndex: -1, lyricIndex: -1, mode: "after" });

// 只保留 GIF token 需要的欄位（gifSize 為預設值時不存）
const toGifToken = (token) => {
  const item = { cvt: "", ori: "", gif: token.gif };
  const size = Number(token.gifSize);
  if (size && size !== DEFAULT_GIF_SIZE) item.gifSize = size;
  return item;
};

// 一次插入幾張（每次開啟選擇視窗都重設為 1）
const gifInsertCount = ref(1);

const openGifPicker = (lineIndex, lyricIndex, mode) => {
  gifInsertCount.value = 1;
  gifPickerTarget.value = { lineIndex, lyricIndex, mode };
  gifPickerVisible.value = true;
};

const handlePickGif = (name) => {
  const { lineIndex, lyricIndex, mode } = gifPickerTarget.value;
  const tokens = allLyrics.value[lineIndex]?.lyrics;
  if (!Array.isArray(tokens)) return;
  if (mode === "replace") {
    tokens[lyricIndex].gif = name;
  } else {
    const at = mode === "before" ? lyricIndex : lyricIndex + 1;
    const count = Math.min(20, Math.max(1, gifInsertCount.value || 1));
    tokens.splice(
      at,
      0,
      ...Array.from({ length: count }, () => toGifToken({ gif: name })),
    );
  }
  gifPickerVisible.value = false;
};

const handleGifSizeChange = (token, value) => {
  if (!value || value === DEFAULT_GIF_SIZE) delete token.gifSize;
  else token.gifSize = value;
};

// 統一調整所有 GIF 的高度
const bulkGifSize = ref(DEFAULT_GIF_SIZE);

const handleBulkGifSize = () => {
  let count = 0;
  allLyrics.value.forEach((line) => {
    (line.lyrics || []).forEach((ly) => {
      if (!ly.gif) return;
      handleGifSizeChange(ly, bulkGifSize.value);
      count++;
    });
  });
  if (!count) return ElMessage.warning("目前歌詞中沒有 GIF");
  ElMessage.success(`已將 ${count} 張 GIF 高度設為 ${bulkGifSize.value}px`);
};

// ============================================================
// 時間戳操作
// ============================================================
const timeDiff = ref("00:00.50");

const msToTimestamp = (totalMs) => {
  const newMinutes = Math.floor(totalMs / (60 * 100));
  const newSeconds = Math.floor((totalMs % (60 * 100)) / 100);
  const newMs = totalMs % 100;
  return `[${String(newMinutes).padStart(2, "0")}:${String(newSeconds).padStart(2, "0")}.${String(newMs).padStart(2, "0")}]`;
};

const parseTimestamp = (timestamp) => {
  const match = timestamp?.match(/\[(\d{2}):(\d{2})\.(\d{2})\]/);
  if (!match) return null;
  return (
    parseInt(match[1]) * 60 * 100 +
    parseInt(match[2]) * 100 +
    parseInt(match[3])
  );
};

const handleIncreaseTime = (index, milliseconds) => {
  if (index < 0 || index >= allLyrics.value.length) return;
  const totalMs = parseTimestamp(allLyrics.value[index].timestamp);
  if (totalMs === null) return;
  allLyrics.value[index].timestamp = msToTimestamp(totalMs + milliseconds);
  ElMessage.success(`時間戳增加 ${milliseconds} 毫秒`);
};

const handleDecreaseTime = (index, milliseconds) => {
  if (index < 0 || index >= allLyrics.value.length) return;
  const totalMs = parseTimestamp(allLyrics.value[index].timestamp);
  if (totalMs === null) return;
  allLyrics.value[index].timestamp = msToTimestamp(
    Math.max(0, totalMs - milliseconds),
  );
  ElMessage.success(`時間戳減少 ${milliseconds} 毫秒`);
};

const handleBulkTimeDiff = (operator) => {
  const deltaMatch = timeDiff.value.match(/(\d{2}):(\d{2})\.(\d{2})/);
  if (!deltaMatch) {
    ElMessage.error("時間差格式錯誤，請輸入 mm:ss.ms");
    return;
  }
  const deltaTotalMs =
    parseInt(deltaMatch[1]) * 60 * 100 +
    parseInt(deltaMatch[2]) * 100 +
    parseInt(deltaMatch[3]);

  allLyrics.value = allLyrics.value.map((line) => {
    const totalMs = parseTimestamp(line.timestamp);
    if (totalMs === null) return line;
    const newTotalMs = Math.max(
      0,
      totalMs + (operator === "add" ? deltaTotalMs : -deltaTotalMs),
    );
    line.timestamp = msToTimestamp(newTotalMs);
    return line;
  });
  ElMessage.success("時間調整完成");
};

// ============================================================
// 推薦假名 Popover
// ============================================================
const recommendQuery = ref("");
const recommendLoading = ref(false);
const recommendHiraganas = ref([]);
const currentOpenPopover = ref({ lineIndex: -1, lyricIndex: -1 });
const hiraganaCache = ref(new Map());
const CACHE_MAX_SIZE = 10;

const isPopoverVisible = (lineIndex, lyricIndex) =>
  currentOpenPopover.value.lineIndex === lineIndex &&
  currentOpenPopover.value.lyricIndex === lyricIndex;

const closePopover = () => {
  currentOpenPopover.value = { lineIndex: -1, lyricIndex: -1 };
};

const handleRecommendHiragana = async (text) => {
  if (!text) return;
  if (hiraganaCache.value.has(text)) {
    const cached = hiraganaCache.value.get(text);
    recommendHiraganas.value = cached;
    hiraganaCache.value.delete(text);
    hiraganaCache.value.set(text, cached);
    return;
  }
  if (text === recommendQuery.value) return;
  recommendHiraganas.value = [];
  recommendLoading.value = true;
  recommendQuery.value = text;
  try {
    const response = await MYAPI.get("gemini_recommend_hiragana", { text });
    recommendHiraganas.value = response.data;
    hiraganaCache.value.set(text, response.data);
    if (hiraganaCache.value.size > CACHE_MAX_SIZE) {
      hiraganaCache.value.delete(hiraganaCache.value.keys().next().value);
    }
  } catch {
    ElMessage.error("獲取推薦假名失敗");
  } finally {
    recommendLoading.value = false;
  }
};

const handleDoubleClick = (lineIndex, lyricIndex, text) => {
  currentOpenPopover.value = { lineIndex, lyricIndex };
  handleRecommendHiragana(text);
};

// ============================================================
// 顏色選擇 Dialog
// ============================================================
const colorPickerVisible = ref(false);
const selectedColor = ref("");
const currentColorLyricIndex = ref(-1);
const currentColorLyricLineIndex = ref(-1);

const openColorPicker = (lyricIndex, lyricLineIndex) => {
  currentColorLyricIndex.value = lyricIndex;
  currentColorLyricLineIndex.value = lyricLineIndex;
  selectedColor.value =
    allLyrics.value[lyricIndex]?.lyrics[lyricLineIndex]?.color || "#000000";
  colorPickerVisible.value = true;
};

// 整列套用同一顏色
const handleColorLine = (lineIndex, color) => {
  const line = allLyrics.value[lineIndex];
  if (!line?.lyrics?.length) return;
  line.lyrics.forEach((ly) => {
    if (!ly.gif) ly.color = color;
  });
  ElMessage.success("整列顏色設定成功");
};

const applyColor = () => {
  const target =
    allLyrics.value[currentColorLyricIndex.value]?.lyrics[
      currentColorLyricLineIndex.value
    ];
  if (target) {
    target.color = selectedColor.value;
    ElMessage.success("顏色設定成功");
  }
  colorPickerVisible.value = false;
};

// ============================================================
// 複製歌詞
// ============================================================
// 每個 token 物件（以 "cvt" 開頭）壓成一行：{"cvt": "…","ori": "…","color": "…"}
// 換行只會出現在字串值之外（字串內的換行會被跳脫），所以直接移除是安全的
const customStringify = (obj) =>
  JSON.stringify(obj, null, 2)
    .replace(/{\s*"cvt":[^{}]*}/g, (token) => token.replace(/\n\s*/g, ""))
    .replace(/},\s+]/g, "},\n  ]");

// 沒填的羅馬拼音不存（留空 = 練習頁不顯示）
const withoutEmptyRoma = (ly) => {
  if (ly.roma || !("roma" in ly)) return ly;
  const { roma, ...rest } = ly;
  return rest;
};

// 儲存/送出用：GIF token 只留必要欄位，其餘 token 原樣保留
const serializeLyricLines = () =>
  allLyrics.value
    .filter((line) => line.lyrics.length > 0)
    .map((line) => ({
      timestamp: line.timestamp,
      lyrics: line.lyrics.map((ly) =>
        ly.gif ? toGifToken(ly) : withoutEmptyRoma(ly),
      ),
    }));

const combinedLyric = () =>
  allLyrics.value
    .filter((line) => line.lyrics.length > 0)
    .map(
      (line) => `${line.timestamp}${line.lyrics.map((ly) => ly.ori).join("")}`,
    )
    .join("\n");

const handleCopy = () => {
  navigator.clipboard.writeText(combinedLyric());
  ElMessage.success("複製成功");
};

const handleCopyLine = (line) => {
  const text = `${line.lyrics.map((ly) => ly.ori).join("")}`;
  navigator.clipboard.writeText(text);
  ElMessage.success("複製成功");
};

const handleCopyHiragana = () => {
  const result = allLyrics.value
    .filter((line) => line.lyrics.length > 0)
    .map((line) => ({
      timestamp: line.timestamp,
      lyrics: line.lyrics.map((ly) => {
        if (ly.gif) return toGifToken(ly);
        const item = { cvt: ly.cvt, ori: ly.ori };
        if (ly.color) item.color = ly.color;
        if (ly.meaning) item.meaning = ly.meaning;
        if (ly.roma) item.roma = ly.roma;
        return item;
      }),
    }));
  navigator.clipboard.writeText(customStringify(result));
  ElMessage.success("複製成功");
};

// ============================================================
// 發布 / 儲存歌曲
// ============================================================
const handlePublishSong = async () => {
  if (isCustomSource.value) {
    if (!videoUrl.value.trim()) return ElMessage.error("請先輸入影片網址");
  } else if (!videoId.value) return ElMessage.error("請先載入影片");
  if (allLyrics.value.length === 0) return ElMessage.error("請先添加歌詞");

  try {
    await ElMessageBox.confirm("確定要發布這首歌曲嗎?", "提示", {
      confirmButtonText: "確定",
      cancelButtonText: "取消",
      type: "warning",
    });

    formData.value.source_id = videoId.value;
    formData.value.source_type = sourceType.value;
    formData.value.video_url = isCustomSource.value ? videoUrl.value.trim() : "";
    formData.value.thumbnail_url = thumbnailUrl.value.trim();
    formData.value.name = videoTitle.value;
    formData.value.artist = videoChannel.value;
    formData.value.tags = tag.value;
    formData.value.original = originalLyrics.value;
    formData.value.converted = customStringify(serializeLyricLines());

    await saveVideo();
  } catch (error) {
    if (error !== "cancel") ElMessage.error("發布歌曲時發生錯誤");
  }
};

const saveVideo = async () => {
  try {
    const payload = {
      ...JSON.parse(JSON.stringify(formData.value)),
      id: parseInt(formData.value.id) || 0,
    };
    const res = await MYAPI.post("/upsert_song", payload);
    if (res["status"] === "success") {
      ElMessage.success("歌曲發布成功");
      // 新的自訂影片由後端產生 ID，記下來讓之後再發布是更新同一首
      if (res.data?.source_id) {
        videoId.value = res.data.source_id;
        formData.value.source_id = res.data.source_id;
      }
      await nextTick();
      isDirty.value = false;
      // 若是新歌手，重新取得名單讓下拉選單同步
      fetchArtistList();
    } else {
      ElMessage({
        type: res["status"] || "error",
        message: res["message"] || "發布失敗",
      });
    }
  } catch {
    ElMessage.error("保存歌曲時發生錯誤");
  }
};

// ============================================================
// 從 API 載入影片資料
// ============================================================
const loadVideoFromApi = async (videoIdParam) => {
  if (!videoIdParam) return;
  lyricsLoading.value = true;
  try {
    const response = await MYAPI.get(`/get_song/${videoIdParam}`);
    if (response.status === "success" && response.data) {
      const data = response.data;
      const prevSourceType = sourceType.value;
      videoId.value = data.source_id || "";
      sourceType.value = data.source_type === "custom" ? "custom" : "";
      videoUrl.value = data.video_url || "";
      thumbnailUrl.value = data.thumbnail_url || "";
      if (isCustomSource.value || prevSourceType !== sourceType.value) {
        rebuildPlayer().catch((error) =>
          console.error("載入影片播放器失敗:", error),
        );
      }
      videoTitle.value = data.name || "";
      videoChannel.value = data.artists || "";
      tag.value = data.tags || "";
      formData.value.remark = data.remark || "";
      originalLyrics.value = data.original || "";
      if (data.converted?.trim()) {
        try {
          allLyrics.value = JSON.parse(data.converted);
        } catch {
          ElMessage.warning("歌詞資料格式錯誤，無法載入歌詞");
        }
      }
      resetHistory();
      ElMessage.success("影片資料載入成功");
    } else {
      ElMessage.warning("找不到指定的影片資料");
    }
  } catch {
    ElMessage.error("載入影片資料時發生錯誤");
  } finally {
    lyricsLoading.value = false;
  }
};

const enterEditPage = () => {
  MYAPI.post("/enter_edit_page");
};

// ============================================================
// 鍵盤事件
// ============================================================
// 焦點在輸入框時不觸發快捷鍵，避免手機鍵盤的「完成」(Enter) 誤插時間戳
const isTypingTarget = (el) =>
  el instanceof HTMLElement &&
  (el.tagName === "INPUT" || el.tagName === "TEXTAREA" || el.isContentEditable);

const handleKeyPress = (event) => {
  if (isTypingTarget(event.target)) return;
  switch (event.key.toLowerCase()) {
    case "enter":
      handleInsert();
      break;
    case "a":
      handleYTBack(3);
      break;
    case "s":
      handleYTStopStart();
      break;
    case "d":
      handleYTForward(3);
      break;
    case "f":
      handleClearPreviousTimestamp();
      break;
  }
};

// ============================================================
// 左側面板版面：固定左側（可拖動寬度）/ 抽屜，選擇記在 localStorage
// ============================================================
const PANEL_MODE_KEY = "songEdit.panelMode";
const PANEL_WIDTH_KEY = "songEdit.leftPanelWidth";
const readStorage = (key) => {
  try {
    return localStorage.getItem(key);
  } catch {
    return null;
  }
};
const writeStorage = (key, value) => {
  try {
    localStorage.setItem(key, value);
  } catch {
    /* ignore */
  }
};

const panelMode = ref(
  readStorage(PANEL_MODE_KEY) === "drawer" ? "drawer" : "fixed",
);
// 抽屜模式進入頁面時先打開，讓使用者看到播放器；之後關閉只是隱藏，
// 影片仍可在背景播放、快捷鍵照常運作
const drawerVisible = ref(panelMode.value === "drawer");
// 抽屜內容第一次開啟才會渲染，渲染後才有 Teleport 目標
const drawerPanelHost = ref(null);
const teleportToDrawer = computed(
  () => panelMode.value === "drawer" && !!drawerPanelHost.value,
);

watch(panelMode, (mode) => {
  writeStorage(PANEL_MODE_KEY, mode);
  drawerVisible.value = mode === "drawer";
});
// 面板內容搬家前（pre flush）先銷毀 player，搬完再重建
watch(
  teleportToDrawer,
  () =>
    rebuildPlayer().catch((error) =>
      console.error("重建 YouTube 播放器失敗:", error),
    ),
  { flush: "pre" },
);

const containerRef = ref(null);
const leftPanelWidth = ref(
  Math.min(70, Math.max(20, Number(readStorage(PANEL_WIDTH_KEY)) || 30)),
);
const isDragging = ref(false);
const isMobile = ref(false);

// 與 Tailwind 的 sm 斷點 (640px) 一致
const mobileQuery = window.matchMedia("(max-width: 639px)");
const updateIsMobile = () => {
  isMobile.value = mobileQuery.matches;
};

const beforeUnloadHandler = (event) => {
  if (isDirty.value) {
    event.preventDefault();
    event.returnValue = "";
  }
};

// ============================================================
// Watch
// ============================================================
watch(
  [videoId, videoTitle, videoChannel, tag, sourceType, videoUrl, thumbnailUrl],
  () => {
    isDirty.value = true;
  },
  { deep: true },
);
watch(
  allLyrics,
  () => {
    isDirty.value = true;
  },
  { deep: true },
);

// ============================================================
// 生命週期
// ============================================================
const MIN_LEFT_PERCENT = 20;
const MAX_LEFT_PERCENT = 70;

const handleMouseDown = (event) => {
  event.preventDefault();
  isDragging.value = true;

  const onMouseMove = (e) => {
    if (!containerRef.value) return;
    const rect = containerRef.value.getBoundingClientRect();
    const percent = ((e.clientX - rect.left) / rect.width) * 100;
    leftPanelWidth.value = Math.min(
      MAX_LEFT_PERCENT,
      Math.max(MIN_LEFT_PERCENT, percent),
    );
  };
  const onMouseUp = () => {
    isDragging.value = false;
    writeStorage(PANEL_WIDTH_KEY, String(Math.round(leftPanelWidth.value)));
    window.removeEventListener("mousemove", onMouseMove);
    window.removeEventListener("mouseup", onMouseUp);
  };
  window.addEventListener("mousemove", onMouseMove);
  window.addEventListener("mouseup", onMouseUp);
};

// ============================================================
// 生命週期
// ============================================================
let lyricTimer = null;

onMounted(async () => {
  updateIsMobile();
  mobileQuery.addEventListener("change", updateIsMobile);
  lyricTimer = setInterval(updateCurrentLyric, 100);

  // 歌手名單不依賴播放器，先載入以免 YouTube API 載入失敗時被卡住
  fetchArtistList();
  try {
    await rebuildPlayer();
  } catch (error) {
    console.error("初始化 YouTube 播放器失敗:", error);
    ElMessage.warning("YouTube 播放器載入失敗，仍可編輯歌詞");
  }
  enterEditPage();
  getApiKey();

  window.addEventListener("keypress", handleKeyPress, true);
  window.addEventListener("keydown", handleHistoryKeydown, true);
  window.addEventListener("beforeunload", beforeUnloadHandler);

  const urlVideoId = route.params.video_id;
  if (urlVideoId && urlVideoId !== "empty") await loadVideoFromApi(urlVideoId);
});

onUnmounted(() => {
  playerGen++;
  clearInterval(lyricTimer);
  destroyPlayer();
  mobileQuery.removeEventListener("change", updateIsMobile);
  clearTimeout(historyTimer);
  window.removeEventListener("keypress", handleKeyPress, true);
  window.removeEventListener("keydown", handleHistoryKeydown, true);
  window.removeEventListener("beforeunload", beforeUnloadHandler);
});
</script>

<style scoped>
/* 字元操作按鈕列：按鈕較多，縮小間距以塞進一格寬度 */
.lyric-btn-row .el-button + .el-button {
  margin-left: 8px;
}

.lyrics-container {
  max-width: 100%;
  overflow-x: auto;
}

@media (max-width: 768px) {
  .lyrics-container > div {
    min-width: 100%;
  }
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
.lyric-meaning {
  background-color: whitesmoke;
}

input {
  cursor: pointer;
  color: black;
}
</style>
