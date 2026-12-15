import { Gitlab } from '@gitbeaker/rest';
import { normalizeBaseUrl } from './utils.js';

class GitLabAPI {
  constructor(accountManager) {
    this.accountManager = accountManager;
  }

  async getClient(accountId) {
    const account = await this.accountManager.getAccount(accountId);
    if (!account) throw new Error('Account not found');
    const token = await this.accountManager.getToken(accountId);
    if (!token) throw new Error('Access token not found in keychain');
    const host = normalizeBaseUrl(account.baseUrl, 'https://gitlab.com');
    return new Gitlab({
      host,
      token,
      queryTimeout: 15000,
    });
  }

  mapState(state) {
    if (state === 'open') return 'opened';
    if (state === 'closed') return 'closed';
    if (state === 'all') return 'all';
    return state || 'opened';
  }

  async createIssue(accountId, projectId, title, description = '') {
    const gitlab = await this.getClient(accountId);
    return await gitlab.Issues.create(projectId, title, {
      description,
    });
  }

  async getIssues(accountId, projectId, state = 'opened') {
    const gitlab = await this.getClient(accountId);
    const issues = await gitlab.Issues.all({
      projectId,
      state: this.mapState(state),
      perPage: 50,
    });
    return Array.isArray(issues) ? issues : [];
  }

  async getMergeRequests(accountId, projectId, state = 'opened') {
    const gitlab = await this.getClient(accountId);
    const mrs = await gitlab.MergeRequests.all({
      projectId,
      state: this.mapState(state),
      perPage: 50,
    });
    return Array.isArray(mrs) ? mrs : [];
  }

  async createMergeRequest(accountId, projectId, title, sourceBranch, targetBranch, description = '') {
    const gitlab = await this.getClient(accountId);
    return await gitlab.MergeRequests.create(projectId, sourceBranch, targetBranch, title, {
      description,
    });
  }
}

export default GitLabAPI;
