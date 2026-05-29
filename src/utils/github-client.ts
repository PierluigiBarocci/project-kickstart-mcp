import { Octokit } from '@octokit/core';
import { getEnv } from './env.js';

export const githubClient = new Octokit({
  auth: getEnv('GITHUB_TOKEN'),
});

export const GITHUB_HEADERS = {
  'X-GitHub-Api-Version': '2026-03-10',
};
