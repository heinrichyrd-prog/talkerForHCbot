import type { TopicDetector } from "./TopicDetector.js";
import { HeuristicTopicDetector } from "./TopicDetector.js";
import {
  defaultTopicShiftOptions,
  type TopicDetectionResult,
  type TopicScores,
  type TopicShiftInput,
  type TopicShiftOptions,
  type TopicShiftResult,
  type TopicState
} from "./TopicTypes.js";
import { decayAvoidTopics, makeAvoidTopic, removeAvoidedTopicIfUserReturns } from "./avoidList.js";
import {
  calculateSwitchProbability,
  calculateTopicFatigueScore,
  seededRandom
} from "./probability.js";

function slug(text: string, turnIndex: number): string {
  return `${text.toLowerCase().replace(/[^\p{Letter}\p{Number}]+/gu, "-").replace(/^-|-$/g, "")}-${turnIndex}`;
}

function toTopicState(candidate: NonNullable<TopicDetectionResult["candidateNewTopic"]>, turnIndex: number): TopicState {
  return {
    id: slug(candidate.label, turnIndex),
    label: candidate.label,
    summary: candidate.summary,
    keywords: candidate.keywords,
    firstMentionedTurn: turnIndex,
    lastMentionedTurn: turnIndex,
    lastActiveTurn: turnIndex,
    mentionCount: 1,
    confidence: candidate.confidence,
    status: "active"
  };
}

function touchTopic(topic: TopicState, turnIndex: number): TopicState {
  return {
    ...topic,
    lastMentionedTurn: turnIndex,
    lastActiveTurn: turnIndex,
    mentionCount: topic.mentionCount + 1,
    status: "active"
  };
}

function buildPromptHints(
  decision: TopicShiftResult["decision"],
  activeTopic: TopicState | null,
  avoidTopics: TopicShiftResult["avoidTopics"]
): string[] {
  const hints = ["不要向用户解释话题切换机制。"];
  if (decision === "switch_to_new") {
    hints.unshift("当前优先回应用户刚引入的话题。");
  }
  if (decision === "soft_bridge") {
    hints.unshift("如果必须承接旧话题，只用一句轻量过渡，不要把焦点拉回去。");
    if (activeTopic) hints.unshift(`自然过渡到：${activeTopic.label}。`);
  }
  for (const topic of avoidTopics) {
    hints.push(`除非用户主动带回，不要主动展开：${topic.label}。`);
  }
  return hints;
}

export class TopicShiftController {
  constructor(private readonly detector: TopicDetector = new HeuristicTopicDetector()) {}

  async decide(input: TopicShiftInput): Promise<TopicShiftResult> {
    const options: TopicShiftOptions = { ...defaultTopicShiftOptions, ...input.options };
    const detection = await this.detector.detect(input);
    let avoidTopics = decayAvoidTopics(
      input.avoidTopics,
      input.turnIndex,
      options.avoidStrengthDecay
    );
    avoidTopics = removeAvoidedTopicIfUserReturns(avoidTopics, input.userMessage, detection);

    const candidateNewTopic =
      detection.candidateNewTopic && detection.candidateNewTopic.confidence >= 0.5
        ? toTopicState(detection.candidateNewTopic, input.turnIndex)
        : null;
    const returnsToEarlierTopic =
      candidateNewTopic &&
      input.currentTopic &&
      candidateNewTopic.label !== input.currentTopic.label &&
      (input.avoidTopics.some((topic) => topic.label === candidateNewTopic.label) ||
        input.recentTopics.some((topic) => topic.label === candidateNewTopic.label));

    const scores: TopicScores = {
      noveltyScore: detection.noveltyScore,
      explicitNewTopicScore: detection.explicitNewTopicScore,
      topicFatigueScore: calculateTopicFatigueScore(
        input.currentTopic?.lastActiveTurn,
        input.turnIndex
      ),
      currentTopicReinforcementScore: detection.currentTopicReinforcementScore,
      openQuestionDependencyScore: detection.openQuestionDependencyScore
    };

    const pSwitch = calculateSwitchProbability(scores, options);
    const sample = seededRandom(`${input.rngSeed ?? "talker"}:${input.turnIndex}:${input.userMessage}`);

    let decision: TopicShiftResult["decision"] = "no_topic_change";
    let activeTopic = input.currentTopic;
    const previousTopic = input.currentTopic;

    if (!input.currentTopic && candidateNewTopic) {
      decision = "switch_to_new";
      activeTopic = candidateNewTopic;
    } else if (returnsToEarlierTopic) {
      decision = "switch_to_new";
      activeTopic = candidateNewTopic;
      if (input.currentTopic) {
        avoidTopics = [
          makeAvoidTopic(input.currentTopic, input.turnIndex, options.avoidTopicTtlTurns),
          ...avoidTopics.filter((topic) => topic.topicId !== input.currentTopic?.id)
        ];
      }
    } else if (detection.userIntent === "continue" && input.currentTopic) {
      decision = "continue_current";
      activeTopic = touchTopic(input.currentTopic, input.turnIndex);
    } else if (
      candidateNewTopic &&
      (sample < pSwitch || (detection.userIntent === "shift" && pSwitch >= options.softBridgeUpperBound))
    ) {
      decision = "switch_to_new";
      activeTopic = candidateNewTopic;
      if (input.currentTopic) {
        avoidTopics = [
          makeAvoidTopic(input.currentTopic, input.turnIndex, options.avoidTopicTtlTurns),
          ...avoidTopics.filter((topic) => topic.topicId !== input.currentTopic?.id)
        ];
      }
    } else if (candidateNewTopic && pSwitch >= options.softBridgeLowerBound) {
      decision = "soft_bridge";
      activeTopic = candidateNewTopic;
    } else if (input.currentTopic) {
      decision = "continue_current";
      activeTopic = touchTopic(input.currentTopic, input.turnIndex);
    }

    return {
      decision,
      activeTopic,
      previousTopic,
      candidateNewTopic,
      avoidTopics,
      promptHints: buildPromptHints(decision, activeTopic, avoidTopics),
      debug: {
        pSwitch,
        sample,
        scores,
        detectorReason: detection.reason,
        userIntent: detection.userIntent
      }
    };
  }
}
