import fs from "node:fs";
import readline from "node:readline/promises";
import { stdin as input, stdout as output } from "node:process";

async function main(): Promise<void> {
  console.log("请输入 DeepSeek API key。若终端不支持隐藏输入，请不要录屏或分享终端。");
  const rl = readline.createInterface({ input, output });
  const key = (await rl.question("DEEPSEEK_API_KEY: ")).trim();
  const save = (await rl.question("保存到本地 .env 吗？(y/N) ")).trim().toLowerCase();
  if (save === "y" || save === "yes") {
    const env = `DEEPSEEK_API_KEY=${key}\nDEEPSEEK_MODEL=deepseek-v4-flash\n`;
    fs.writeFileSync(".env", env, "utf8");
    const gitignore = fs.existsSync(".gitignore") ? fs.readFileSync(".gitignore", "utf8") : "";
    if (!gitignore.split(/\r?\n/).includes(".env")) {
      fs.appendFileSync(".gitignore", `${gitignore.endsWith("\n") ? "" : "\n"}.env\n`);
    }
    console.log(".env 已写入，.gitignore 已包含 .env。");
  } else {
    console.log("可临时这样运行：");
    console.log("macOS/Linux: DEEPSEEK_API_KEY=sk-xxx npm run chat");
    console.log('Windows PowerShell: $env:DEEPSEEK_API_KEY="sk-xxx"; npm run chat');
  }
  rl.close();
}

main().catch((error) => {
  console.error(error);
  process.exit(1);
});
