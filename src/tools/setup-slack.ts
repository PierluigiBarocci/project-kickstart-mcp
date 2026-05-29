import { z } from 'zod';
import { getEnv } from '../utils/env.js';

interface SlackChannel {
  id: string;
  name: string;
}

interface SlackCreateChannelResponse {
  ok: boolean;
  channel: SlackChannel;
  error?: string;
}

interface SlackBaseResponse {
  ok: boolean;
  error?: string;
}

export const setupSlackSchema = z.object({
  repoName: z
    .string()
    .describe(
      'The name of the repository, used to derive the Slack channel name as "{repoName}-dev". e.g. "app-name-project" → channel "app-name-project-dev".',
    ),
  repositoryUrl: z
    .string()
    .describe('The GitHub repository URL returned by setup_github_repository.'),
  memberIds: z
    .array(z.string())
    .describe(
      'Slack user IDs already resolved and confirmed via resolve_slack_members. e.g. ["U0123ABC", "U0456DEF"]. Never infer these from names directly.',
    ),
});

type SetupSlackInput = z.infer<typeof setupSlackSchema>;

const slackPost = async <T>(
  endpoint: string,
  body: Record<string, unknown>,
): Promise<T> => {
  const token = getEnv('SLACK_BOT_TOKEN');
  const response = await fetch(`https://slack.com/api/${endpoint}`, {
    method: 'POST',
    headers: {
      Authorization: `Bearer ${token}`,
      'Content-Type': 'application/json',
    },
    body: JSON.stringify(body),
  });
  return response.json() as Promise<T>;
};

export const setupSlack = async ({
  repoName,
  repositoryUrl,
  memberIds,
}: SetupSlackInput) => {
  try {
    const channelName = `${repoName}-dev`.toLowerCase();

    // Step 1: Create the channel (recover id if already exists)
    let channelId: string;
    const createResponse = await slackPost<SlackCreateChannelResponse>(
      'conversations.create',
      { name: channelName, is_private: false },
    );

    if (!createResponse.ok) {
      if (createResponse.error === 'name_taken') {
        // Recover existing channel id via conversations.list
        const listResponse = await slackPost<{
          ok: boolean;
          channels: SlackChannel[];
          error?: string;
        }>('conversations.list', { exclude_archived: true, limit: 200 });

        if (!listResponse.ok) {
          throw new Error(`Slack API error: ${listResponse.error}`);
        }

        const existing = listResponse.channels.find(
          (c) => c.name === channelName,
        );
        if (!existing) {
          throw new Error(
            `Channel "${channelName}" already exists but could not be found.`,
          );
        }
        channelId = existing.id;
      } else {
        throw new Error(`Slack API error: ${createResponse.error}`);
      }
    } else {
      channelId = createResponse.channel.id;
    }

    // Step 2: Invite members
    if (memberIds.length > 0) {
      const inviteResponse = await slackPost<SlackBaseResponse>(
        'conversations.invite',
        { channel: channelId, users: memberIds.join(',') },
      );
      if (!inviteResponse.ok && inviteResponse.error !== 'already_in_channel') {
        throw new Error(`Slack invite error: ${inviteResponse.error}`);
      }
    }

    // Step 3: Post welcome message
    const welcomeMessage = [
      `👋 Welcome to *#${channelName}*!`,
      ``,
      `*Repository:* ${repositoryUrl}`,
      `*Team members:* ${memberIds.map((id) => `<@${id}>`).join(', ')}`,
      ``,
      `The GitHub repo is ready. Happy shipping! 🚀`,
    ].join('\n');

    const messageResponse = await slackPost<SlackBaseResponse>(
      'chat.postMessage',
      {
        channel: channelId,
        text: welcomeMessage,
      },
    );

    if (!messageResponse.ok) {
      throw new Error(`Slack message error: ${messageResponse.error}`);
    }

    return {
      channel_name: channelName,
      channel_url: `https://app.slack.com/client/${channelId}`,
    };
  } catch (error) {
    console.error('LOG::  ~  error:', error);
    throw error;
  }
};
