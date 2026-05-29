import 'dotenv/config';

export const env = {
  GITHUB_TOKEN: process.env.GITHUB_TOKEN,
  GITHUB_ORG: process.env.GITHUB_ORG,
  GITHUB_TEMPLATE_REPO: process.env.GITHUB_TEMPLATE_REPO,
  SLACK_BOT_TOKEN: process.env.SLACK_BOT_TOKEN,
};

export const getEnv = (key: keyof typeof env): string => {
  const value = env[key];
  if (!value) {
    throw new Error(`Environment variable ${key} is not set`);
  }
  return value;
};
