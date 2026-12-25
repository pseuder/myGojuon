// 歌曲來源資訊：欄位名稱對應 songs 資料表，順序即練習頁的顯示順序
export const SONG_REFS = [
  { field: "video_ref", labelKey: "song_refs.video" },
  { field: "lyrics_ref", labelKey: "song_refs.lyrics" },
  { field: "fanchant_ref", labelKey: "song_refs.fanchant" },
];

// 把文字切成一般文字與網址片段，讓網址可以點擊
export const splitLinks = (text) =>
  (text || "")
    .split(/(https?:\/\/[^\s，、。；）」】]+)/)
    .filter(Boolean)
    .map((value) => ({ value, isLink: /^https?:\/\//.test(value) }));
