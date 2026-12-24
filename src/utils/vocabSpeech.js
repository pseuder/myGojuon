// 決定單字要送什麼文字去發音（編輯頁與學習頁必須一致，自訂發音才對得上）

export const kataToHira = (text) =>
  text.replace(/[ァ-ヶ]/g, (c) => String.fromCharCode(c.charCodeAt(0) - 0x60));

const isKatakana = (text) => /^[ァ-ヶー・\s]+$/.test(text);

// 預設念標記的假名，漢字才不會念錯讀音。
// 純片假名（外來語）沒有讀音歧義，寫成平假名 TTS 反而認不出來、音調會錯，所以念原文；
// 讀音被手動改成別的時仍以讀音為準。
export const vocabSpeechText = (word, kana) => {
  const ori = (word ?? "").trim();
  const reading = (kana ?? "").trim();
  if (!reading) return ori;
  return isKatakana(ori) && kataToHira(ori) === reading ? ori : reading;
};
