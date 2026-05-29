import { z } from 'zod';
import { getEnv } from '../utils/env.js';

export const fetchSlackMembersSchema = z.object({
  names: z
    .array(z.string())
    .describe(
      'The names of the all the people that will work on the project. e.g. "John Doe", "Jane Smith"',
    ),
});

export interface SlackMemberProfile {
  real_name: string;
  display_name: string;
  email?: string;
}

export interface SlackMember {
  id: string;
  name: string;
  real_name: string;
  deleted: boolean;
  is_bot: boolean;
  profile: SlackMemberProfile;
}

export interface LiteSlackMember {
  id: string;
  name: string;
  email: string | null;
}

interface SlackUsersListResponse {
  ok: boolean;
  members: SlackMember[];
  response_metadata?: {
    next_cursor: string;
  };
  error?: string;
}

export const fetchSlackMembers = async (): Promise<LiteSlackMember[]> => {
  try {
    const token = getEnv('SLACK_BOT_TOKEN');
    const members: SlackMember[] = [];
    let nextCursor: string | undefined;

    do {
      const params = new URLSearchParams({ limit: '200' });
      if (nextCursor) params.set('cursor', nextCursor);

      const response = await fetch(
        `https://slack.com/api/users.list?${params.toString()}`,
        {
          headers: {
            Authorization: `Bearer ${token}`,
            'Content-Type': 'application/json',
          },
        },
      );

      const data = (await response.json()) as SlackUsersListResponse;

      if (!data.ok) {
        throw new Error(`Slack API error: ${data.error}`);
      }

      members.push(...data.members);
      nextCursor = data.response_metadata?.next_cursor || undefined;
    } while (nextCursor);

    return members
      .filter((m) => !m.deleted && !m.is_bot)
      .map((m) => ({
        id: m.id,
        name: m.profile.real_name || m.name,
        email: m.profile.email ?? null,
      }));
  } catch (error) {
    console.error('LOG::  ~ error:', error);
    return [];
  }
};
