import { ref, onUnmounted } from "vue";

// 後端代理 Google 翻譯 TTS（瀏覽器直連會因 Referer 被 Google 拒絕），單次上限 200 字
const TTS_URL = `${import.meta.env.VITE_API_BASE}tts`;
const MAX_CHUNK = 180;

// 依標點/空白切成不超過 MAX_CHUNK 的片段
const splitText = (text) => {
  const parts = text.match(/[^。！？!?、,，\s]+[。！？!?、,，\s]*/g) || [];
  const chunks = [];
  let current = "";
  for (const part of parts) {
    if ((current + part).length > MAX_CHUNK && current) {
      chunks.push(current);
      current = "";
    }
    // 單一片段仍過長時硬切
    for (let i = 0; i < part.length; i += MAX_CHUNK) {
      const piece = part.slice(i, i + MAX_CHUNK);
      if ((current + piece).length > MAX_CHUNK) {
        chunks.push(current);
        current = "";
      }
      current += piece;
    }
  }
  if (current.trim()) chunks.push(current);
  return chunks.map((c) => c.trim()).filter(Boolean);
};

// 播放前的前導靜音（秒），避免輸出裝置剛喚醒時吃掉第一個音
const LEAD_SILENCE = 0.05;
const BUFFER_CACHE_SIZE = 100;
// 頁面在前景時，等 AudioContext 恢復成 running 的上限；超過就改用瀏覽器內建語音
const RESUME_TIMEOUT_MS = 1500;
// 音訊該播完卻沒收到 onended 的寬限時間，超過就當作 context 已經壞掉
const STALL_MARGIN_MS = 2000;
// 快速偵測：等 CLOCK_PROBE_MS 後 currentTime 前進不到 CLOCK_PROBE_MIN_S 秒就視為時鐘停了
const CLOCK_PROBE_MS = 500;
const CLOCK_PROBE_MIN_S = 0.05;
// 瀏覽器內建語音的保險時間：Chrome 偶爾不觸發 onend（切過背景後尤其常見）
const BROWSER_TTS_BASE_MS = 3000;
const BROWSER_TTS_PER_CHAR_MS = 250;

// 全站共用一個 AudioContext：持續運作時會一直輸出靜音，讓藍牙/省電音效裝置保持喚醒
let audioCtx = null;
// 上一次播放途中是否被中斷（切背景、鎖屏、來電）。中斷後再點同一個喇叭要視為重播，而不是「再點一次=停止」
let interrupted = false;

const resumeAudio = () => {
  if (!audioCtx || audioCtx.state === "running") return;
  // 在手勢外呼叫可能被拒，之後回前景 / 觸碰時會再試
  audioCtx.resume().catch(() => {});
};

// 手機瀏覽器切到背景再回來時 AudioContext 不一定自動恢復：
// iOS Safari 會變成非標準的 "interrupted"，Android 被系統中斷時則是 "suspended"。
// 狀態一變就嘗試恢復，另外在回到前景與任何觸碰（手勢內的 resume 最可靠）時再補一次。
//
// iOS（Safari 與 Chrome 都是 WebKit）在背景待久一點後，舊的 context 常常救不回來：
// 不是 resume() 一直沒反應，就是 state 顯示 running 卻完全沒聲音、currentTime 也不前進。
// 所以只要切過背景或被中斷過就標記 stale，下一次使用者觸碰時直接丟掉重建一個新的。
let stale = false;
let watching = false;
// context 被換掉時要通知還在等舊 context 的播放流程
const ctxReplaced = new Set();

// 備援用的 <audio>：iOS 不允許在沒有手勢時啟動新的 AudioContext，
// 但同一個 <audio> 元素只要在手勢中 play() 過一次，之後換 src 再播都不需要手勢。
// 回前景後還沒人碰螢幕（通勤模式）時就靠它出聲。
let mediaEl = null;
let mediaState = "locked"; // locked | unlocking | unlocked
const MEDIA_STALL_MARGIN_MS = 5000;
const MEDIA_UNKNOWN_DURATION_S = 15;

// 0.05 秒的靜音 WAV（8kHz / 8-bit / 單聲道），只用來在手勢中解鎖 <audio>
const silentWavUrl = () => {
  const n = 400;
  const bytes = new Uint8Array(44 + n).fill(128);
  const view = new DataView(bytes.buffer);
  const str = (offset, s) =>
    [...s].forEach((c, i) => (bytes[offset + i] = c.charCodeAt(0)));
  str(0, "RIFF");
  view.setUint32(4, 36 + n, true);
  str(8, "WAVEfmt ");
  view.setUint32(16, 16, true);
  view.setUint16(20, 1, true);
  view.setUint16(22, 1, true);
  view.setUint32(24, 8000, true);
  view.setUint32(28, 8000, true);
  view.setUint16(32, 1, true);
  view.setUint16(34, 8, true);
  str(36, "data");
  view.setUint32(40, n, true);
  return URL.createObjectURL(new Blob([bytes], { type: "audio/wav" }));
};

// 需在使用者手勢中呼叫；失敗（不在手勢內）就維持 locked，下次手勢再試
const unlockMedia = () => {
  if (mediaState !== "locked" || typeof Audio === "undefined") return;
  mediaState = "unlocking";
  if (!mediaEl) {
    mediaEl = new Audio();
    mediaEl.preload = "auto";
    mediaEl.playsInline = true;
  }
  const url = silentWavUrl();
  mediaEl.src = url;
  mediaEl
    .play()
    .then(() => {
      mediaState = "unlocked";
    })
    .catch(() => {
      mediaState = "locked";
    })
    .finally(() => URL.revokeObjectURL(url));
};

const createContext = () => {
  const Ctx = window.AudioContext || window.webkitAudioContext;
  if (!Ctx) return null;
  // iOS 預設的 Web Audio 會被靜音鍵消音，改成媒體播放類別
  if (navigator.audioSession) navigator.audioSession.type = "playback";
  const ctx = new Ctx();
  ctx.addEventListener("statechange", () => {
    if (ctx !== audioCtx || ctx.state === "running") return;
    interrupted = true;
    stale = true;
    if (document.visibilityState === "visible") resumeAudio();
  });
  return ctx;
};

const renewAudioContext = () => {
  stale = false;
  const old = audioCtx;
  if (!old) return;
  audioCtx = createContext();
  // 已解碼的 AudioBuffer 不綁定 context，快取可以沿用
  old.close().catch(() => {});
  for (const fn of [...ctxReplaced]) fn();
};

const onGesture = () => {
  if (stale) renewAudioContext();
  resumeAudio();
  unlockMedia();
};

const watchPage = () => {
  if (watching) return;
  watching = true;
  document.addEventListener("visibilitychange", () => {
    if (document.visibilityState !== "visible" || !audioCtx) return;
    stale = true;
    interrupted = true;
    resumeAudio();
  });
  for (const type of ["pointerdown", "touchend", "keydown"]) {
    document.addEventListener(type, onGesture, {
      capture: true,
      passive: true,
    });
  }
};

const getAudioContext = () => {
  if (!audioCtx) {
    audioCtx = createContext();
    if (!audioCtx) return null;
    watchPage();
  }
  unlockMedia();
  // 需在使用者點擊的同步流程中呼叫，瀏覽器才允許恢復播放
  resumeAudio();
  return audioCtx;
};

// 等 context 真的進入 running 再開始播，否則 source.start 會排進去但永遠不會結束，
// speak 的 Promise 就卡死。頁面在背景時不計時（JS 可能被凍結、也無法出聲），回前景再給一次機會；
// 在前景卻遲遲恢復不了則回傳 false，交給呼叫端改用內建語音。
const waitRunning = (ctx, isAlive) =>
  new Promise((resolve) => {
    let timer = null;
    const done = () => {
      ctx.removeEventListener("statechange", check);
      document.removeEventListener("visibilitychange", check);
      ctxReplaced.delete(done);
      clearTimeout(timer);
      resolve(ctx === audioCtx && ctx.state === "running");
    };
    const check = () => {
      if (ctx !== audioCtx || ctx.state === "running" || !isAlive())
        return done();
      resumeAudio();
      clearTimeout(timer);
      if (document.visibilityState !== "hidden")
        timer = setTimeout(done, RESUME_TIMEOUT_MS);
    };
    ctx.addEventListener("statechange", check);
    document.addEventListener("visibilitychange", check);
    ctxReplaced.add(done);
    check();
  });

// 要念的內容：{ text, reading, lang }；reading（假名）可省略，用來指定日文讀音
const ttsUrl = ({ text, reading, lang }) => {
  const params = new URLSearchParams({ q: text, lang });
  if (reading) params.set("reading", reading);
  return `${TTS_URL}?${params}`;
};

// 已解碼的音訊快取，重複點同一個字不必重新下載
const bufferCache = new Map();
const loadBuffer = async (ctx, chunk) => {
  // 同一段文字在不同語言、不同讀音下念法不同，快取以完整網址區分
  const cacheKey = ttsUrl(chunk);
  if (bufferCache.has(cacheKey)) return bufferCache.get(cacheKey);
  const res = await fetch(cacheKey);
  if (!res.ok) throw new Error(`TTS ${res.status}`);
  const buffer = await ctx.decodeAudioData(await res.arrayBuffer());
  if (bufferCache.size >= BUFFER_CACHE_SIZE) {
    bufferCache.delete(bufferCache.keys().next().value);
  }
  bufferCache.set(cacheKey, buffer);
  return buffer;
};

// 發音被手動覆寫/刪除後清掉已解碼的快取，下次點喇叭才會重新下載
export const clearTTSCache = () => bufferCache.clear();

// 瀏覽器內建語音用的語言代碼
const BROWSER_LANGS = { ja: "ja-JP", "zh-TW": "zh-TW" };

// 後端支援 ja、zh-TW；lang 是預設語言，speak 可以個別指定
export const useGoogleTTS = (lang = "ja") => {
  // 目前正在播放的 key（用來讓對應的喇叭按鈕顯示播放中）
  const speakingKey = ref(null);
  let source = null;
  let session = 0;
  // 正在用 <audio> 備援播放時的取消函式
  let cancelMedia = null;

  const stop = () => {
    session += 1;
    cancelMedia?.();
    if (source) {
      // 停止會觸發 onended，speak 的迴圈再依 session 判斷結束
      try {
        source.stop();
      } catch {
        // 尚未開始播放
      }
      source = null;
    }
    window.speechSynthesis?.cancel();
    speakingKey.value = null;
  };

  // Google 播放失敗（被擋、離線）時改用瀏覽器內建語音
  const speakWithBrowser = (chunk) =>
    new Promise((resolve) => {
      // 內建語音不能另外指定讀音，直接念假名才不會念錯
      const text = chunk.reading || chunk.text;
      const synth = window.speechSynthesis;
      if (!synth) return resolve();
      let timer = null;
      const finish = () => {
        clearTimeout(timer);
        resolve();
      };
      const utter = new SpeechSynthesisUtterance(text);
      utter.lang = BROWSER_LANGS[chunk.lang] || chunk.lang;
      utter.onend = finish;
      utter.onerror = finish;
      timer = setTimeout(
        finish,
        BROWSER_TTS_BASE_MS + text.length * BROWSER_TTS_PER_CHAR_MS,
      );
      // 切過背景後 Chrome 可能停在 paused，不 resume 就不會出聲也不會結束
      synth.resume();
      synth.speak(utter);
    });

  // 回傳 false 表示播放期間被 stop() 中斷
  const playChunk = async (ctx, chunk, mySession) => {
    const buffer = await loadBuffer(ctx, chunk);
    if (mySession !== session) return false;
    const running = await waitRunning(ctx, () => mySession === session);
    if (mySession !== session) return false;
    if (!running) throw new Error("AudioContext not running");
    return new Promise((resolve, reject) => {
      const node = ctx.createBufferSource();
      source = node;
      let timer = null;
      let probe = null;
      const cleanup = () => {
        clearTimeout(timer);
        clearTimeout(probe);
        ctxReplaced.delete(onReplaced);
        document.removeEventListener("visibilitychange", arm);
      };
      const onReplaced = () => {
        cleanup();
        reject(new Error("AudioContext replaced"));
      };
      // 放棄這個 context（下次觸碰重建），讓呼叫端改走備援，不要讓 speak 卡死
      const fail = () => {
        cleanup();
        stale = true;
        interrupted = true;
        try {
          node.stop();
        } catch {
          // 尚未開始播放
        }
        reject(new Error("AudioContext stalled"));
      };
      // context 顯示 running 卻沒在跑時 onended 永遠不會來：
      // 開始播放與每次回前景時先快速確認時鐘有在走，另外再留一個總時長的保險
      const arm = () => {
        clearTimeout(timer);
        clearTimeout(probe);
        if (document.visibilityState === "hidden") return;
        const t0 = ctx.currentTime;
        probe = setTimeout(() => {
          if (ctx.currentTime - t0 < CLOCK_PROBE_MIN_S) fail();
        }, CLOCK_PROBE_MS);
        timer = setTimeout(
          fail,
          (LEAD_SILENCE + buffer.duration) * 1000 + STALL_MARGIN_MS,
        );
      };
      node.buffer = buffer;
      node.connect(ctx.destination);
      node.onended = () => {
        cleanup();
        resolve(true);
      };
      ctxReplaced.add(onReplaced);
      document.addEventListener("visibilitychange", arm);
      node.start(ctx.currentTime + LEAD_SILENCE);
      arm();
    });
  };

  // 用已解鎖的 <audio> 播放；回傳 false 表示被 stop() 中斷，播不出來則 reject
  const playWithElement = (chunk) =>
    new Promise((resolve, reject) => {
      const el = mediaEl;
      let timer = null;
      const cleanup = () => {
        clearTimeout(timer);
        cancelMedia = null;
        el.removeEventListener("ended", onEnded);
        el.removeEventListener("error", onError);
        el.removeEventListener("durationchange", arm);
        document.removeEventListener("visibilitychange", onVisible);
      };
      const onEnded = () => {
        cleanup();
        resolve(true);
      };
      const onError = () => {
        cleanup();
        reject(new Error("Audio element failed"));
      };
      const start = () => el.play().catch(onError);
      // 逾時保險：頁面在前景卻遲遲播不完就放棄
      const arm = () => {
        clearTimeout(timer);
        if (document.visibilityState === "hidden") return;
        const duration = Number.isFinite(el.duration)
          ? el.duration
          : MEDIA_UNKNOWN_DURATION_S;
        timer = setTimeout(() => {
          el.pause();
          onError();
        }, duration * 1000 + MEDIA_STALL_MARGIN_MS);
      };
      // 切到背景時系統會暫停 <audio>，回前景後接著播
      const onVisible = () => {
        arm();
        if (document.visibilityState === "visible" && el.paused && !el.ended)
          start();
      };
      cancelMedia = () => {
        cleanup();
        el.pause();
        resolve(false);
      };
      el.addEventListener("ended", onEnded);
      el.addEventListener("error", onError);
      el.addEventListener("durationchange", arm);
      document.addEventListener("visibilitychange", onVisible);
      el.src = ttsUrl(chunk);
      arm();
      start();
    });

  // 依序嘗試 Web Audio → <audio> → 瀏覽器內建語音；回傳 false 表示被 stop() 中斷
  const speakChunk = async (chunk, mySession) => {
    const alive = () => mySession === session;
    // 回前景後還沒有觸碰可以重建 context 時，舊 context 不可靠，直接走 <audio>
    for (
      let attempt = 0;
      !(stale && mediaState === "unlocked");
      attempt++
    ) {
      const ctx = audioCtx;
      try {
        if (!ctx) throw new Error("Web Audio not supported");
        return await playChunk(ctx, chunk, mySession);
      } catch {
        if (!alive()) return false;
        // 播到一半 context 被重建：用新的 context 重播這一段
        if (ctx && ctx !== audioCtx && attempt < 2) continue;
        break;
      }
    }
    if (mediaState === "unlocked") {
      try {
        return await playWithElement(chunk);
      } catch {
        if (!alive()) return false;
      }
    }
    await speakWithBrowser(chunk);
    return alive();
  };

  // content 可以是文字，或 { text, reading } 指定日文讀音
  const speak = async (content, key = content, voiceLang = lang) => {
    const { text, reading } =
      typeof content === "string" ? { text: content } : (content ?? {});
    // 再點一次同一個喇叭 = 停止；但如果上次播放被中斷過，就當成重播
    const wasSame = speakingKey.value === key && !interrupted;
    interrupted = false;
    stop();
    if (wasSame || !text?.trim()) return;

    getAudioContext();
    const mySession = session;
    speakingKey.value = key;
    // 有指定讀音時不切段，否則原文與讀音會對不上
    const chunks = reading ? [text] : splitText(text);
    for (const part of chunks) {
      const chunk = { text: part, reading, lang: voiceLang };
      if (mySession !== session) return;
      if (!(await speakChunk(chunk, mySession))) return;
    }
    if (mySession === session) speakingKey.value = null;
  };

  onUnmounted(stop);

  // 在使用者操作中先啟用音訊，之後非同步流程（例如自動播放）才能出聲
  const unlock = () => {
    getAudioContext();
  };

  return { speak, stop, unlock, speakingKey };
};
