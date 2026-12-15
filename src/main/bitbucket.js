class BitbucketAPI {
  constructor(accountManager) {
    this.accountManager = accountManager;
  }

  async getToken(accountId) {
    return await this.accountManager.getToken(accountId);
  }

  async getAccount(accountId) {
    return (await this.accountManager.getAccounts()).find(a => a.id === accountId);
  }

  async request(accountId, endpoint, options = {}) {
    const token = await this.getToken(accountId);
    const account = await this.getAccount(accountId);
    const baseUrl = account.baseUrl || 'https://api.bitbucket.org';

    const url = `${baseUrl}/2.0${endpoint}`;
    const response = await fetch(url, {
      ...options,
      headers: {
        'Authorization': `Bearer ${token}`,
        'Content-Type': 'application/json',
        ...options.headers,
      },
    });

    if (!response.ok) {
      throw new Error(`Bitbucket API error: ${response.status} ${response.statusText}`);
    }

    return response.json();
  }

  async getUserRepos(accountId) {
    return await this.request(accountId, '/repositories?role=owner');
  }

  async getWorkspaceRepos(accountId, workspace) {
    return await this.request(accountId, `/repositories/${workspace}`);
  }

  async createIssue(accountId, workspace, repoSlug, title, content = {}) {
    const data = {
      title,
      content,
    };
    return await this.request(accountId, `/repositories/${workspace}/${repoSlug}/issues`, {
      method: 'POST',
      body: JSON.stringify(data),
    });
  }

  async getIssues(accountId, workspace, repoSlug, state = 'new') {
    return await this.request(accountId, `/repositories/${workspace}/${repoSlug}/issues?q=state="${state}"`);
  }

  async getPullRequests(accountId, workspace, repoSlug, state = 'OPEN') {
    return await this.request(accountId, `/repositories/${workspace}/${repoSlug}/pullrequests?q=state="${state}"`);
  }

  async createPullRequest(accountId, workspace, repoSlug, title, sourceBranch, destinationBranch, description = '') {
    const data = {
      title,
      source: {
        branch: { name: sourceBranch },
      },
      destination: {
        branch: { name: destinationBranch },
      },
      description,
    };
    return await this.request(accountId, `/repositories/${workspace}/${repoSlug}/pullrequests`, {
      method: 'POST',
      body: JSON.stringify(data),
    });
  }
}

export default BitbucketAPI;