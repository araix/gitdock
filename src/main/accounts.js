import keytar from 'keytar';
import { Octokit } from '@octokit/rest';

const SERVICE_NAME = 'GitDock';

// Account structure:
// {
//   id: 'unique-id',
//   platform: 'github' | 'gitlab' | 'bitbucket' | 'custom',
//   username: string,
//   displayName: string,
//   baseUrl?: string (for custom)
// }

class AccountManager {
  constructor(store) {
    this.store = store;
  }

  // Get all accounts metadata
  async getAccounts() {
    return this.store.get('accounts', []);
  }

  // Save account (metadata in store, token in keychain)
  async saveAccount(account, token) {
    const accounts = await this.getAccounts();
    const existingIndex = accounts.findIndex(a => a.id === account.id);

    if (existingIndex >= 0) {
      accounts[existingIndex] = account;
    } else {
      accounts.push(account);
    }

    this.store.set('accounts', accounts);

    // Store token in keychain
    await keytar.setPassword(SERVICE_NAME, account.id, token);

    return account;
  }

  // Get token from keychain
  async getToken(accountId) {
    return await keytar.getPassword(SERVICE_NAME, accountId);
  }

  // Delete account (remove from store and keychain)
  async deleteAccount(accountId) {
    const accounts = await this.getAccounts();
    const filtered = accounts.filter(a => a.id !== accountId);
    this.store.set('accounts', filtered);

    await keytar.deletePassword(SERVICE_NAME, accountId);
  }

  // Validate token by testing API access
  async validateToken(platform, token, baseUrl = null) {
    try {
      switch (platform) {
        case 'github':
          const octokit = new Octokit({ auth: token });
          await octokit.users.getAuthenticated();
          return true;

        case 'gitlab':
          const gitlabUrl = baseUrl || 'https://gitlab.com';
          const response = await fetch(`${gitlabUrl}/api/v4/user`, {
            headers: { 'Authorization': `Bearer ${token}` }
          });
          return response.ok;

        case 'bitbucket':
          const bitbucketUrl = baseUrl || 'https://api.bitbucket.org';
          const bbResponse = await fetch(`${bitbucketUrl}/2.0/user`, {
            headers: { 'Authorization': `Bearer ${token}` }
          });
          return bbResponse.ok;

        case 'custom':
          if (!baseUrl) return false;
          // For custom, try a basic request - this is generic
          const customResponse = await fetch(`${baseUrl}/api/v1/user`, {
            headers: { 'Authorization': `Bearer ${token}` }
          });
          return customResponse.ok;

        default:
          return false;
      }
    } catch (error) {
      return false;
    }
  }
}

export default AccountManager;