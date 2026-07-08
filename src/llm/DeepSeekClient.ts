import OpenAI from "openai";
import type { ChatCompletionMessageParam } from "openai/resources/chat/completions";

export interface CompleteOptions {
  messages: ChatCompletionMessageParam[];
  model?: string;
  temperature?: number;
}

export interface StreamOptions extends CompleteOptions {
  onToken: (token: string) => void;
}

export class DeepSeekClient {
  readonly model: string;
  private readonly openai: OpenAI;

  constructor(options: { apiKey?: string; baseURL?: string; model?: string } = {}) {
    const apiKey = options.apiKey ?? process.env.DEEPSEEK_API_KEY;
    if (!apiKey) {
      throw new Error(
        "Missing DEEPSEEK_API_KEY. Run npm run setup:key or set DEEPSEEK_API_KEY before starting chat."
      );
    }
    this.model = options.model ?? process.env.DEEPSEEK_MODEL ?? "deepseek-v4-flash";
    this.openai = new OpenAI({
      apiKey,
      baseURL: options.baseURL ?? "https://api.deepseek.com"
    });
  }

  async complete(options: CompleteOptions): Promise<string> {
    const response = await this.openai.chat.completions.create({
      model: options.model ?? this.model,
      messages: options.messages,
      temperature: options.temperature ?? 0.7,
      stream: false
    });
    return response.choices[0]?.message?.content ?? "";
  }

  async stream(options: StreamOptions): Promise<string> {
    const stream = await this.openai.chat.completions.create({
      model: options.model ?? this.model,
      messages: options.messages,
      temperature: options.temperature ?? 0.7,
      stream: true
    });
    let full = "";
    for await (const chunk of stream) {
      const token = chunk.choices[0]?.delta?.content ?? "";
      if (token) {
        full += token;
        options.onToken(token);
      }
    }
    return full;
  }
}
