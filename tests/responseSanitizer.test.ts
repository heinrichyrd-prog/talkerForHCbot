import { describe, expect, it } from "vitest";
import { sanitizeRoleplayReply } from "../src/chat/responseSanitizer.js";

describe("responseSanitizer", () => {
  it("removes parenthetical stage directions", () => {
    expect(sanitizeRoleplayReply("（低头看杯子）这雨一时半会儿停不了。")).toBe(
      "这雨一时半会儿停不了。"
    );
  });

  it("removes plain short stage directions", () => {
    expect(sanitizeRoleplayReply("手里的咖啡杯停了一下。是，三年前那个下午。")).toBe(
      "是，三年前那个下午。"
    );
  });
});
