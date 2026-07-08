export type TopicDecision =
  | "continue_current"
  | "soft_bridge"
  | "switch_to_new"
  | "no_topic_change";

export interface TopicState {
  id: string;
  label: string;
  summary: string;
  keywords: string[];
  firstMentionedTurn: number;
  lastMentionedTurn: number;
  lastActiveTurn: number;
  mentionCount: number;
  confidence: number;
  status: "active" | "recent" | "avoided" | "forgotten";
}

export interface AvoidTopic {
  topicId: string;
  label: string;
  keywords: string[];
  addedTurn: number;
  expiresAtTurn: number;
  ttlTurns: number;
  strength: number;
  reason: string;
}

export interface TopicShiftOptions {
  minSwitchProbability: number;
  maxSwitchProbability: number;
  baseSwitchBias: number;
  noveltyWeight: number;
  explicitUserIntentWeight: number;
  fatigueWeight: number;
  currentTopicReinforcementWeight: number;
  openQuestionPenaltyWeight: number;
  avoidTopicTtlTurns: number;
  avoidStrengthDecay: number;
  softBridgeLowerBound: number;
  softBridgeUpperBound: number;
  debug: boolean;
}

export interface TopicScores {
  noveltyScore: number;
  explicitNewTopicScore: number;
  topicFatigueScore: number;
  currentTopicReinforcementScore: number;
  openQuestionDependencyScore: number;
}

export interface TopicDetectionInput {
  userMessage: string;
  assistantLastMessage?: string;
  currentTopic: TopicState | null;
  recentTopics: TopicState[];
  avoidTopics: AvoidTopic[];
  turnIndex: number;
}

export interface TopicDetectionResult {
  currentTopicReinforcementScore: number;
  explicitNewTopicScore: number;
  noveltyScore: number;
  openQuestionDependencyScore: number;
  candidateNewTopic: {
    label: string;
    summary: string;
    keywords: string[];
    confidence: number;
  } | null;
  userIntent: "continue" | "shift" | "ambiguous";
  reason: string;
}

export interface TopicShiftInput extends TopicDetectionInput {
  rngSeed?: string | number;
  options?: Partial<TopicShiftOptions>;
}

export interface TopicShiftResult {
  decision: TopicDecision;
  activeTopic: TopicState | null;
  previousTopic?: TopicState | null;
  candidateNewTopic?: TopicState | null;
  avoidTopics: AvoidTopic[];
  promptHints: string[];
  debug: {
    pSwitch: number;
    sample: number;
    scores: TopicScores;
    detectorReason: string;
    userIntent: TopicDetectionResult["userIntent"];
  };
}

export const defaultTopicShiftOptions: TopicShiftOptions = {
  minSwitchProbability: 0.05,
  maxSwitchProbability: 0.9,
  baseSwitchBias: -1.15,
  noveltyWeight: 1.6,
  explicitUserIntentWeight: 2.2,
  fatigueWeight: 1,
  currentTopicReinforcementWeight: 2.1,
  openQuestionPenaltyWeight: 1.2,
  avoidTopicTtlTurns: 4,
  avoidStrengthDecay: 0.72,
  softBridgeLowerBound: 0.32,
  softBridgeUpperBound: 0.58,
  debug: false
};
