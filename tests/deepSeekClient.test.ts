import { describe, expect, it } from "vitest";
import { DeepSeekClient } from "../src/llm/DeepSeekClient.js";

describe("DeepSeekClient", () => {
  it("throws a clear error without API key", () => {
    const previous = process.env.DEEPSEEK_API_KEY;
    delete process.env.DEEPSEEK_API_KEY;
    expect(() => new DeepSeekClient()).toThrow(/Missing DEEPSEEK_API_KEY/);
    if (previous) process.env.DEEPSEEK_API_KEY = previous;
  });
});
