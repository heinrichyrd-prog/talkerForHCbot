import { DeepSeekClient } from "../llm/DeepSeekClient.js";
import { TopicShiftController } from "../topic/TopicShiftController.js";
import type { AvoidTopic, TopicShiftResult, TopicState } from "../topic/TopicTypes.js";
import { PromptBuilder, defaultRoleCard, type ChatTurn, type RoleCard } from "./PromptBuilder.js";
import { sanitizeRoleplayReply } from "./responseSanitizer.js";

export interface SessionReply {
  text: string;
  topic: TopicShiftResult;
}

export class RoleplaySession {
  history: ChatTurn[] = [];
  currentTopic: TopicState | null = null;
  recentTopics: TopicState[] = [];
  avoidTopics: AvoidTopic[] = [];
  turnIndex = 0;
  debug = false;
  temperature = 0.55;

  constructor(
    private client: DeepSeekClient,
    private readonly topicController = new TopicShiftController(),
    private readonly promptBuilder = new PromptBuilder(),
    readonly roleCard: RoleCard = defaultRoleCard
  ) {}

  setClient(client: DeepSeekClient): void {
    this.client = client;
  }

  reset(): void {
    this.history = [];
    this.currentTopic = null;
    this.recentTopics = [];
    this.avoidTopics = [];
    this.turnIndex = 0;
  }

  state(): object {
    return {
      turnIndex: this.turnIndex,
      currentTopic: this.currentTopic,
      recentTopics: this.recentTopics,
      avoidTopics: this.avoidTopics
    };
  }

  async send(userMessage: string, stream = false): Promise<SessionReply> {
    this.turnIndex += 1;
    const assistantLastMessage = [...this.history].reverse().find((turn) => turn.role === "assistant")
      ?.content;
    const topic = await this.topicController.decide({
      userMessage,
      assistantLastMessage,
      currentTopic: this.currentTopic,
      recentTopics: this.recentTopics,
      avoidTopics: this.avoidTopics,
      turnIndex: this.turnIndex,
      rngSeed: "roleplay-session",
      options: { debug: this.debug }
    });
    if (this.currentTopic && this.currentTopic.id !== topic.activeTopic?.id) {
      this.recentTopics = [
        { ...this.currentTopic, status: "recent" as const },
        ...this.recentTopics
      ].slice(0, 6);
    }
    this.currentTopic = topic.activeTopic;
    this.avoidTopics = topic.avoidTopics;

    const messages = this.promptBuilder.build({
      roleCard: this.roleCard,
      promptHints: topic.promptHints,
      currentTopicLabel: topic.activeTopic?.label,
      currentTopicSummary: topic.activeTopic?.summary,
      history: this.history,
      userMessage
    });
    this.history.push({ role: "user", content: userMessage });

    const rawText = stream
      ? await this.client.stream({
          messages,
          temperature: this.temperature,
          onToken: () => undefined
        })
      : await this.client.complete({ messages, temperature: this.temperature });
    const text = sanitizeRoleplayReply(rawText);
    if (stream) process.stdout.write(`${text}\n`);
    this.history.push({ role: "assistant", content: text });
    return { text, topic };
  }
}
