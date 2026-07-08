import "dotenv/config";
import { DeepSeekClient } from "../llm/DeepSeekClient.js";
import { RoleplaySession } from "../chat/RoleplaySession.js";
import { TopicShiftController } from "../topic/TopicShiftController.js";
import { HeuristicTopicDetector } from "../topic/TopicDetector.js";

class DemoClient {
  async complete(): Promise<string> {
    return "林澈垂下眼，指尖在杯沿停了停。“嗯，我听着。你刚刚问的那件事，比雨声更难忽略。”";
  }
  async stream(options: { onToken: (token: string) => void }): Promise<string> {
    const text = await this.complete();
    options.onToken(text);
    return text;
  }
}

async function main(): Promise<void> {
  const real = process.env.DEEPSEEK_API_KEY
    ? new DeepSeekClient()
    : (new DemoClient() as unknown as DeepSeekClient);
  const session = new RoleplaySession(
    real,
    new TopicShiftController(new HeuristicTopicDetector())
  );
  const script = [
    "雨下这么久，你怎么还不走？",
    "我们以前是不是在这里有过什么误会？",
    "对了，你刚才提到那枚戒指，我突然想知道它是谁留下的。",
    "所以戒指和那场误会有关吗？",
    "先别说戒指了，聊聊你为什么害怕回家。",
    "你每次提到家，表情都变了。",
    "等等，戒指那件事还没说完。"
  ];

  for (const userMessage of script) {
    const result = await session.send(userMessage, false);
    console.log("\nUSER:", userMessage);
    console.log("DECISION:", result.topic.decision);
    console.log("ACTIVE_TOPIC:", result.topic.activeTopic?.label ?? "none");
    console.log("CANDIDATE_TOPIC:", result.topic.candidateNewTopic?.label ?? "none");
    console.log("P_SWITCH:", result.topic.debug.pSwitch.toFixed(3));
    console.log(
      "AVOID:",
      result.topic.avoidTopics.map((topic) => `${topic.label}:${topic.ttlTurns}`).join(", ") || "none"
    );
    console.log("ASSISTANT:", result.text);
  }
}

main().catch((error) => {
  console.error(error);
  process.exit(1);
});
