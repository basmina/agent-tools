import type { ToolDefinition, ConfirmHandler, ToolCallResult } from "./types.js";

/**
 * AgentToolRegistry is the framework-agnostic core.
 * Angular / React / Vue / vanilla adapters all just call methods on an
 * instance of this class under the hood.
 */
export class AgentToolRegistry {
  private tools = new Map<string, ToolDefinition>();
  private confirmHandler: ConfirmHandler = async () => false; // safe default: deny writes

  /** Register a capability so agents can discover and call it. */
  register(tool: ToolDefinition): void {
    if (this.tools.has(tool.name)) {
      throw new Error(`Tool "${tool.name}" is already registered.`);
    }
    this.tools.set(tool.name, tool);
  }

  /** Remove a tool (e.g. when an Angular component/service is destroyed). */
  unregister(name: string): void {
    this.tools.delete(name);
  }

  /** Set the function that decides whether a "write" tool is allowed to run. */
  setConfirmHandler(handler: ConfirmHandler): void {
    this.confirmHandler = handler;
  }

  /** List every tool currently exposed, in a shape agents/LLMs can consume. */
  list(): Array<{ name: string; description: string; input_schema: ToolDefinition["inputSchema"] }> {
    return Array.from(this.tools.values()).map((t) => ({
      name: t.name,
      description: t.description,
      input_schema: t.inputSchema,
    }));
  }

  /** Get the exact same list formatted for the Anthropic Messages API `tools` param. */
  toAnthropicTools() {
    return this.list();
  }

  /**
   * Invoke a tool by name. "read" tools run immediately.
   * "write" tools go through the confirm handler first (e.g. a human-in-the-loop
   * approval dialog), so an agent can never silently mutate state.
   */
  async call(name: string, input: unknown): Promise<ToolCallResult> {
    const tool = this.tools.get(name);
    if (!tool) {
      return { toolName: name, ok: false, error: `Unknown tool "${name}"` };
    }

    if (tool.permission === "write") {
      const allowed = await this.confirmHandler(tool, input);
      if (!allowed) {
        return { toolName: name, ok: false, error: "Blocked: write action was not confirmed." };
      }
    }

    try {
      const result = await tool.handler(input);
      return { toolName: name, ok: true, result };
    } catch (err) {
      return { toolName: name, ok: false, error: err instanceof Error ? err.message : String(err) };
    }
  }
}

/** A default shared registry, convenient for small apps / the demo. */
export const defaultRegistry = new AgentToolRegistry();
