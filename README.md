# agent-tools

Expose your app's capabilities as tools an AI agent can discover and call —
instead of making the agent click buttons and guess at the DOM.

```
Traditional UI flow:   User → Form → Component → Service → API
Agentic flow:           AI Agent → Tool → Service → API
```

Same business capability. Different consumer. `agent-tools` is the thin,
framework-agnostic layer that makes your existing services callable by both.

## Why

Frameworks like Angular, React, and Vue were built for one kind of user:
a human clicking things. As AI agents (via [MCP](https://modelcontextprotocol.io)
and the emerging [WebMCP](https://github.com/webmachinelearning/webmcp) proposal)
start acting as users of web apps too, apps need a clean way to say
*"here's what you're allowed to do"* — with proper permission boundaries,
not screen-scraping.

## Packages

| Package | Use in |
|---|---|
| `@agent-tools/core` | Any JS/TS project — the registry itself, zero dependencies |
| `@agent-tools/angular` | Angular — a `@AgentTool()` decorator for service methods |
| `@agent-tools/react` | React — a `useAgentTool()` hook |

More adapters (Vue, Svelte, vanilla) are just as thin — PRs welcome.

## Quick start (core concept)

```ts
import { AgentToolRegistry } from '@agent-tools/core';

const registry = new AgentToolRegistry();

registry.register({
  name: 'searchProducts',
  description: 'Search the product catalog by keyword',
  inputSchema: {
    type: 'object',
    properties: { query: { type: 'string' } },
    required: ['query'],
  },
  permission: 'read', // 'write' tools require confirmation, see below
  handler: ({ query }) => productService.search(query),
});

// Hand this straight to the Anthropic Messages API `tools` param
const tools = registry.toAnthropicTools();
```

Writes (anything that mutates state, sends, or deletes) go through a
confirm handler you control — so an agent can never silently take
destructive actions:

```ts
registry.setConfirmHandler((tool, input) => {
  return showConfirmDialog(`Allow agent to run "${tool.name}"?`, input);
});
```

## Angular usage

```ts
import { AgentTool, registerAgentTools } from '@agent-tools/angular';
import { defaultRegistry } from '@agent-tools/core';

@Injectable({ providedIn: 'root' })
export class ProductService {
  constructor() {
    registerAgentTools(this, defaultRegistry);
  }

  @AgentTool({
    name: 'searchProducts',
    description: 'Search the product catalog by keyword',
    inputSchema: {
      type: 'object',
      properties: { query: { type: 'string' } },
      required: ['query'],
    },
    permission: 'read',
  })
  searchProducts(input: { query: string }) {
    return this.products.filter(p => p.name.includes(input.query));
  }
}
```

## React usage

```tsx
import { useAgentTool } from '@agent-tools/react';
import { defaultRegistry } from '@agent-tools/core';

function ProductSearch() {
  useAgentTool(defaultRegistry, {
    name: 'searchProducts',
    description: 'Search the product catalog by keyword',
    inputSchema: {
      type: 'object',
      properties: { query: { type: 'string' } },
      required: ['query'],
    },
    permission: 'read',
    handler: ({ query }) => search(query),
  });

  // ...
}
```

## Demo

`demo/demo.mjs` registers two tools (one read, one write) and runs a real
agent loop against the Claude API — the agent searches the catalog, decides
whether to file a support ticket, and the write action goes through the
confirm handler before running.

```bash
cd demo
npm install
export ANTHROPIC_API_KEY=sk-ant-...
node demo.mjs
```

## Status

Early / v0.1 — the registry API is stable, adapters are minimal on purpose.
WebMCP itself is still an evolving proposal; this library gives you a
consistent internal pattern today that will map cleanly onto WebMCP (or a
local MCP server bridge) as the spec matures.

## License

MIT
