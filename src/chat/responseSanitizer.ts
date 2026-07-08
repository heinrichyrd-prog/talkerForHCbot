export function sanitizeRoleplayReply(text: string): string {
  const withoutParentheticals = text
    .replace(/（[^）]{1,120}）/g, "")
    .replace(/\([^)]{1,120}\)/g, "")
    .replace(/[ \t]+\n/g, "\n")
    .replace(/\n{3,}/g, "\n\n")
    .trim();

  return withoutParentheticals
    .split(/(?<=[。！？!?])/u)
    .map((sentence) => sentence.trim())
    .filter((sentence) => sentence.length > 0)
    .filter((sentence) => !isLikelyStageDirection(sentence))
    .join("")
    .trim();
}

function isLikelyStageDirection(sentence: string): boolean {
  if (sentence.length > 45) return false;
  return /^(手里|手指|低头|抬头|垂眼|把视线|把戒指|微微|轻轻|顿了|停了|沉默|等了|看了|转头|苦笑|笑了|皱眉|叹了|端起|放下)/u.test(
    sentence
  );
}
