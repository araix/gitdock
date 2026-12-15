import path from 'node:path';

/**
 * Strip embedded username/password credentials from HTTP(S) URLs.
 * Leaves SSH/SCP-style URLs untouched.
 */
export function stripUrlCredentials(rawUrl) {
  if (!rawUrl || typeof rawUrl !== 'string') return rawUrl;
  const trimmed = rawUrl.trim();
  if (!/^https?:\/\//i.test(trimmed)) return trimmed;
  try {
    const parsed = new URL(trimmed);
    if (parsed.username || parsed.password) {
      parsed.username = '';
      parsed.password = '';
      return parsed.toString();
    }
    return trimmed;
  } catch {
    return trimmed;
  }
}

/**
 * Return the URL origin (scheme + host + port) for HTTP(S) URLs, or null.
 */
export function getUrlOrigin(rawUrl) {
  if (!rawUrl || typeof rawUrl !== 'string') return null;
  if (!/^https?:\/\//i.test(rawUrl.trim())) return null;
  try {
    return new URL(rawUrl.trim()).origin;
  } catch {
    return null;
  }
}

/**
 * Normalize an API base URL (no trailing slashes, http/https only).
 */
export function normalizeBaseUrl(rawUrl, fallback = null) {
  const candidate = (rawUrl || fallback || '').trim();
  if (!candidate) {
    throw new Error('Base URL is required');
  }
  let parsed;
  try {
    parsed = new URL(candidate);
  } catch {
    throw new Error(`Invalid URL: ${candidate}`);
  }
  if (parsed.protocol !== 'https:' && parsed.protocol !== 'http:') {
    throw new Error('URL must use http:// or https://');
  }
  return parsed.toString().replace(/\/+$/, '');
}

/**
 * Validate a folder rename target so it cannot traverse paths.
 */
export function validateFolderName(name) {
  if (typeof name !== 'string') {
    return { valid: false, error: 'Folder name must be text' };
  }
  const trimmed = name.trim();
  if (!trimmed) {
    return { valid: false, error: 'Folder name cannot be empty' };
  }
  if (trimmed === '.' || trimmed === '..') {
    return { valid: false, error: 'Invalid folder name' };
  }
  if (trimmed.length > 255) {
    return { valid: false, error: 'Folder name is too long' };
  }
  if (/[/\\:\0<>|"?*]/.test(trimmed)) {
    return { valid: false, error: 'Folder name contains invalid characters' };
  }
  return { valid: true, value: trimmed };
}

/**
 * Validate a Git branch name against common invalid patterns and option flags.
 */
export function validateBranchName(name) {
  if (typeof name !== 'string') {
    return { valid: false, error: 'Branch name must be text' };
  }
  const trimmed = name.trim();
  if (!trimmed) {
    return { valid: false, error: 'Branch name cannot be empty' };
  }
  if (trimmed.startsWith('-') || trimmed.startsWith('.') || trimmed.startsWith('/')) {
    return { valid: false, error: 'Branch name cannot start with "-", ".", or "/"' };
  }
  if (trimmed.endsWith('.') || trimmed.endsWith('/') || trimmed.endsWith('.lock')) {
    return { valid: false, error: 'Branch name cannot end with ".", "/", or ".lock"' };
  }
  if (/[\s~^:?*[\\\0]/.test(trimmed) || trimmed.includes('..') || trimmed.includes('//') || trimmed.includes('@{')) {
    return { valid: false, error: 'Branch name contains invalid characters' };
  }
  return { valid: true, value: trimmed };
}

/**
 * Check that targetPath resolves strictly inside parentDir (no traversal).
 */
export function isPathInsideDir(targetPath, parentDir) {
  const resolvedParent = path.resolve(parentDir);
  const resolvedTarget = path.resolve(resolvedParent, targetPath);
  const relative = path.relative(resolvedParent, resolvedTarget);
  return Boolean(relative) && !relative.startsWith('..') && !path.isAbsolute(relative);
}

/**
 * Allow only http: and https: URLs for external browser launch.
 */
export function isSafeExternalUrl(rawUrl) {
  if (typeof rawUrl !== 'string') return false;
  try {
    const parsed = new URL(rawUrl.trim());
    return parsed.protocol === 'https:' || parsed.protocol === 'http:';
  } catch {
    return false;
  }
}

/**
 * Check that a string looks like a valid git commit hash (7–40 hex chars).
 */
export function isValidCommitHash(hash) {
  return typeof hash === 'string' && /^[0-9a-fA-F]{7,40}$/.test(hash.trim());
}

/**
 * Validate a remote URL (supports https://, http://, ssh://, git://, and SCP git@host:path).
 */
export function isValidRemoteUrl(rawUrl) {
  if (typeof rawUrl !== 'string') return false;
  const trimmed = rawUrl.trim();
  if (!trimmed || trimmed.startsWith('-')) return false;
  if (/^(https?|ssh|git|file):\/\//i.test(trimmed)) {
    try {
      new URL(trimmed);
      return true;
    } catch {
      return false;
    }
  }
  // SCP-like SSH syntax: user@host:owner/repo.git
  return /^[a-zA-Z0-9._-]+@[a-zA-Z0-9.-]+:.+/.test(trimmed);
}

/**
 * Build an HTTP Basic Authorization header value for Git HTTPS transport.
 */
export function formatGitAuthHeader(platform, username, token) {
  let user = username || 'x-access-token';
  if (platform === 'github') user = 'x-access-token';
  else if (platform === 'gitlab') user = 'oauth2';
  else if (platform === 'bitbucket') user = username || 'x-token-auth';
  const encoded = Buffer.from(`${user}:${token}`, 'utf8').toString('base64');
  return `Authorization: Basic ${encoded}`;
}

/**
 * Scrub any accidental Bearer/Basic tokens or credentialed URLs from error messages.
 */
export function sanitizeErrorMessage(err) {
  const raw = err instanceof Error ? err.message : String(err || 'Unknown error');
  return raw
    .replace(/(https?:\/\/)([^/@\s]+):([^/@\s]+)@/gi, '$1***:***@')
    .replace(/(Authorization:\s*(?:Basic|Bearer)\s+)\S+/gi, '$1***')
    .replace(/\b(ghp|gho|ghu|ghs|ghr|glpat)-[A-Za-z0-9_-]{10,}\b/g, '$1-***')
    .trim();
}

/**
 * Normalize and validate a single .gitignore pattern.
 * Rejects empty strings, newlines, null bytes, and bare root/dot tokens.
 */
export function normalizeIgnorePattern(raw) {
  if (typeof raw !== 'string') {
    return { valid: false, error: 'Ignore pattern must be text' };
  }
  if (/[\r\n\0]/.test(raw)) {
    return { valid: false, error: 'Ignore pattern cannot contain newlines or null characters' };
  }
  let value = raw.trim().replace(/\\/g, '/');
  if (!value) {
    return { valid: false, error: 'Ignore pattern cannot be empty' };
  }
  if (value === '/' || value === '.' || value === '..' || value === './') {
    return { valid: false, error: `Refusing overly broad ignore pattern: "${value}"` };
  }
  // Strip leading "./" since .gitignore patterns are already relative to repo root
  if (value.startsWith('./')) {
    value = value.slice(2);
  }
  if (value.startsWith('!./')) {
    value = '!' + value.slice(3);
  }
  if (!value || value === '!') {
    return { valid: false, error: 'Invalid ignore pattern' };
  }
  return { valid: true, value };
}

/**
 * Merge new patterns into an existing .gitignore file content, preserving line endings
 * and skipping exact duplicates of existing active rules.
 */
export function mergeGitignoreLines(existingContent, rawPatterns) {
  const eol = typeof existingContent === 'string' && existingContent.includes('\r\n') ? '\r\n' : '\n';
  const base = typeof existingContent === 'string' ? existingContent : '';
  const lines = base.length > 0 ? base.split(/\r?\n/) : [];

  const existingSet = new Set(
    lines
      .map((line) => line.trim())
      .filter((line) => line && !line.startsWith('#'))
  );

  const added = [];
  const skipped = [];

  for (const raw of rawPatterns || []) {
    const check = normalizeIgnorePattern(raw);
    if (!check.valid) {
      throw new Error(check.error);
    }
    const pattern = check.value;
    if (existingSet.has(pattern)) {
      skipped.push(pattern);
      continue;
    }
    existingSet.add(pattern);
    added.push(pattern);
  }

  if (added.length === 0) {
    return { content: base, added, skipped };
  }

  // Drop a single trailing empty element so we cleanly append without double blank lines
  const nextLines = [...lines];
  while (nextLines.length > 0 && nextLines[nextLines.length - 1] === '') {
    nextLines.pop();
  }
  nextLines.push(...added);
  return {
    content: nextLines.join(eol) + eol,
    added,
    skipped,
  };
}

/**
 * Remove an exact active rule line from .gitignore content, preserving comments & EOL.
 */
export function removeGitignoreLine(existingContent, rawPattern) {
  if (typeof existingContent !== 'string' || !existingContent) {
    return { content: '', removed: false };
  }
  const target = String(rawPattern || '').trim();
  const eol = existingContent.includes('\r\n') ? '\r\n' : '\n';
  const lines = existingContent.split(/\r?\n/);
  let removed = false;

  const filtered = lines.filter((line) => {
    if (!removed && line.trim() === target && !line.trim().startsWith('#')) {
      removed = true;
      return false;
    }
    return true;
  });

  if (!removed) return { content: existingContent, removed: false };

  while (filtered.length > 0 && filtered[filtered.length - 1] === '') {
    filtered.pop();
  }
  return {
    content: filtered.length > 0 ? filtered.join(eol) + eol : '',
    removed: true,
  };
}

/**
 * Convert noisy raw Git stderr into concise, actionable text.
 */
export function friendlyGitError(err) {
  const msg = sanitizeErrorMessage(err);
  const lower = msg.toLowerCase();

  if (lower.includes('not a git repository')) {
    return 'This folder is not a valid Git repository.';
  }
  if (lower.includes('index.lock')) {
    return 'Git index is locked by another process. Wait a moment or remove .git/index.lock if stale.';
  }
  if (lower.includes('could not resolve host')) {
    return 'Network error: could not reach the remote host. Check your connection or remote URL.';
  }
  if (lower.includes('authentication failed') || lower.includes('invalid username or token') || lower.includes('terminal prompts disabled')) {
    return 'Authentication failed. Assign an account with a valid access token or configure SSH keys.';
  }
  if (lower.includes('permission denied (publickey)')) {
    return 'SSH authentication failed. Verify your SSH key is loaded in ssh-agent.';
  }
  if (lower.includes('does not have any commits yet') || lower.includes('your current branch') && lower.includes('does not have any commits')) {
    return 'This repository has no commits yet.';
  }
  if (lower.includes('author identity unknown') || lower.includes('please tell me who you are')) {
    return 'Git user.name / user.email is not configured. Assign an account or set Git identity.';
  }
  if (lower.includes('would be overwritten by checkout') || lower.includes('please commit your changes or stash')) {
    return 'Uncommitted changes conflict with switching branches. Commit or discard changes first.';
  }
  if (lower.includes('no configured push destination') || lower.includes('does not appear to be a git repository')) {
    return 'No remote "origin" configured for this repository.';
  }
  return msg;
}
