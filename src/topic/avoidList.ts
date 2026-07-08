import type { AvoidTopic, TopicDetectionResult, TopicState } from "./TopicTypes.js";

function normalize(text: string): string {
  return text.toLowerCase();
}

export function decayAvoidTopics(
  avoidTopics: AvoidTopic[],
  turnIndex: number,
  decay: number
): AvoidTopic[] {
  return avoidTopics
    .map((topic) => ({
      ...topic,
      ttlTurns: Math.max(0, topic.expiresAtTurn - turnIndex),
      strength: Math.max(0, Number((topic.strength * decay).toFixed(3)))
    }))
    .filter((topic) => topic.ttlTurns > 0 && topic.strength > 0.05);
}

export function makeAvoidTopic(
  topic: TopicState,
  turnIndex: number,
  ttlTurns: number,
  reason = "switched_to_new_topic"
): AvoidTopic {
  return {
    topicId: topic.id,
    label: topic.label,
    keywords: topic.keywords,
    addedTurn: turnIndex,
    expiresAtTurn: turnIndex + ttlTurns,
    ttlTurns,
    strength: 1,
    reason
  };
}

export function removeAvoidedTopicIfUserReturns(
  avoidTopics: AvoidTopic[],
  userMessage: string,
  detection: TopicDetectionResult
): AvoidTopic[] {
  const normalized = normalize(userMessage);
  return avoidTopics.filter((topic) => {
    const explicitKeyword = topic.keywords.some((keyword) =>
      normalized.includes(normalize(keyword))
    );
    const sameCandidate =
      detection.candidateNewTopic?.label === topic.label &&
      detection.candidateNewTopic.confidence >= 0.65;
    return !(explicitKeyword || sameCandidate);
  });
}
