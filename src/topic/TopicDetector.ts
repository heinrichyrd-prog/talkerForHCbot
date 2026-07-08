import { z } from "zod";
import type { DeepSeekClient } from "../llm/DeepSeekClient.js";
import type {
  TopicDetectionInput,
  TopicDetectionResult
} from "./TopicTypes.js";

export interface TopicDetector {
  detect(input: TopicDetectionInput): Promise<TopicDetectionResult>;
}

const DetectionSchema = z.object({
  currentTopicReinforcementScore: z.number().min(0).max(1),
  explicitNewTopicScore: z.number().min(0).max(1),
  noveltyScore: z.number().min(0).max(1),
  openQuestionDependencyScore: z.number().min(0).max(1),
  candidateNewTopic: z
    .object({
      label: z.string().min(1),
      summary: z.string().min(1),
      keywords: z.array(z.string()).min(1),
      confidence: z.number().min(0).max(1)
    })
    .nullable(),
  userIntent: z.enum(["continue", "shift", "ambiguous"]),
  reason: z.string()
});

function parseJsonObject(content: string): unknown {
  const withoutFence = content
    .trim()
    .replace(/^```(?:json)?/i, "")
    .replace(/```$/i, "")
    .trim();
  try {
    return JSON.parse(withoutFence);
  } catch {
    const start = withoutFence.indexOf("{");
    const end = withoutFence.lastIndexOf("}");
    if (start >= 0 && end > start) {
      return JSON.parse(withoutFence.slice(start, end + 1));
    }
    throw new Error("No JSON object found in LLM detector output.");
  }
}

function includesAny(message: string, words: string[]): boolean {
  const normalized = message.toLowerCase();
  return words.some((word) => normalized.includes(word.toLowerCase()));
}

function candidateFromMessage(
  message: string,
  allowGenericCandidate: boolean
): TopicDetectionResult["candidateNewTopic"] {
  const rules: Array<[string, string[]]> = [
    ["害怕回家", ["害怕回家", "为什么不回家", "回家", "家", "home"]],
    ["戒指来源", ["戒指", "谁留下", "留下的", "ring"]],
    ["过去的误会", ["误会", "过去", "道歉"]],
    ["雨夜咖啡馆", ["雨", "咖啡", "窗", "rain", "coffee"]]
  ];
  for (const [label, keywords] of rules) {
    if (includesAny(message, keywords)) {
      return {
        label,
        summary: `用户正在谈到${label}。`,
        keywords,
        confidence: 0.82
      };
    }
  }
  if (allowGenericCandidate && message.trim().length >= 8) {
    const keyword = message.trim().slice(0, 12);
    return {
      label: keyword,
      summary: `用户引入了关于“${keyword}”的话题。`,
      keywords: [keyword],
      confidence: 0.55
    };
  }
  return null;
}

export class HeuristicTopicDetector implements TopicDetector {
  async detect(input: TopicDetectionInput): Promise<TopicDetectionResult> {
    const message = input.userMessage;
    const explicitShift = includesAny(message, [
      "换个话题",
      "先别说",
      "不聊",
      "聊聊",
      "对了",
      "说点别的",
      "by the way",
      "instead"
    ]);
    const continueCue = includesAny(message, ["继续", "刚才", "还没说完", "那件事", "然后呢"]);
    const currentKeywords = input.currentTopic?.keywords ?? [];
    const reinforcesCurrent = currentKeywords.length > 0 && includesAny(message, currentKeywords);
    const candidateNewTopic = candidateFromMessage(message, !input.currentTopic || explicitShift);
    const candidateDiffers =
      candidateNewTopic && candidateNewTopic.label !== input.currentTopic?.label;

    return {
      currentTopicReinforcementScore: explicitShift ? 0.1 : reinforcesCurrent || continueCue ? 0.8 : 0.15,
      explicitNewTopicScore: explicitShift ? 0.9 : candidateDiffers ? 0.45 : 0.1,
      noveltyScore: candidateDiffers ? 0.78 : explicitShift ? 0.6 : 0.2,
      openQuestionDependencyScore: input.assistantLastMessage?.includes("?") ? 0.65 : 0.15,
      candidateNewTopic: candidateDiffers || !input.currentTopic ? candidateNewTopic : null,
      userIntent: explicitShift ? "shift" : continueCue ? "continue" : "ambiguous",
      reason: "heuristic keyword and intent cues"
    };
  }
}

export class LLMTopicDetector implements TopicDetector {
  constructor(
    private readonly client: Pick<DeepSeekClient, "complete">,
    private readonly fallback: TopicDetector = new HeuristicTopicDetector()
  ) {}

  async detect(input: TopicDetectionInput): Promise<TopicDetectionResult> {
    for (let attempt = 0; attempt < 2; attempt += 1) {
      try {
        const content = await this.client.complete({
          messages: [
            {
              role: "system",
              content:
                [
                  "你是话题识别器，只输出一个 JSON object，不要输出 Markdown、代码块或解释文字。",
                  "判断用户是否延续当前话题、引入新话题，或需要自然过渡。",
                  "必须完全符合这个结构：",
                  JSON.stringify({
                    currentTopicReinforcementScore: 0,
                    explicitNewTopicScore: 0,
                    noveltyScore: 0,
                    openQuestionDependencyScore: 0,
                    candidateNewTopic: {
                      label: "string",
                      summary: "string",
                      keywords: ["string"],
                      confidence: 0
                    },
                    userIntent: "continue | shift | ambiguous",
                    reason: "string"
                  })
                ].join("\n")
            },
            {
              role: "user",
              content: JSON.stringify({
                userMessage: input.userMessage,
                assistantLastMessage: input.assistantLastMessage,
                currentTopic: input.currentTopic,
                recentTopics: input.recentTopics,
                avoidTopics: input.avoidTopics
              })
            }
          ],
          temperature: 0.1
        });
        const parsed = DetectionSchema.parse(parseJsonObject(content));
        return parsed;
      } catch {
        if (attempt === 1) {
          const result = await this.fallback.detect(input);
          return { ...result, reason: `fallback after invalid LLM JSON: ${result.reason}` };
        }
      }
    }
    return this.fallback.detect(input);
  }
}
