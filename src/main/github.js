import { Octokit } from '@octokit/rest';

class GitHubAPI {
  constructor(accountManager) {
    this.accountManager = accountManager;
  }

  async getClient(accountId) {
    const token = await this.accountManager.getToken(accountId);
    if (!token) throw new Error('Token not found');
    return new Octokit({ auth: token });
  }

  async getUserRepos(accountId) {
    const octokit = await this.getClient(accountId);
    const response = await octokit.repos.listForAuthenticatedUser();
    return response.data;
  }

  async getOrgRepos(accountId, org) {
    const octokit = await this.getClient(accountId);
    const response = await octokit.repos.listForOrg({ org });
    return response.data;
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
    });
    return response.data;
  }

  async getPullRequests(accountId, owner, repo, state = 'open') {
    const octokit = await this.getClient(accountId);
    const response = await octokit.pulls.list({
      owner,
      repo,
      state,
    });
    return response.data;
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