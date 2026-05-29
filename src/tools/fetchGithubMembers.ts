import { getEnv } from '../utils/env.js';
import { githubClient } from '../utils/github-client.js';
import { z } from 'zod';

export interface GitHubMember {
  login: string;
  id: number;
  node_id: string;
  avatar_url: string;
  gravatar_id: string;
  url: string;
  html_url: string;
  followers_url: string;
  following_url: string;
  gists_url: string;
  starred_url: string;
  subscriptions_url: string;
  organizations_url: string;
  repos_url: string;
  events_url: string;
  received_events_url: string;
  type: 'User' | 'Organization' | 'Bot';
  user_view_type: 'public' | 'private';
  site_admin: boolean;
}

export interface GitHubUser extends GitHubMember {
  name: string | null;
  company: string | null;
  blog: string | null;
  location: string | null;
  email: string | null;
  hireable: boolean | null;
  bio: string | null;
  twitter_username: string | null;
  public_repos: number;
  public_gists: number;
  followers: number;
  following: number;
  created_at: string;
  updated_at: string;
}

export interface LiteGitHubMember {
  id: number;
  login: string;
  name: string | null;
  email: string | null;
}

export const resolveGithubMemebersSchema = z.object({
  names: z
    .array(z.string())
    .describe(
      'The names of the all the people that will work on the project. e.g. "John Doe", "Jane Smith"',
    ),
});

export const fetchGithubMembers = async (): Promise<LiteGitHubMember[]> => {
  try {
    const org = getEnv('GITHUB_ORG');
    const { data: members } = (await githubClient.request(
      `GET /orgs/${org}/members`,
      {
        org: 'ORG',
        headers: {
          'X-GitHub-Api-Version': '2026-03-10',
        },
      },
    )) as { data: GitHubMember[] };
    const users: LiteGitHubMember[] = [];
    await Promise.all(
      members.map(async (member) => {
        const memberUrl = member.url;
        const { data: user } = (await githubClient.request(
          `GET ${memberUrl}`,
        )) as { data: GitHubUser };
        users.push({
          id: member.id,
          login: member.login,
          name: user.name,
          email: user.email,
        });
      }),
    );
    return users;
  } catch (error) {
    console.error('LOG::  ~ error:', error);
    return [];
  }
};
