import { useEffect, useRef } from "react";
import type { JSONSchema, Permission, AgentToolRegistry } from "@agent-tools/core";

export interface UseAgentToolOptions<TInput, TOutput> {
  name: string;
  description: string;
  inputSchema: JSONSchema;
  permission: Permission;
  handler: (input: TInput) => Promise<TOutput> | TOutput;
}

/**
 * Registers a tool for the lifetime of the component that calls this hook,
 * and automatically unregisters it on unmount.
 *
 * @example
 * useAgentTool(registry, {
 *   name: 'addToCart',
 *   description: 'Add an item to the shopping cart',
 *   inputSchema: { type: 'object', properties: { sku: { type: 'string' } }, required: ['sku'] },
 *   permission: 'write',
 *   handler: (input) => addItem(input.sku),
 * });
 */
export function useAgentTool<TInput, TOutput>(
  registry: AgentToolRegistry,
  options: UseAgentToolOptions<TInput, TOutput>
): void {
  // Keep the latest handler in a ref so re-renders don't need to re-register.
  const handlerRef = useRef(options.handler);
  handlerRef.current = options.handler;

  useEffect(() => {
    registry.register({
      name: options.name,
      description: options.description,
      inputSchema: options.inputSchema,
      permission: options.permission,
      handler: (input: TInput) => handlerRef.current(input),
    });

    return () => registry.unregister(options.name);
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [registry, options.name]);
}
