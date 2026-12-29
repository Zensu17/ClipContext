import { McpServer } from "@modelcontextprotocol/sdk/server/mcp.js";
import { StdioServerTransport } from "@modelcontextprotocol/sdk/server/stdio.js";
import { z } from "zod";
import {
  formatClipMarkdown,
  openReadOnlyDb,
  queryGetClip,
  queryListClips,
  querySearchClips,
  resolveDbPath,
} from "./db.js";

const server = new McpServer({
  name: "clipcontext",
  version: "0.1.0",
});

function withDb<T>(fn: (db: ReturnType<typeof openReadOnlyDb>) => T): T {
  const dbPath = resolveDbPath();
  const db = openReadOnlyDb(dbPath);
  try {
    return fn(db);
  } finally {
    db.close();
  }
}

server.tool(
  "list_clips",
  "List saved ClipContext recordings with metadata, tags, durations, and transcript status.",
  {
    limit: z.number().int().min(1).max(200).optional(),
    tag: z.string().optional(),
  },
  async ({ limit, tag }) => {
    try {
      const clips = withDb((db) => queryListClips(db, limit ?? 25, tag));
      return {
        content: [{ type: "text", text: JSON.stringify(clips, null, 2) }],
      };
    } catch (err) {
      return {
        isError: true,
        content: [{ type: "text", text: String(err) }],
      };
    }
  },
);

server.tool(
  "search_clips",
  "Search ClipContext recordings across titles, notes, tags, and transcripts using SQLite FTS5.",
  {
    query: z.string().min(1),
    limit: z.number().int().min(1).max(200).optional(),
  },
  async ({ query, limit }) => {
    try {
      const matches = withDb((db) => querySearchClips(db, query, limit ?? 20));
      return {
        content: [{ type: "text", text: JSON.stringify(matches, null, 2) }],
      };
    } catch (err) {
      return {
        isError: true,
        content: [{ type: "text", text: String(err) }],
      };
    }
  },
);

server.tool(
  "get_clip_transcript",
  "Return metadata, notes, file path, and timestamped transcript segments for a ClipContext recording.",
  {
    clip_id: z.string().min(1),
  },
  async ({ clip_id }) => {
    try {
      const clip = withDb((db) => queryGetClip(db, clip_id));
      if (!clip) {
        return {
          isError: true,
          content: [{ type: "text", text: `Clip not found: ${clip_id}` }],
        };
      }
      return {
        content: [{ type: "text", text: JSON.stringify(clip, null, 2) }],
      };
    } catch (err) {
      return {
        isError: true,
        content: [{ type: "text", text: String(err) }],
      };
    }
  },
);

server.tool(
  "get_clip_markdown",
  "Return the Markdown context note (frontmatter, notes, and timestamped transcript) for a ClipContext recording.",
  {
    clip_id: z.string().min(1),
  },
  async ({ clip_id }) => {
    try {
      const clip = withDb((db) => queryGetClip(db, clip_id));
      if (!clip) {
        return {
          isError: true,
          content: [{ type: "text", text: `Clip not found: ${clip_id}` }],
        };
      }
      return {
        content: [{ type: "text", text: formatClipMarkdown(clip) }],
      };
    } catch (err) {
      return {
        isError: true,
        content: [{ type: "text", text: String(err) }],
      };
    }
  },
);

async function main() {
  const transport = new StdioServerTransport();
  await server.connect(transport);
}

main().catch((err) => {
  console.error("ClipContext MCP server error:", err);
  process.exit(1);
});
