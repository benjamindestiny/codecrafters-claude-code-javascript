import OpenAI from "openai";
import { readFileSync, writeFileSync, unlinkSync } from "fs";
import { execSync } from "child_process";

async function main() {
  const [, , flag, prompt] = process.argv;
  const apiKey = process.env.OPENROUTER_API_KEY;
  const baseURL =
    process.env.OPENROUTER_BASE_URL ?? "https://openrouter.ai/api/v1";

  if (!apiKey) {
    throw new Error("OPENROUTER_API_KEY is not set");
  }
  if (flag !== "-p" || !prompt) {
    throw new Error("error: -p flag is required");
  }

  const client = new OpenAI({
    apiKey: apiKey,
    baseURL: baseURL,
  });

  const messages = [{ role: "user", content: prompt }];

  while (true) {
    const response = await client.chat.completions.create({
      model: "anthropic/claude-haiku-4.5",
      messages: messages,
      tools: [
        {
          type: "function",
          function: {
            name: "Read",
            description: "Read and return the contents of a file",
            parameters: {
              type: "object",
              properties: {
                file_path: {
                  type: "string",
                  description: "The path to the file to read",
                },
              },
              required: ["file_path"],
            },
          },
        },
        {
          type: "function",
          function: {
            name: "Write",
            description: "Write content to a file",
            parameters: {
              type: "object",
              properties: {
                file_path: {
                  type: "string",
                  description: "The path to the file to write",
                },
                content: {
                  type: "string",
                  description: "The content to write to the file",
                },
              },
              required: ["file_path", "content"],
            },
          },
        },
        {
          type: "function",
          function: {
            name: "Bash",
            description: "Execute a bash command and return the output",
            parameters: {
              type: "object",
              properties: {
                command: {
                  type: "string",
                  description: "The bash command to execute",
                },
              },
              required: ["command"],
            },
          },
        },
      ],
    });

    if (!response.choices || response.choices.length === 0) {
      throw new Error("no choices in response");
    }

    const message = response.choices[0].message;
    messages.push(message);

    // You can use print statements as follows for debugging, they'll be visible when running tests.
    console.error("Logs from your program will appear here!");

    if (!message.tool_calls) {
      console.log(message.content);
      break;
    }

    for (const tool_call of message.tool_calls) {
      const args = JSON.parse(tool_call.function.arguments);
      let result;

      if (tool_call.function.name === "Read") {
        result = readFileSync(args.file_path, "utf-8");
      } else if (tool_call.function.name === "Write") {
        writeFileSync(args.file_path, args.content);
        result = `File written successfully: ${args.file_path}`;
      } else if (tool_call.function.name === "Bash") {
        result = execSync(args.command, { encoding: "utf-8" });
      }

      messages.push({
        role: "tool",
        tool_call_id: tool_call.id,
        content: result,
      });
    }
  }
}

main();