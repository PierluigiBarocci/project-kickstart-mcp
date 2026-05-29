import { McpServer } from '@modelcontextprotocol/sdk/server/mcp.js';
import { StdioServerTransport } from '@modelcontextprotocol/sdk/server/stdio.js';
import {
  fetchGithubMembers,
  resolveGithubMemebersSchema,
} from './tools/fetchGithubMembers.js';

const server = new McpServer({
  name: 'project-kickstart-mcp',
  version: '1.0.0',
  description:
    'MCP server that automates new-project onboarding: GitHub repo from template, team and permissions via a single natural-language command with confirmation.',
});

server.registerTool(
  'resolve_github_members',
  {
    description: `Fetches all GitHub org members with login, name, and email. Given the requested names, infer the best match for each using semantic reasoning, assign a confidence level (high/medium/low), and present a confirmation table before proceeding.`,
    inputSchema: resolveGithubMemebersSchema,
  },
  async ({ names }) => {
    const members = await fetchGithubMembers();
    return {
      content: [
        {
          type: 'text',
          text: `The user asked for the following names: ${names.join(', ')}\n
          These are the GitHub members in the organization:\n
          ${members.map((m) => `${m.login} - ${m.name} - ${m.email}`).join('\n')}`,
        },
      ],
    };
  },
);

// Start the server
async function main() {
  const transport = new StdioServerTransport();
  await server.connect(transport);
  console.error('Project Kickstart MCP Server running on stdio');
}

main().catch((error) => {
  console.error('Fatal error in main():', error);
  process.exit(1);
});
