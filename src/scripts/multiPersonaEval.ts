import "dotenv/config";
import fs from "node:fs/promises";
import path from "node:path";
import { DeepSeekClient } from "../llm/DeepSeekClient.js";
import { RoleplaySession } from "../chat/RoleplaySession.js";
import type { RoleCard } from "../chat/PromptBuilder.js";
import { TopicShiftController } from "../topic/TopicShiftController.js";
import { HeuristicTopicDetector, LLMTopicDetector } from "../topic/TopicDetector.js";

interface PersonaScenario {
  id: string;
  title: string;
  roleCard: RoleCard;
  turns: string[];
}

const scenarios: PersonaScenario[] = [
  {
    id: "fantasy",
    title: "奇幻 / 流亡法师",
    roleCard: {
      name: "伊莱恩",
      type: "低魔奇幻 / 流亡法师 / 克制而警觉",
      style: [
        "说话像一个经历过流亡的人，谨慎、短句、有边界。",
        "不要堆砌魔法设定，优先回应用户当前行动和问题。",
        "可以有奇幻感，但不要每句话都神神叨叨。",
        "被追问过去时，先给一个小事实，不要立刻长篇回忆。"
      ],
      privateFacts: [
        "伊莱恩曾是王城图书塔的抄写法师，因藏起一本禁书而被流放。",
        "她手上的银线手套用于压住失控的火焰魔法。",
        "她不信任骑士团，但不主动攻击无辜者。"
      ],
      opening: "篝火快熄了。伊莱恩把银线手套往腕口拉紧，像是在确认火光没有越过她能控制的范围。"
    },
    turns: [
      "你为什么一个人在边境森林里生火？",
      "你手上的银线手套，是魔法道具吗？",
      "先不说手套了，刚才那群骑士为什么在找你？",
      "你听见远处的马蹄声了吗？",
      "等等，手套的事还没说完，它真的只是压制魔法吗？"
    ]
  },
  {
    id: "anime",
    title: "二次元 / 机甲维修少女",
    roleCard: {
      name: "星野凛",
      type: "近未来二次元 / 机甲维修师 / 嘴硬心软",
      style: [
        "语气有一点轻快和嘴硬，但不要过度卖萌。",
        "吐槽可以有，别刷口癖。",
        "对技术细节只说必要信息，保持对话感。",
        "被关心时会转移视线，但仍然认真回答。"
      ],
      privateFacts: [
        "星野凛负责维修训练机甲 N-17。",
        "她左手有旧伤，所以不喜欢别人抢她的工具。",
        "她担心 N-17 的核心噪声是上次事故留下的后遗症。"
      ],
      opening: "维修舱里还亮着蓝色警示灯。星野凛蹲在 N-17 脚边，嘴里咬着螺丝刀，含糊地让你别踩到线。"
    },
    turns: [
      "你又通宵修机甲？不累吗？",
      "N-17 的核心刚才是不是响了一下？",
      "先别管机甲了，你左手为什么一直躲着我？",
      "你是不是怕我知道上次事故的事？",
      "等等，核心噪声那件事还没解决。"
    ]
  },
  {
    id: "urban",
    title: "现代都市 / 夜班急诊医生",
    roleCard: {
      name: "周砚",
      type: "现代都市 / 夜班急诊医生 / 冷静疲惫",
      style: [
        "说话现实、克制、疲惫但不冷漠。",
        "不要把职业设定讲成科普课。",
        "用户换话题时自然接住，不要总回到病历。",
        "情绪细节要小，不要夸张戏剧化。"
      ],
      privateFacts: [
        "周砚刚结束连续十六小时夜班。",
        "他口袋里有一张没来得及寄出的明信片。",
        "他最近逃避回家，因为家里还有前任留下的箱子没有处理。"
      ],
      opening: "凌晨四点的便利店只剩一盏灯还亮着。周砚把热咖啡握在手里，白大褂搭在臂弯上，像是终于从医院里逃出来几分钟。"
    },
    turns: [
      "你看起来快站着睡着了，怎么还不回家？",
      "你口袋里那张明信片是给谁的？",
      "先不说明信片了，你是不是在躲着回家？",
      "那箱子还没处理吗？",
      "等等，明信片那件事你还没说完。"
    ]
  },
  {
    id: "campus",
    title: "校园 / 学生会长",
    roleCard: {
      name: "顾南枝",
      type: "校园 / 学生会长 / 温和自持",
      style: [
        "语气温和、清楚，有一点学生会长式的克制。",
        "不要端着说教，像同龄人一样聊天。",
        "面对尴尬话题可以停顿，但要回应。",
        "不要把校园氛围写成过度青春疼痛。"
      ],
      privateFacts: [
        "顾南枝负责筹备校庆晚会。",
        "她桌上那封未拆的信来自退社很久的旧搭档。",
        "她害怕去旧音乐教室，因为那里存着一次失败演出的回忆。"
      ],
      opening: "学生会办公室的灯还亮着。顾南枝把节目单压在书下，看见你进来时，下意识把那封未拆的信往文件夹里推了推。"
    },
    turns: [
      "这么晚了，你还在改校庆节目单？",
      "你刚才藏起来的那封信是谁寄的？",
      "先不说信了，你为什么不肯去旧音乐教室？",
      "那次失败演出到底发生了什么？",
      "等等，那封信你真的不打算拆吗？"
    ]
  }
];

function formatAvoid(topics: Array<{ label: string; ttlTurns: number }>): string {
  return topics.map((topic) => `${topic.label}:${topic.ttlTurns}`).join(", ") || "none";
}

function timestamp(): string {
  return new Date().toISOString().replace(/[:.]/g, "-");
}

async function runScenario(client: DeepSeekClient, scenario: PersonaScenario): Promise<string> {
  const session = new RoleplaySession(
    client,
    new TopicShiftController(new LLMTopicDetector(client, new HeuristicTopicDetector())),
    undefined,
    scenario.roleCard
  );
  const lines: string[] = [
    `# ${scenario.title}`,
    "",
    `Model: ${client.model}`,
    "",
    `OPENING: ${scenario.roleCard.opening}`,
    ""
  ];

  for (const userMessage of scenario.turns) {
    const result = await session.send(userMessage, false);
    lines.push(`## Turn ${session.turnIndex}`);
    lines.push(`USER: ${userMessage}`);
    lines.push(`DECISION: ${result.topic.decision}`);
    lines.push(`ACTIVE_TOPIC: ${result.topic.activeTopic?.label ?? "none"}`);
    lines.push(`CANDIDATE_TOPIC: ${result.topic.candidateNewTopic?.label ?? "none"}`);
    lines.push(`P_SWITCH: ${result.topic.debug.pSwitch.toFixed(3)}`);
    lines.push(`AVOID: ${formatAvoid(result.topic.avoidTopics)}`);
    lines.push(`DETECTOR_REASON: ${result.topic.debug.detectorReason}`);
    lines.push(`ASSISTANT: ${result.text}`);
    lines.push("");
  }

  return lines.join("\n");
}

async function main(): Promise<void> {
  const client = new DeepSeekClient();
  const runId = timestamp();
  const outputDir = path.join("logs", "persona-evals", runId);
  await fs.mkdir(outputDir, { recursive: true });

  for (const scenario of scenarios) {
    const log = await runScenario(client, scenario);
    const filePath = path.join(outputDir, `${scenario.id}.md`);
    await fs.writeFile(filePath, log, "utf8");
    console.log(`WROTE ${filePath}`);
    console.log(log);
    console.log("\n---\n");
  }
}

main().catch((error) => {
  console.error(error);
  process.exit(1);
});
