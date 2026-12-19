import { execSync } from 'node:child_process';

function resolveCommitSha() {
  if (process.env.VERCEL_GIT_COMMIT_SHA) {
    return process.env.VERCEL_GIT_COMMIT_SHA.slice(0, 7);
  }
  if (process.env.COMMIT_SHA) {
    return process.env.COMMIT_SHA.slice(0, 7);
  }
  try {
    return execSync('git rev-parse --short HEAD', { stdio: ['ignore', 'pipe', 'ignore'] })
      .toString()
      .trim();
  } catch {
    return 'dev';
  }
}

/** @type {import('next').NextConfig} */
const nextConfig = {
  env: {
    BUILD_COMMIT_SHA: resolveCommitSha(),
  },
  reactStrictMode: true,
};

export default nextConfig;
