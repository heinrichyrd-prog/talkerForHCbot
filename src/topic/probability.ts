import type { TopicScores, TopicShiftOptions } from "./TopicTypes.js";

export function sigmoid(value: number): number {
  return 1 / (1 + Math.exp(-value));
}

export function clamp(value: number, min: number, max: number): number {
  return Math.min(max, Math.max(min, value));
}

export function calculateTopicFatigueScore(
  currentTopicLastActiveTurn: number | undefined,
  turnIndex: number
): number {
  if (currentTopicLastActiveTurn === undefined) return 0;
  return clamp((turnIndex - currentTopicLastActiveTurn) / 8, 0, 1);
}

export function calculateSwitchProbability(
  scores: TopicScores,
  options: TopicShiftOptions
): number {
  const raw =
    options.baseSwitchBias +
    options.noveltyWeight * scores.noveltyScore +
    options.explicitUserIntentWeight * scores.explicitNewTopicScore +
    options.fatigueWeight * scores.topicFatigueScore -
    options.currentTopicReinforcementWeight * scores.currentTopicReinforcementScore -
    options.openQuestionPenaltyWeight * scores.openQuestionDependencyScore;

  return clamp(sigmoid(raw), options.minSwitchProbability, options.maxSwitchProbability);
}

export function seededRandom(seed: string | number): number {
  const text = String(seed);
  let hash = 2166136261;
  for (let i = 0; i < text.length; i += 1) {
    hash ^= text.charCodeAt(i);
    hash = Math.imul(hash, 16777619);
  }
  hash += hash << 13;
  hash ^= hash >>> 7;
  hash += hash << 3;
  hash ^= hash >>> 17;
  hash += hash << 5;
  return ((hash >>> 0) % 1000000) / 1000000;
}
