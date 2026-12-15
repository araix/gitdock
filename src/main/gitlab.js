import { Gitlab } from '@gitbeaker/rest';

class GitLabAPI {
  constructor(accountManager) {
    this.accountManager = accountManager;
  }

  async getClient(accountId) {
    const token = await this.accountManager.getToken(accountId);
    const account = (await this.accountManager.getAccounts()).find(a => a.id === accountId);
    const host = account.baseUrl || 'https://gitlab.com';
    return new Gitlab({
      host,
      token,
    });
  }

  async getUserProjects(accountId) {
    const gitlab = await this.getClient(accountId);
    const projects = await gitlab.Projects.all({ owned: true });
    return projects;
  }

  async getGroupProjects(accountId, groupId) {
    const gitlab = await this.getClient(accountId);
    const projects = await gitlab.GroupProjects.all(groupId);
    return projects;
  }

  async createIssue(accountId, projectId, title, description = '') {
    const gitlab = await this.getClient(accountId);
    const issue = await gitlab.Issues.create(projectId, {
      title,
      description,
    });
    return issue;
  }

  async getIssues(accountId, projectId, state = 'opened') {
    const gitlab = await this.getClient(accountId);
    const issues = await gitlab.Issues.all({
      projectId,
      state,
    });
    return issues;
  }

  async getMergeRequests(accountId, projectId, state = 'opened') {
    const gitlab = await this.getClient(accountId);
    const mrs = await gitlab.MergeRequests.all({
      projectId,
      state,
    });
    return mrs;
  }

  async createMergeRequest(accountId, projectId, title, sourceBranch, targetBranch, description = '') {
    const gitlab = await this.getClient(accountId);
    const mr = await gitlab.MergeRequests.create(projectId, sourceBranch, targetBranch, title, {
      description,
    });
    return mr;
  }
}

export default GitLabAPI;