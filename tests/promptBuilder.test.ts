import { describe, expect, it } from "vitest";
import { PromptBuilder, defaultRoleCard } from "../src/chat/PromptBuilder.js";

describe("PromptBuilder", () => {
  it("does not expose debug information", () => {
    const messages = new PromptBuilder().build({
      roleCard: defaultRoleCard,
      promptHints: ["当前优先回应用户刚引入的话题。"],
      history: [],
      userMessage: "聊聊戒指"
    });
    expect(JSON.stringify(messages)).not.toContain("scoreBreakdown");
    expect(JSON.stringify(messages)).not.toContain("pSwitch");
  });
});
