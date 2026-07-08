import "dotenv/config";
import readline from "node:readline/promises";
import { stdin as input, stdout as output } from "node:process";
import { DeepSeekClient } from "./llm/DeepSeekClient.js";
import { RoleplaySession } from "./chat/RoleplaySession.js";
import { defaultRoleCard } from "./chat/PromptBuilder.js";

function printDebug(result: Awaited<ReturnType<RoleplaySession["send"]>>): void {
  console.log(
    JSON.stringify(
      {
        currentTopic: result.topic.activeTopic,
        candidateNewTopic: result.topic.candidateNewTopic,
        decision: result.topic.decision,
        pSwitch: result.topic.debug.pSwitch,
        avoidTopics: result.topic.avoidTopics,
        scoreBreakdown: result.topic.debug.scores
      },
      null,
      2
    )
  );
}

async function main(): Promise<void> {
  let model = process.env.DEEPSEEK_MODEL ?? "deepseek-v4-flash";
  let client: DeepSeekClient;
  try {
    client = new DeepSeekClient({ model });
  } catch (error) {
    console.error(error instanceof Error ? error.message : error);
    process.exit(1);
  }

  const rl = readline.createInterface({ input, output });
  const customName = await rl.question(
    `角色卡默认使用“${defaultRoleCard.name}”。输入新角色名或直接回车：`
  );
  const roleCard = customName.trim()
    ? { ...defaultRoleCard, name: customName.trim() }
    : defaultRoleCard;
  const session = new RoleplaySession(client, undefined, undefined, roleCard);

  console.log(roleCard.opening);
  for (;;) {
    const line = await rl.question("> ");
    const text = line.trim();
    if (!text) continue;
    if (text === "/exit") break;
    if (text === "/debug on") {
      session.debug = true;
      console.log("debug on");
      continue;
    }
    if (text === "/debug off") {
      session.debug = false;
      console.log("debug off");
      continue;
    }
    if (text === "/state") {
      console.log(JSON.stringify(session.state(), null, 2));
      continue;
    }
    if (text === "/avoid") {
      console.log(JSON.stringify(session.avoidTopics, null, 2));
      continue;
    }
    if (text === "/reset") {
      session.reset();
      console.log("session reset");
      continue;
    }
    if (text.startsWith("/model ")) {
      model = text.replace("/model ", "").trim();
      client = new DeepSeekClient({ model });
      session.setClient(client);
      console.log(`model switched to ${model}`);
      continue;
    }
    if (text.startsWith("/temp ")) {
      session.temperature = Number(text.replace("/temp ", "").trim());
      console.log(`temperature = ${session.temperature}`);
      continue;
    }

    const result = await session.send(text, true);
    if (session.debug) printDebug(result);
  }
  rl.close();
}

main().catch((error) => {
  console.error(error);
  process.exit(1);
});
