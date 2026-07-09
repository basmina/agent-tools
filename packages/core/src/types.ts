/**
 * A JSON-Schema-ish description of a tool's input.
 * Kept intentionally minimal (no zod dependency) so this package has zero deps.
 */
export interface JSONSchema {
  type: "object";
  properties: Record<string, { type: string; description?: string; enum?: unknown[] }>;
  required?: string[];
}

export type Permission = "read" | "write";

export interface ToolDefinition<TInput = any, TOutput = any> {
  /** Unique tool name, e.g. "searchProducts" */
  name: string;
  /** Human/LLM readable description of what this tool does */
  description: string;
  /** Input schema so an agent knows what arguments to pass */
  inputSchema: JSONSchema;
  /**
   * "read" tools run immediately when called.
   * "write" tools mutate state / send / delete — they require confirmation
   * via the registry's confirmHandler before running.
   */
  permission: Permission;
  /** The actual function that performs the action */
  handler: (input: TInput) => Promise<TOutput> | TOutput;
}

export type ConfirmHandler = (tool: ToolDefinition, input: unknown) => Promise<boolean> | boolean;

export interface ToolCallResult {
  toolName: string;
  ok: boolean;
  result?: unknown;
  error?: string;
}
