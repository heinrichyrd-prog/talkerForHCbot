import { describe, expect, it } from "vitest";
import { decayAvoidTopics, makeAvoidTopic, removeAvoidedTopicIfUserReturns } from "../src/topic/avoidList.js";
import type { TopicState } from "../src/topic/TopicTypes.js";

const topic: TopicState = {
  id: "ring",
  label: "戒指来源",
  summary: "戒指是谁留下的",
  keywords: ["戒指", "留下"],
  firstMentionedTurn: 1,
  lastMentionedTurn: 1,
  lastActiveTurn: 1,
  mentionCount: 1,
  confidence: 0.8,
  status: "active"
};

describe("avoid list", () => {
  it("adds and expires avoided topics", () => {
    const avoid = makeAvoidTopic(topic, 2, 2);
    expect(avoid.label).toBe("戒指来源");
    expect(decayAvoidTopics([avoid], 5, 0.5)).toHaveLength(0);
  });

  it("removes avoid when user returns explicitly", () => {
    const avoid = makeAvoidTopic(topic, 2, 4);
    const remaining = removeAvoidedTopicIfUserReturns([avoid], "戒指那件事还没说完", {
      currentTopicReinforcementScore: 0,
      explicitNewTopicScore: 0,
      noveltyScore: 0,
      openQuestionDependencyScore: 0,
      candidateNewTopic: null,
      userIntent: "continue",
      reason: ""
    });
    expect(remaining).toHaveLength(0);
  });
});
