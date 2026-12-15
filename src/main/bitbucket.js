import { normalizeBaseUrl } from './utils.js';

const REQUEST_TIMEOUT_MS = 15000;

class BitbucketAPI {
  constructor(accountManager) {
    this.accountManager = accountManager;
  }

  async request(accountId, endpoint, options = {}) {
    const account = await this.accountManager.getAccount(accountId);
    if (!account) throw new Error('Account not found');
    const token = await this.accountManager.getToken(accountId);
    if (!token) throw new Error('Access token not found in keychain');

    const baseUrl = normalizeBaseUrl(account.baseUrl, 'https://api.bitbucket.org');
    const url = `${baseUrl}/2.0${endpoint}`;

    const response = await fetch(url, {
      ...options,
      signal: AbortSignal.timeout(REQUEST_TIMEOUT_MS),
      headers: {
        Authorization: `Bearer ${token}`,
        'Content-Type': 'application/json',
        ...options.headers,
      },
    });

    if (!response.ok) {
      let detail = `${response.status} ${response.statusText}`;
      try {
        const errBody = await response.json();
        if (errBody?.error?.message) {
          detail = `${response.status}: ${errBody.error.message}`;
        }
      } catch {
        // Ignore non-JSON error body
      }
      throw new Error(`Bitbucket API error (${detail})`);
    }

    return response.json();
  }

  normalizeItem(item) {
    return {
      ...item,
      html_url: item?.links?.html?.href || undefined,
      user: item?.reporter || item?.author || undefined,
    };
  }

  async createIssue(accountId, workspace, repoSlug, title, content = {}) {
    const ws = encodeURIComponent(workspace);
    const slug = encodeURIComponent(repoSlug);
    const body = {
      title,
      content: typeof content === 'string' ? { raw: content } : content,
    };
    const item = await this.request(accountId, `/repositories/${ws}/${slug}/issues`, {
      method: 'POST',
      body: JSON.stringify(body),
    });
    return this.normalizeItem(item);
  }

  async getIssues(accountId, workspace, repoSlug, state = 'open') {
    const ws = encodeURIComponent(workspace);
    const slug = encodeURIComponent(repoSlug);
    let query = '';
    if (state === 'open' || state === 'new') {
      query = `?q=${encodeURIComponent('state="new" OR state="open"')}&pagelen=50`;
    } else if (state === 'closed') {
      query = `?q=${encodeURIComponent('state="resolved" OR state="closed" OR state="invalid" OR state="wontfix"')}&pagelen=50`;
    } else {
      query = '?pagelen=50';
    }
    const data = await this.request(accountId, `/repositories/${ws}/${slug}/issues${query}`);
    const values = Array.isArray(data?.values) ? data.values : [];
    return values.map((item) => this.normalizeItem(item));
  }

  async getPullRequests(accountId, workspace, repoSlug, state = 'OPEN') {
    const ws = encodeURIComponent(workspace);
    const slug = encodeURIComponent(repoSlug);
    const normalized = String(state || 'OPEN').toLowerCase();
    let query = '?pagelen=50';
    if (normalized === 'open') {
      query = `?state=OPEN&pagelen=50`;
    } else if (normalized === 'closed') {
      query = `?state=MERGED&state=DECLINED&pagelen=50`;
    }
    const data = await this.request(accountId, `/repositories/${ws}/${slug}/pullrequests${query}`);
    const values = Array.isArray(data?.values) ? data.values : [];
    return values.map((item) => this.normalizeItem(item));
  }

  async createPullRequest(accountId, workspace, repoSlug, title, sourceBranch, destinationBranch, description = '') {
    const ws = encodeURIComponent(workspace);
    const slug = encodeURIComponent(repoSlug);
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
    const item = await this.request(accountId, `/repositories/${ws}/${slug}/pullrequests`, {
      method: 'POST',
      body: JSON.stringify(data),
    });
    return this.normalizeItem(item);
  }
}

export default BitbucketAPI;
