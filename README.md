# Talker

一个 TypeScript + Node.js 的 CLI 角色扮演聊天实验框架，用 DeepSeek 的 OpenAI-compatible API 做真实 LLM 回复，并用本地话题控制器处理自然承接、过渡和切换。

## 安装

```bash
npm install
```

## 设置 API key

```bash
npm run setup:key
```

或者：

```bash
cp .env.example .env
```

然后手动填入：

```env
DEEPSEEK_API_KEY=your_api_key_here
DEEPSEEK_MODEL=deepseek-v4-flash
```

## 运行

```bash
npm run chat
npm run demo
npm test
```

切换模型：

```bash
DEEPSEEK_MODEL=deepseek-v4-pro npm run chat
```

Windows PowerShell:

```powershell
$env:DEEPSEEK_MODEL="deepseek-v4-pro"; npm run chat
```

## 核心机制

`LLMTopicDetector` 只负责识别用户是否在延续或切换话题，并输出严格 JSON；如果 JSON 无效，会重试一次，再失败则 fallback 到 `HeuristicTopicDetector`。

`calculateSwitchProbability` 用 novelty、显式换题意图、话题疲劳、当前话题强化和未回答问题依赖计算 `pSwitch`，再 clamp 到配置范围。`TopicShiftController` 根据 `pSwitch`、deterministic RNG 和候选新话题决定 `continue_current`、`soft_bridge`、`switch_to_new` 或 `no_topic_change`。

`avoidTopics` 是短期柔性抑制，不是永久封禁。切换到新话题后，旧话题会临时进入 avoid list；TTL 会逐轮递减，强度会衰减。用户明确带回旧话题时，该 avoid 会被移除。

`PromptBuilder` 把角色卡、近期对话、短记忆和话题控制提示组合成 OpenAI messages。控制提示会提醒模型自然承接，但不会要求角色暴露规则、概率函数或 avoid list。

`DeepSeekClient` 只负责调用 DeepSeek 生成最终角色回复，不直接控制 topic state。

## Demo 验证

`npm run demo` 会自动跑一段多轮脚本：从雨夜、咖啡馆和误会开始，过渡到戒指来源，再切到害怕回家，并在用户重新提起戒指时解除对应 avoid。每轮会打印 user message、topic decision、`pSwitch`、avoidTopics 和 assistant reply。
