import { describe, expect, it } from "vitest";
import {
  calculateSwitchProbability,
  calculateTopicFatigueScore,
  seededRandom
} from "../src/topic/probability.js";
import { defaultTopicShiftOptions } from "../src/topic/TopicTypes.js";

describe("probability", () => {
  it("raises pSwitch when user explicitly shifts", () => {
    const low = calculateSwitchProbability(
      {
        noveltyScore: 0.2,
        explicitNewTopicScore: 0.1,
        topicFatigueScore: 0,
        currentTopicReinforcementScore: 0.8,
        openQuestionDependencyScore: 0
      },
      defaultTopicShiftOptions
    );
    const high = calculateSwitchProbability(
      {
        noveltyScore: 0.8,
        explicitNewTopicScore: 0.95,
        topicFatigueScore: 0.2,
        currentTopicReinforcementScore: 0.1,
        openQuestionDependencyScore: 0
      },
      defaultTopicShiftOptions
    );
    expect(high).toBeGreaterThan(low);
  });

  it("topic fatigue rises over turns", () => {
    expect(calculateTopicFatigueScore(1, 2)).toBeLessThan(calculateTopicFatigueScore(1, 8));
  });

  it("seeded RNG is repeatable", () => {
    expect(seededRandom("same")).toBe(seededRandom("same"));
  });
});
