import { describe, expect, it } from "vitest";
import { TopicShiftController } from "../src/topic/TopicShiftController.js";
import { HeuristicTopicDetector, LLMTopicDetector } from "../src/topic/TopicDetector.js";
import type { TopicState } from "../src/topic/TopicTypes.js";
import { DeepSeekClient } from "../src/llm/DeepSeekClient.js";

const currentTopic: TopicState = {
  id: "rain",
  label: "雨夜咖啡馆",
  summary: "雨夜和咖啡馆里的沉默",
  keywords: ["雨", "咖啡"],
  firstMentionedTurn: 1,
  lastMentionedTurn: 1,
  lastActiveTurn: 1,
  mentionCount: 1,
  confidence: 0.8,
  status: "active"
};

describe("topic shift", () => {
  it("does not switch frequently when user follows current topic", async () => {
    const controller = new TopicShiftController(new HeuristicTopicDetector());
    const result = await controller.decide({
      userMessage: "刚才那场雨后来怎么样了？",
      currentTopic,
      recentTopics: [],
      avoidTopics: [],
      turnIndex: 2,
      rngSeed: "x"
    });
    expect(result.decision).toBe("continue_current");
  });

  it("switches and puts old topic into avoid list", async () => {
    const controller = new TopicShiftController(new HeuristicTopicDetector());
    const result = await controller.decide({
      userMessage: "先别说戒指了，聊聊你为什么害怕回家。",
      currentTopic: { ...currentTopic, label: "戒指来源", keywords: ["戒指"] },
      recentTopics: [],
      avoidTopics: [],
      turnIndex: 6,
      rngSeed: "force-switch"
    });
    expect(["switch_to_new", "soft_bridge"]).toContain(result.decision);
    if (result.decision === "switch_to_new") {
      expect(result.avoidTopics[0].label).toBe("戒指来源");
    }
  });

  it("is deterministic with fixed seed", async () => {
    const controller = new TopicShiftController(new HeuristicTopicDetector());
    const input = {
      userMessage: "先别说这个了，聊聊你为什么害怕回家。",
      currentTopic,
      recentTopics: [],
      avoidTopics: [],
      turnIndex: 4,
      rngSeed: "same"
    };
    const a = await controller.decide(input);
    const b = await controller.decide(input);
    expect(a.decision).toBe(b.decision);
    expect(a.debug.sample).toBe(b.debug.sample);
  });

  it("generates soft bridge hints without harsh wording", async () => {
    const controller = new TopicShiftController(new HeuristicTopicDetector());
    const result = await controller.decide({
      userMessage: "对了，你刚才提到那枚戒指，我突然想知道它是谁留下的。",
      currentTopic,
      recentTopics: [],
      avoidTopics: [],
      turnIndex: 3,
      rngSeed: "soft",
      options: { softBridgeLowerBound: 0.1, softBridgeUpperBound: 0.9 }
    });
    expect(result.promptHints.join("\n")).not.toMatch(/绝对禁止|永远不要/);
  });

  it("does not force switch without candidate topic", async () => {
    const controller = new TopicShiftController({
      async detect() {
        return {
          currentTopicReinforcementScore: 0,
          explicitNewTopicScore: 1,
          noveltyScore: 1,
          openQuestionDependencyScore: 0,
          candidateNewTopic: null,
          userIntent: "shift",
          reason: "no candidate"
        };
      }
    });
    const result = await controller.decide({
      userMessage: "换个话题",
      currentTopic,
      recentTopics: [],
      avoidTopics: [],
      turnIndex: 3
    });
    expect(result.decision).toBe("continue_current");
  });

  it("LLM detector falls back on invalid JSON", async () => {
    const detector = new LLMTopicDetector({
      async complete() {
        return "not json";
      }
    } as unknown as DeepSeekClient);
    const result = await detector.detect({
      userMessage: "聊聊你为什么害怕回家",
      currentTopic,
      recentTopics: [],
      avoidTopics: [],
      turnIndex: 1
    });
    expect(result.reason).toContain("fallback");
    expect(result.candidateNewTopic?.label).toBe("害怕回家");
  });

  it("reactivates an avoided topic when the user brings it back", async () => {
    const controller = new TopicShiftController(new HeuristicTopicDetector());
    const result = await controller.decide({
      userMessage: "等等，戒指那件事还没说完。",
      currentTopic: {
        ...currentTopic,
        id: "home",
        label: "害怕回家",
        keywords: ["家", "回家"]
      },
      recentTopics: [],
      avoidTopics: [
        {
          topicId: "ring",
          label: "戒指来源",
          keywords: ["戒指", "留下"],
          addedTurn: 5,
          expiresAtTurn: 9,
          ttlTurns: 3,
          strength: 1,
          reason: "switched_to_new_topic"
        }
      ],
      turnIndex: 7,
      rngSeed: "return-ring"
    });
    expect(result.activeTopic?.label).toBe("戒指来源");
    expect(result.avoidTopics.some((topic) => topic.label === "戒指来源")).toBe(false);
  });
});
