// Demo: an AI agent (Claude) discovers tools exposed by "app code" and calls them.
//
// This simulates what @agent-tools/angular does for real Angular services:
// the same registry, same tool shape — just plain functions here so the demo
// runs standalone with no framework/build step.
//
// Run:
//   1. cd demo && npm install
//   2. export ANTHROPIC_API_KEY=sk-ant-...
//   3. node demo.mjs

import Anthropic from "@anthropic-ai/sdk";
import { AgentToolRegistry } from "../packages/core/dist/index.js";
import readline from "node:readline/promises";
import { stdin, stdout } from "node:process";
const registry = new AgentToolRegistry();

// --- Pretend this is an Angular ProductService and SupportService ---

const catalog = [
  { sku: "SKU-1", name: "Wireless Mouse", price: 25 },
  { sku: "SKU-2", name: "Mechanical Keyboard", price: 89 },
  { sku: "SKU-3", name: "USB-C Hub", price: 39 },
];

registry.register({
  name: "searchProducts",
  description: "Search the product catalog by keyword in the product name.",
  inputSchema: {
    type: "object",
    properties: { query: { type: "string", description: "Keyword to search for" } },
    required: ["query"],
  },
  permission: "read", // read tools run immediately, no confirmation needed
  handler: ({ query }) => catalog.filter((p) => p.name.toLowerCase().includes(query.toLowerCase())),
});

registry.register({
  name: "createSupportTicket",
  description: "File a support ticket on behalf of the user.",
  inputSchema: {
    type: "object",
    properties: {
      subject: { type: "string" },
      details: { type: "string" },
    },
    required: ["subject", "details"],
  },
  permission: "write", // write tools go through the confirm handler below
  handler: ({ subject, details }) => {
    const id = `TICKET-${Math.floor(Math.random() * 10000)}`;
    console.log(`   [app] ticket created: ${id} — "${subject}"`);
    return { ticketId: id, status: "open" };
  },
});

// A human-in-the-loop gate for anything that mutates state.
// In a real app this could pop a confirmation dialog in the UI.
registry.setConfirmHandler(async (tool, input) => {
  const rl = readline.createInterface({ input: stdin, output: stdout });
  console.log(`\n   [confirm] agent wants to run "${tool.name}" with:`, input);
  const answer = await rl.question("   Allow this? (y/n) ");
  rl.close();
  return answer.trim().toLowerCase() === "y";
});

// --- Agent loop: give Claude the tool list, let it call them ---

async function main() {
  if (!process.env.ANTHROPIC_API_KEY) {
    console.log("Set ANTHROPIC_API_KEY to run this demo against the real Claude API.");
    console.log("Tool list that would be sent to the agent:\n", JSON.stringify(registry.toAnthropicTools(), null, 2));
    return;
  }

  const client = new Anthropic();
  const tools = registry.toAnthropicTools();

  let messages = [
    {
      role: "user",
      content: "Find me a keyboard, and if it's over $50, file a support ticket asking for a discount code.",
    },
  ];

  console.log(`\nUser: ${messages[0].content}\n`);

  while (true) {
    const response = await client.messages.create({
      model: "claude-sonnet-4-6",
      max_tokens: 1000,
      tools,
      messages,
    });

    const toolUses = response.content.filter((b) => b.type === "tool_use");
    const text = response.content.filter((b) => b.type === "text").map((b) => b.text).join("\n");
    if (text) console.log(`Agent: ${text}\n`);

    if (toolUses.length === 0) break; // agent is done

    messages.push({ role: "assistant", content: response.content });

    const toolResults = [];
    for (const toolUse of toolUses) {
      console.log(`   [agent] calling ${toolUse.name}(${JSON.stringify(toolUse.input)})`);
      const result = await registry.call(toolUse.name, toolUse.input);
      toolResults.push({
        type: "tool_result",
        tool_use_id: toolUse.id,
        content: JSON.stringify(result.ok ? result.result : { error: result.error }),
      });
    }
    messages.push({ role: "user", content: toolResults });
  }
}

main().catch(console.error);
