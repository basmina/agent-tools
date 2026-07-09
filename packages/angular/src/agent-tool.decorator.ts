import type { JSONSchema, Permission } from "@agent-tools/core";

export interface AgentToolOptions {
  name: string;
  description: string;
  inputSchema: JSONSchema;
  permission: Permission;
}

const AGENT_TOOL_METADATA = Symbol("agentToolMetadata");

interface AgentToolMeta extends AgentToolOptions {
  methodName: string;
}

/**
 * Method decorator: marks an Angular service method as an agent-callable tool.
 *
 * @example
 * class ProductService {
 *   @AgentTool({
 *     name: 'searchProducts',
 *     description: 'Search the product catalog by keyword',
 *     inputSchema: { type: 'object', properties: { query: { type: 'string' } }, required: ['query'] },
 *     permission: 'read',
 *   })
 *   searchProducts(input: { query: string }) { ... }
 * }
 *
 * Metadata is collected on the prototype. Call `registerAgentTools(this, registry)`
 * once per instance (e.g. in the constructor) to actually add it to the registry
 * with `this` correctly bound.
 */
export function AgentTool(options: AgentToolOptions) {
  return function (target: any, propertyKey: string) {
    const existing: AgentToolMeta[] = target[AGENT_TOOL_METADATA] ?? [];
    existing.push({ ...options, methodName: propertyKey });
    target[AGENT_TOOL_METADATA] = existing;
  };
}

/**
 * Reads any @AgentTool-decorated methods on `instance` and registers them,
 * bound to that instance, on the given registry.
 */
export function registerAgentTools(instance: any, registry: { register: (t: any) => void }): void {
  const proto = Object.getPrototypeOf(instance);
  const metas: AgentToolMeta[] = proto?.[AGENT_TOOL_METADATA] ?? [];
  for (const meta of metas) {
    registry.register({
      name: meta.name,
      description: meta.description,
      inputSchema: meta.inputSchema,
      permission: meta.permission,
      handler: instance[meta.methodName].bind(instance),
    });
  }
}
