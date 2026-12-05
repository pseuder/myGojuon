// 影片來源工具：YouTube 與自訂影片（自己 server 上的 mp4 等）共用
//
// 自訂影片的 source_id 由後端產生，格式為 c_ + 10 碼小寫英數（共 12 碼），
// 不會跟 11 碼的 YouTube ID 撞到。

const CUSTOM_ID_RE = /^c_[a-z0-9]{10}$/;

// 與 YT.PlayerState 相同的數值，讓兩種播放器可以共用同一套判斷
export const PLAYER_STATE = {
  UNSTARTED: -1,
  ENDED: 0,
  PLAYING: 1,
  PAUSED: 2,
  BUFFERING: 3,
};

export const isCustomSong = (song) =>
  !!song &&
  (song.source_type === "custom" || CUSTOM_ID_RE.test(song.source_id || ""));

export const isCustomSourceId = (sourceId) => CUSTOM_ID_RE.test(sourceId || "");

export const DEFAULT_CUSTOM_THUMBNAIL = "/images/video-placeholder.svg";

// 列表縮圖：自訂影片用自填縮圖（沒有就用預設圖），YouTube 用 ytimg
export const songThumbnailUrl = (song) => {
  if (!song) return "";
  if (isCustomSong(song)) return song.thumbnail_url || DEFAULT_CUSTOM_THUMBNAIL;
  return `https://i.ytimg.com/vi/${song.source_id}/hqdefault.jpg`;
};

/**
 * 用 <video> 建一個「長得像 YT.Player」的播放器，頁面裡原本呼叫的
 * getCurrentTime / seekTo / playVideo / pauseVideo / setPlaybackRate / getDuration / destroy
 * 都能直接用；事件 onReady / onStateChange / onError 也跟 YT 相同格式（event.target / event.data）。
 *
 * @param {HTMLElement} container 影片要放進去的元素（不會被取代，destroy 時只移除 <video>）
 * @param {{ src: string, autoplay?: boolean, loop?: boolean, events?: object }} options
 */
export const createHtml5Player = (container, options = {}) => {
  const { src = "", autoplay = false, events = {} } = options;

  const video = document.createElement("video");
  video.controls = true;
  video.playsInline = true;
  video.setAttribute("playsinline", "");
  video.preload = "metadata";
  video.autoplay = autoplay;
  video.style.width = "100%";
  video.style.height = "100%";
  video.style.backgroundColor = "#000";
  video.style.objectFit = "contain";
  video.style.display = "block";

  let pendingSeek = null;
  let destroyed = false;

  const emitState = (data) => events.onStateChange?.({ target: api, data });

  const handlers = {
    play: () => emitState(PLAYER_STATE.PLAYING),
    playing: () => emitState(PLAYER_STATE.PLAYING),
    pause: () => {
      // 播完時瀏覽器也會觸發 pause，交給 ended 處理
      if (!video.ended) emitState(PLAYER_STATE.PAUSED);
    },
    waiting: () => emitState(PLAYER_STATE.BUFFERING),
    ended: () => emitState(PLAYER_STATE.ENDED),
    loadedmetadata: () => {
      if (pendingSeek !== null) {
        video.currentTime = pendingSeek;
        pendingSeek = null;
      }
    },
    error: () => events.onError?.({ target: api, data: video.error?.code ?? -1 }),
  };
  Object.entries(handlers).forEach(([name, fn]) =>
    video.addEventListener(name, fn),
  );

  const safePlay = () => {
    const p = video.play();
    // 瀏覽器擋自動播放時不要噴未處理的錯誤，使用者按播放即可
    if (p?.catch) p.catch(() => emitState(PLAYER_STATE.PAUSED));
  };

  const api = {
    isHtml5: true,
    getIframe: () => video,
    getVideoElement: () => video,
    getCurrentTime: () => video.currentTime || 0,
    getDuration: () => (Number.isFinite(video.duration) ? video.duration : 0),
    seekTo: (seconds) => {
      const t = Math.max(0, Number(seconds) || 0);
      if (video.readyState === 0) pendingSeek = t;
      else video.currentTime = t;
    },
    playVideo: safePlay,
    pauseVideo: () => video.pause(),
    setPlaybackRate: (rate) => {
      video.playbackRate = Number(rate) || 1;
    },
    getPlaybackRate: () => video.playbackRate,
    getPlayerState: () => {
      if (video.ended) return PLAYER_STATE.ENDED;
      if (video.paused) return PLAYER_STATE.PAUSED;
      return PLAYER_STATE.PLAYING;
    },
    getVideoData: () => ({ video_id: video.currentSrc || video.src }),
    // 換片（沿用同一個 <video>，保留使用者的播放授權，自動換歌不會被擋）
    loadVideoUrl: (url, { autoplay: play = true } = {}) => {
      const rate = video.playbackRate;
      pendingSeek = null;
      video.src = url;
      video.load();
      video.playbackRate = rate;
      if (play) safePlay();
    },
    destroy: () => {
      if (destroyed) return;
      destroyed = true;
      Object.entries(handlers).forEach(([name, fn]) =>
        video.removeEventListener(name, fn),
      );
      video.pause();
      video.removeAttribute("src");
      video.load();
      video.remove();
    },
  };

  if (src) video.src = src;
  container.appendChild(video);
  // 跟 YT 一樣在建立後非同步觸發 onReady
  setTimeout(() => {
    if (!destroyed) events.onReady?.({ target: api });
  }, 0);
  return api;
};
