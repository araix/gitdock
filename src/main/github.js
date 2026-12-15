import { Octokit } from '@octokit/rest';
import { normalizeBaseUrl } from './utils.js';

const REQUEST_TIMEOUT_MS = 15000;

class GitHubAPI {
  constructor(accountManager) {
    this.accountManager = accountManager;
  }

  async getClient(accountId) {
    const account = await this.accountManager.getAccount(accountId);
    if (!account) throw new Error('Account not found');
    const token = await this.accountManager.getToken(accountId);
    if (!token) throw new Error('Access token not found in keychain');

    const host = account.baseUrl ? normalizeBaseUrl(account.baseUrl) : null;
    const isEnterprise = host && !host.includes('github.com');

    return new Octokit({
      auth: token,
      ...(isEnterprise
        ? { baseUrl: host.endsWith('/api/v3') ? host : `${host}/api/v3` }
        : {}),
      request: { signal: AbortSignal.timeout(REQUEST_TIMEOUT_MS) },
    });
  }

  async createIssue(accountId, owner, repo, title, body = '') {
    const octokit = await this.getClient(accountId);
    const response = await octokit.issues.create({
      owner,
      repo,
      title,
      body,
    });
    return response.data;
  }

  async getIssues(accountId, owner, repo, state = 'open') {
    const octokit = await this.getClient(accountId);
    const response = await octokit.issues.listForRepo({
      owner,
      repo,
      state,
      per_page: 50,
    });
    // GitHub's issues endpoint includes PRs; filter them out
    return (response.data || []).filter((item) => !item.pull_request);
  }

  async getPullRequests(accountId, owner, repo, state = 'open') {
    const octokit = await this.getClient(accountId);
    const response = await octokit.pulls.list({
      owner,
      repo,
      state,
      per_page: 50,
    });
    return response.data || [];
  }

  async createPullRequest(accountId, owner, repo, title, head, base, body = '') {
    const octokit = await this.getClient(accountId);
    const response = await octokit.pulls.create({
      owner,
      repo,
      title,
      head,
      base,
      body,
    });
    return response.data;
  }
}

export default GitHubAPI;
