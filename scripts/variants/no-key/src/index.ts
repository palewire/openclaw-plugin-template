import { defineToolPlugin } from "openclaw/plugin-sdk/tool-plugin";
import { Type } from "typebox";
import { ExampleClient } from "./example-client.js";

const client = new ExampleClient();

export default defineToolPlugin({
    id: "example-plugin",
    name: "Example Plugin",
    description: "A template plugin with one read-only tool. Replace this text.",
    // contracts.tools lets OpenClaw load the plugin only when one of its tools is needed.
    activation: { onStartup: false },
    tools: (tool) => [
        tool({
            name: "example_lookup",
            label: "Example lookup",
            description: "Look up one item by ID. Read-only.",
            parameters: Type.Object(
                { id: Type.String({ description: "The item ID." }) },
                { additionalProperties: false },
            ),
            execute: async (params, _config, context) => client.lookup(params.id, context.signal),
        }),
    ],
});
