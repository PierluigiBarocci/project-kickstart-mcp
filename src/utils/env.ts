import 'dotenv/config';

export const env = {
  githubToken: process.env.GITHUB_TOKEN,
  githubOrg: process.env.GITHUB_ORG,
  githubTemplateRepo: process.env.GITHUB_TEMPLATE_REPO,
};

export const getEnv = (key: keyof typeof env): string => {
  const value = env[key];
  if (!value) {
    throw new Error(`Environment variable ${key} is not set`);
  }
  return value;
};
