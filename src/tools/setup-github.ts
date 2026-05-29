import { z } from 'zod';
import { GITHUB_HEADERS, githubClient } from '../utils/github-client.js';
import { getEnv } from '../utils/env.js';

interface GitHubOwner {
  login: string;
  id: number;
  node_id: string;
  avatar_url: string;
  gravatar_id: string;
  url: string;
  html_url: string;
  type: 'User' | 'Organization' | 'Bot';
  user_view_type: 'public' | 'private';
  site_admin: boolean;
}

interface GitHubRepoPermissions {
  admin: boolean;
  maintain: boolean;
  push: boolean;
  triage: boolean;
  pull: boolean;
}

interface GitHubRefObject {
  sha: string;
  type: 'commit' | 'tag' | 'tree';
  url: string;
}

export interface GitHubRef {
  ref: string;
  node_id: string;
  url: string;
  object: GitHubRefObject;
}

export interface GitHubTeam {
  id: number;
  node_id: string;
  name: string;
  slug: string;
  description: string | null;
  privacy: 'closed' | 'secret' | 'open';
  url: string;
  html_url: string;
  members_url: string;
  repositories_url: string;
  permissions: GitHubRepoPermissions;
  created_at: string;
}

export interface GitHubRepository {
  id: number;
  node_id: string;
  name: string;
  full_name: string;
  private: boolean;
  owner: GitHubOwner;
  organization: GitHubOwner;
  html_url: string;
  description: string | null;
  fork: boolean;
  url: string;
  git_url: string;
  ssh_url: string;
  clone_url: string;
  homepage: string | null;
  size: number;
  default_branch: string;
  visibility: 'public' | 'private' | 'internal';
  topics: string[];
  permissions: GitHubRepoPermissions;
  archived: boolean;
  disabled: boolean;
  is_template: boolean;
  has_issues: boolean;
  has_projects: boolean;
  has_wiki: boolean;
  has_pages: boolean;
  has_discussions: boolean;
  forks_count: number;
  stargazers_count: number;
  watchers_count: number;
  open_issues_count: number;
  allow_forking: boolean;
  created_at: string;
  updated_at: string;
  pushed_at: string;
}

export const setupGithubRepositorySchema = z.object({
  repoName: z
    .string()
    .describe(
      'The slugified name of the repository to create, as provided by the user. e.g. "app-name-project"',
    ),
  teamMemberLogins: z
    .array(z.string())
    .describe(
      'GitHub login usernames already resolved and confirmed via resolve_github_members. e.g. ["JohnDoe", "janes"]. Never infer these from names directly.',
    ),
});

type SetupGithubRepositoryInput = z.infer<typeof setupGithubRepositorySchema>;

export const setupGithubRepository = async ({
  repoName,
  teamMemberLogins,
}: SetupGithubRepositoryInput) => {
  try {
    const templateOwner = getEnv('GITHUB_ORG');
    const templateRepo = getEnv('GITHUB_TEMPLATE_REPO');

    // Step 1: Create the repository
    const { data: repository } = (await githubClient.request(
      `POST /repos/${templateOwner}/${templateRepo}/generate`,
      {
        owner: getEnv('GITHUB_ORG'),
        name: repoName,
        include_all_branches: false,
        private: true,
        headers: GITHUB_HEADERS,
      },
    )) as { data: GitHubRepository };

    // Step 2: Create the develop branch
    // a. Poll until the repo is initialized (template copy is async)
    const MAX_ATTEMPTS = 10;
    const DELAY_MS = 2000;
    let mainSha: GitHubRef | null = null;
    for (let attempt = 0; attempt < MAX_ATTEMPTS; attempt++) {
      try {
        const { data } = (await githubClient.request(
          `GET /repos/${templateOwner}/${repoName}/git/ref/heads/main`,
          { headers: GITHUB_HEADERS },
        )) as { data: GitHubRef };
        mainSha = data;
        break;
      } catch (err: unknown) {
        if (
          err instanceof Error &&
          'status' in err &&
          err.status === 409 &&
          attempt < MAX_ATTEMPTS - 1
        ) {
          await new Promise((resolve) => setTimeout(resolve, DELAY_MS));
        } else {
          throw err;
        }
      }
    }
    if (!mainSha)
      throw new Error('Repository not initialized after maximum attempts');

    // b. Create the develop branch
    await githubClient.request(
      `POST /repos/${templateOwner}/${repoName}/git/refs`,
      {
        ref: 'refs/heads/develop',
        sha: mainSha.object.sha,
        headers: GITHUB_HEADERS,
      },
    );

    // Step 3: Set develop as the default branch
    await githubClient.request(`PATCH /repos/${templateOwner}/${repoName}`, {
      default_branch: 'develop',
      headers: GITHUB_HEADERS,
    });

    // Step 4: Create the team
    const { data: team } = (await githubClient.request(
      `POST /orgs/${templateOwner}/teams`,
      {
        name: repoName,
        privacy: 'closed',
        headers: GITHUB_HEADERS,
      },
    )) as { data: GitHubTeam };

    // Step 5: Add the team members
    teamMemberLogins.forEach(async (teamMemberLogin) => {
      try {
        await githubClient.request(
          `PUT /orgs/${templateOwner}/teams/${repoName}/memberships/${teamMemberLogin}`,
          {
            role: 'member',
            headers: GITHUB_HEADERS,
          },
        );
      } catch (error) {
        console.error('LOG::  ~ error:', error);
        throw error;
      }
    });

    // Step 6: Add the team to the repository
    await githubClient.request(
      `PUT /orgs/${templateOwner}/teams/${repoName}/repos/${templateOwner}/${repoName}`,
      {
        permission: 'push',
        headers: GITHUB_HEADERS,
      },
    );

    return {
      team_url: team.html_url,
      repository_url: repository.html_url,
    };
  } catch (error) {
    console.error('LOG::  ~ error:', error);
    throw error;
  }
};
