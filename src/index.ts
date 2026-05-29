import { McpServer } from '@modelcontextprotocol/sdk/server/mcp.js';
import { StdioServerTransport } from '@modelcontextprotocol/sdk/server/stdio.js';

import {
  fetchGithubMembers,
  resolveGithubMemebersSchema,
} from './tools/fetch-github-members.js';

import {
  setupGithubRepositorySchema,
  setupGithubRepository,
} from './tools/setup-github.js';

import {
  fetchSlackMembersSchema,
  fetchSlackMembers,
} from './tools/fetch-slack-members.js';
import { setupSlack, setupSlackSchema } from './tools/setup-slack.js';

const server = new McpServer({
  name: 'project-kickstart-mcp',
  version: '1.0.0',
  description:
    'MCP server that automates new-project onboarding: GitHub repo from template, team and permissions via a single natural-language command with confirmation.',
});

server.registerTool(
  'resolve_github_members',
  {
    description: `This is the FIRST step of the project onboarding flow. Call this tool as soon as the user provides names and a repo name.
    Fetches all GitHub org members with login, name, and email. Given the requested names, infer the best match for each using semantic reasoning, assign a confidence level (high/medium/low), and present a confirmation table before proceeding, with the following Headers: "Input Name", "GitHub Login", "GitHub Name", "Confidence".
    Use this tool ONLY to resolve people names to GitHub org members. Do not use it for any other purpose.`,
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

server.registerTool(
  'fetch_slack_members',
  {
    description: `This is the THIRD step of the project onboarding flow, called after setup_github_repository completes and the user confirms they want a Slack channel.
    Fetches all Slack members with id, name, and email. Given the requested names, infer the best match for each using semantic reasoning, assign a confidence level (high/medium/low), and present a confirmation table before proceeding, with the following Headers: "Input Name", "Slack Name", "Slack Email", "Confidence".
    Use this tool ONLY to resolve people names to Slack members. Do not use it for any other purpose.`,
    inputSchema: fetchSlackMembersSchema,
  },
  async ({ names }) => {
    const members = await fetchSlackMembers();
    return {
      content: [
        {
          type: 'text',
          text: `The user asked for the following names: ${names.join(', ')}\n
          These are the Slack members in the workspace:\n
          ${members.map((m) => `${m.id} - ${m.name} - ${m.email}`).join('\n')}`,
        },
      ],
    };
  },
);

server.registerTool(
  'setup_slack_channel',
  {
    description: `This tool must not be called in isolation. It is part of the project onboarding flow orchestrated by setup_github_repository. 
    Do not call it directly. It will be called automatically after setup_github_repository.
    Use this tool ONLY after fetch_slack_members has been called and the user has confirmed the member matching. Expects repoName as provided by the user, repositoryUrl as the GitHub repository URL already resolved and confirmed and memberIds as the Slack member IDs already resolved and confirmed. Never infer or guess logins directly from names.
    If any step fails, stop immediately without retrying. Explain to the user what went wrong, which step failed, and list what was already created (channel URL if available) so they can manually roll back.`,
    inputSchema: setupSlackSchema,
  },
  async ({ repoName, repositoryUrl, memberIds }) => {
    const { channel_url, channel_name } = await setupSlack({
      repoName,
      repositoryUrl,
      memberIds,
    });
    return {
      content: [
        {
          type: 'text',
          text: `The channel has been created at ${channel_url}\n
          The members have been added to the channel ${channel_name}`,
        },
      ],
    };
  },
);

server.registerTool(
  'setup_github_repository',
  {
    description: `Use this tool ONLY after resolve_github_members has been called and the user has confirmed the member matching. Expects repoName as provided by the user and teamMemberLogins as the GitHub logins already resolved and confirmed. Never infer or guess logins directly from names.
    After completing the GitHub setup, ask the user: 'Do you also want to create a Slack channel for this project?' Proceed with resolve_slack_members and setup_slack only if the user confirms.
    If any step fails, stop immediately without retrying. Explain to the user what went wrong, which step failed, and list what was already created (repo URL and/or team URL if available) so they can manually roll back.`,
    inputSchema: setupGithubRepositorySchema,
  },
  async ({ repoName, teamMemberLogins }) => {
    const { repository_url, team_url } = await setupGithubRepository({
      repoName,
      teamMemberLogins,
    });
    return {
      content: [
        {
          type: 'text',
          text: `The repository has been created at ${repository_url}\n
          The team has been created at ${team_url}`,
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
