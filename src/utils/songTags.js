// 歌曲標籤工具：tags 在資料庫中是用逗號分隔的字串

// 圖案型標籤 → i18n key（卡片與練習頁會用 popover 顯示對應文字）
export const ICON_TAGS = [
  { icon: "🎤", labelKey: "song_tags.chorus" },
  { icon: "💃", labelKey: "song_tags.dance" },
  { icon: "🧣", labelKey: "song_tags.towel" },
];

export const parseTags = (tags) =>
  (tags || "")
    .split(",")
    .map((tag) => tag.trim())
    .filter(Boolean);

// 標籤中含有的圖案（「🧣甩毛巾歌」這類圖案加文字的標籤也算）
export const findIconTags = (tag) =>
  ICON_TAGS.filter(({ icon }) => tag?.includes(icon));

// 把標籤加到字串最後面，已經有相同標籤就不重複加
export const appendTag = (tags, newTag) => {
  const list = parseTags(tags);
  if (list.includes(newTag)) return tags;
  return [...list, newTag].join(",");
};
