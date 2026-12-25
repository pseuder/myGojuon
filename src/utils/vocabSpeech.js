// 決定單字要怎麼發音（編輯、學習、詳細視窗必須一致，自訂發音才對得上）

export const kataToHira = (text) =>
  text.replace(/[ァ-ヶ]/g, (c) => String.fromCharCode(c.charCodeAt(0) - 0x60));

// 原文與讀音一起送：TTS 看原文決定重音（橋 / 箸 / 端），看讀音決定念法（明日：あした / あす）。
// 沒有讀音時 reading 為空字串，由 TTS 自行判斷念法
export const vocabSpeech = (word, kana) => ({
  text: (word ?? "").trim(),
  reading: (kana ?? "").trim(),
});

// 自訂發音以「原文＋讀音」儲存，同音字才不會互相影響
export const overrideTarget = ({ text, reading }) => ({
  text,
  reading: reading || kataToHira(text),
});

export const isSameOverride = (a, b) =>
  a.text === b.text && (a.reading || null) === (b.reading || null);

// 找出目前生效的自訂發音；舊資料只存了讀音（或片假名單字的原文），reading 為 null。
// 順序需與後端 find_tts_override 一致
export const findOverride = (overrides, speech) => {
  const { text, reading } = overrideTarget(speech);
  const candidates = [{ text, reading }];
  if (kataToHira(text) === reading) candidates.push({ text, reading: null });
  candidates.push({ text: reading, reading: null });
  for (const c of candidates) {
    const found = overrides.find((o) => isSameOverride(o, c));
    if (found) return found;
  }
  return undefined;
};
