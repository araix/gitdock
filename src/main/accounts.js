import keytar from 'keytar';
import { Octokit } from '@octokit/rest';
import { normalizeBaseUrl, sanitizeErrorMessage } from './utils.js';

const SERVICE_NAME = 'GitDock';
const REQUEST_TIMEOUT_MS = 10000;

class AccountManager {
  constructor(store) {
    this.store = store;
  }

  async getAccounts() {
    const accounts = this.store.get('accounts', []);
    return Array.isArray(accounts) ? accounts : [];
  }

  async getAccount(accountId) {
    const accounts = await this.getAccounts();
    return accounts.find((a) => a.id === accountId) || null;
  }

  async saveAccount(account, token) {
    if (!account || !account.id || !account.platform) {
      throw new Error('Invalid account data');
    }

    const accounts = await this.getAccounts();
    const existingIndex = accounts.findIndex((a) => a.id === account.id);
    const isUpdate = existingIndex >= 0;

    const cleanBaseUrl = account.baseUrl
      ? normalizeBaseUrl(account.baseUrl)
      : undefined;

    const cleanAccount = {
      id: account.id,
      platform: account.platform,
      username: (account.username || '').trim(),
      displayName: (account.displayName || account.username || '').trim(),
      email: (account.email || '').trim() || undefined,
      baseUrl: cleanBaseUrl,
    };

    if (!cleanAccount.username) {
      throw new Error('Username is required');
    }

    const trimmedToken = typeof token === 'string' ? token.trim() : '';

    if (trimmedToken) {
      try {
        await keytar.setPassword(SERVICE_NAME, cleanAccount.id, trimmedToken);
      } catch (err) {
        throw new Error(`Failed to save token in OS keychain: ${sanitizeErrorMessage(err)}`);
      }
    } else if (isUpdate) {
      const existingToken = await this.getToken(cleanAccount.id);
      if (!existingToken) {
        throw new Error('No existing token found in keychain. Please enter a new access token.');
      }
    } else {
      throw new Error('Personal access token is required');
    }

    if (isUpdate) {
      accounts[existingIndex] = cleanAccount;
    } else {
      accounts.push(cleanAccount);
    }

    this.store.set('accounts', accounts);
    return cleanAccount;
  }

  async getToken(accountId) {
    if (!accountId) return null;
    try {
      return await keytar.getPassword(SERVICE_NAME, accountId);
    } catch (err) {
      throw new Error(`Failed to read token from OS keychain: ${sanitizeErrorMessage(err)}`);
    }
  }

  async deleteAccount(accountId) {
    const accounts = await this.getAccounts();
    const filtered = accounts.filter((a) => a.id !== accountId);
    this.store.set('accounts', filtered);

    try {
      await keytar.deletePassword(SERVICE_NAME, accountId);
    } catch {
      // Metadata already removed; ignore missing keychain entry
    }
  }

  async validateToken(platform, token, baseUrl = null) {
    const trimmed = typeof token === 'string' ? token.trim() : '';
    if (!trimmed) {
      return { valid: false, error: 'Token cannot be empty' };
    }

    try {
      switch (platform) {
        case 'github': {
          const host = baseUrl ? normalizeBaseUrl(baseUrl) : null;
          const octokit = new Octokit({
            auth: trimmed,
            ...(host && !host.includes('api.github.com') && !host.includes('github.com')
              ? { baseUrl: host.endsWith('/api/v3') ? host : `${host}/api/v3` }
              : {}),
            request: { signal: AbortSignal.timeout(REQUEST_TIMEOUT_MS) },
          });
          const { data } = await octokit.users.getAuthenticated();
          return {
            valid: true,
            detectedUser: {
              username: data.login,
              displayName: data.name || data.login,
              email: data.email || undefined,
            },
          };
        }

        case 'gitlab': {
          const gitlabUrl = normalizeBaseUrl(baseUrl, 'https://gitlab.com');
          const response = await fetch(`${gitlabUrl}/api/v4/user`, {
            headers: { Authorization: `Bearer ${trimmed}` },
            signal: AbortSignal.timeout(REQUEST_TIMEOUT_MS),
          });
          if (!response.ok) {
            return {
              valid: false,
              error: `GitLab rejected token (HTTP ${response.status})`,
            };
          }
          const data = await response.json();
          return {
            valid: true,
            detectedUser: {
              username: data.username,
              displayName: data.name || data.username,
              email: data.email || undefined,
            },
          };
        }

        case 'bitbucket': {
          const bitbucketUrl = normalizeBaseUrl(baseUrl, 'https://api.bitbucket.org');
          const response = await fetch(`${bitbucketUrl}/2.0/user`, {
            headers: { Authorization: `Bearer ${trimmed}` },
            signal: AbortSignal.timeout(REQUEST_TIMEOUT_MS),
          });
          if (!response.ok) {
            return {
              valid: false,
              error: `Bitbucket rejected token (HTTP ${response.status})`,
            };
          }
          const data = await response.json();
          return {
            valid: true,
            detectedUser: {
              username: data.username || data.nickname,
              displayName: data.display_name || data.nickname || data.username,
            },
          };
        }

        case 'custom': {
          const customUrl = normalizeBaseUrl(baseUrl);
          // Try common Git server APIs (Gitea/Forgejo, GitLab)
          const endpoints = [
            `${customUrl}/api/v1/user`,
            `${customUrl}/api/v4/user`,
          ];
          let lastStatus = null;
          for (const url of endpoints) {
            const res = await fetch(url, {
              headers: { Authorization: `Bearer ${trimmed}` },
              signal: AbortSignal.timeout(REQUEST_TIMEOUT_MS),
            });
            if (res.ok) {
              const data = await res.json().catch(() => ({}));
              return {
                valid: true,
                detectedUser: {
                  username: data.login || data.username,
                  displayName: data.full_name || data.name || data.username || data.login,
                  email: data.email || undefined,
                },
              };
            }
            lastStatus = res.status;
          }
          return {
            valid: false,
            error: `Server rejected token (HTTP ${lastStatus || 'error'})`,
          };
        }

        default:
          return { valid: false, error: `Unsupported platform: ${platform}` };
      }
    } catch (error) {
      return {
        valid: false,
        error: sanitizeErrorMessage(error),
      };
    }
  }
}

export default AccountManager;
