/**
 * Cross-platform basename extraction (handles trailing slashes & Windows backslashes).
 */
export function getBasename(filePath) {
  if (!filePath || typeof filePath !== 'string') return '';
  const cleaned = filePath.replace(/[/\\]+$/, '');
  const parts = cleaned.split(/[/\\]/);
  return parts[parts.length - 1] || cleaned;
}

/**
 * Split a repo-relative file path into { dir, name } for compact developer display.
 */
export function splitFilePath(filePath) {
  if (!filePath || typeof filePath !== 'string') return { dir: '', name: '' };
  const idx = Math.max(filePath.lastIndexOf('/'), filePath.lastIndexOf('\\'));
  if (idx === -1) return { dir: '', name: filePath };
  return {
    dir: filePath.slice(0, idx),
    name: filePath.slice(idx + 1),
  };
}

/**
 * Format an ISO or git date string into a compact relative label (e.g. "5m ago", "2d ago").
 */
export function formatRelativeTime(dateInput) {
  if (!dateInput) return '';
  const date = new Date(dateInput);
  if (Number.isNaN(date.getTime())) return String(dateInput);

  const diffSec = Math.floor((Date.now() - date.getTime()) / 1000);
  if (diffSec < 45) return 'just now';
  const diffMin = Math.floor(diffSec / 60);
  if (diffMin < 60) return `${diffMin}m ago`;
  const diffHr = Math.floor(diffMin / 60);
  if (diffHr < 24) return `${diffHr}h ago`;
  const diffDay = Math.floor(diffHr / 24);
  if (diffDay < 30) return `${diffDay}d ago`;
  return date.toLocaleDateString(undefined, { month: 'short', day: 'numeric', year: date.getFullYear() !== new Date().getFullYear() ? 'numeric' : undefined });
}

/**
 * Detect hosting platform from a remote URL.
 */
export function detectPlatform(url) {
  if (!url || typeof url !== 'string') return null;
  const lower = url.toLowerCase();
  if (lower.includes('github.com')) return 'github';
  if (lower.includes('gitlab.com') || lower.includes('gitlab.')) return 'gitlab';
  if (lower.includes('bitbucket.org') || lower.includes('bitbucket.')) return 'bitbucket';
  return null;
}

/**
 * Build a clean HTTPS browser URL from a git remote URL (HTTPS or SSH).
 */
export function remoteToWebUrl(rawUrl) {
  if (!rawUrl || typeof rawUrl !== 'string') return null;
  const trimmed = rawUrl.trim().replace(/\.git$/i, '');
  if (/^https?:\/\//i.test(trimmed)) {
    try {
      const parsed = new URL(trimmed);
      parsed.username = '';
      parsed.password = '';
      return parsed.toString().replace(/\/$/, '');
    } catch {
      return null;
    }
  }
  const scp = trimmed.match(/^[^@]+@([^:]+):(.+)$/);
  if (scp) {
    return `https://${scp[1]}/${scp[2]}`;
  }
  return null;
}

/**
 * Safely copy text to clipboard and return boolean success.
 */
export async function copyToClipboard(text) {
  try {
    await navigator.clipboard.writeText(String(text));
    return true;
  } catch {
    return false;
  }
}

/**
 * Compact color/label metadata for git status codes.
 */
export function getStatusMeta(code) {
  switch (code) {
    case 'M':
      return { label: 'M', title: 'Modified', className: 'text-warning' };
    case 'A':
      return { label: 'A', title: 'Added', className: 'text-success' };
    case 'D':
      return { label: 'D', title: 'Deleted', className: 'text-danger' };
    case 'R':
      return { label: 'R', title: 'Renamed', className: 'text-renamed' };
    case 'C':
      return { label: '!', title: 'Conflict', className: 'text-danger font-bold' };
    case 'U':
    case '?':
      return { label: 'U', title: 'Untracked', className: 'text-info' };
    default:
      return { label: code || '?', title: 'Changed', className: 'text-text-muted' };
  }
}

/**
 * Escape regex metacharacters except wildcard tokens we convert separately.
 */
function escapeRegex(str) {
  return str.replace(/[.+^${}()|[\]\\]/g, '\\$&');
}

/**
 * Lightweight client-side .gitignore pattern matcher for previewing which
 * currently changed files would be affected by a selected rule.
 */
export function matchesIgnorePattern(filePath, rawPattern) {
  if (!filePath || !rawPattern) return false;
  const pattern = String(rawPattern).trim().replace(/\\/g, '/');
  if (!pattern || pattern.startsWith('#') || pattern.startsWith('!')) return false;

  const normalizedFile = String(filePath).replace(/\\/g, '/').replace(/^\/+/, '');
  const isDirPattern = pattern.endsWith('/');
  const anchored = pattern.startsWith('/');
  const clean = pattern.replace(/^\/+/, '').replace(/\/+$/, '');
  if (!clean) return false;

  const regexBody = clean
    .split('**/')
    .map((segment) =>
      escapeRegex(segment)
        .replace(/\*\*/g, '.*')
        .replace(/\*/g, '[^/]*')
        .replace(/\?/g, '[^/]')
    )
    .join('(?:.*/)?');

  if (isDirPattern) {
    const prefix = anchored ? `^${regexBody}/` : `(?:^|/)${regexBody}/`;
    return new RegExp(prefix).test(normalizedFile) || new RegExp(prefix.replace(/\/$/, '$')).test(normalizedFile);
  }

  const hasSlash = clean.includes('/');
  const expr = anchored || hasSlash
    ? `^${regexBody}(?:/.*)?$`
    : `(?:^|/)${regexBody}(?:/.*)?$`;
  return new RegExp(expr).test(normalizedFile);
}

/**
 * Build categorized .gitignore rule suggestions for a repo-relative path:
 * - individual file
 * - file type (extension or basename across folders)
 * - containing folder(s) from deepest to top-level
 */
export function buildIgnoreSuggestions(rawPath) {
  if (!rawPath || typeof rawPath !== 'string') {
    return { files: [], types: [], folders: [] };
  }
  const normalized = rawPath.replace(/\\/g, '/').replace(/^\/+/, '');
  const isDirEntry = normalized.endsWith('/');
  const trimmed = normalized.replace(/\/+$/, '');
  if (!trimmed) return { files: [], types: [], folders: [] };

  const parts = trimmed.split('/').filter(Boolean);
  const name = parts[parts.length - 1] || '';

  const files = [];
  const types = [];
  const folders = [];

  if (isDirEntry) {
    // Directory entry directly from git status
    for (let i = parts.length; i >= 1; i--) {
      folders.push({
        pattern: `${parts.slice(0, i).join('/')}/`,
        label: `${parts.slice(0, i).join('/')}/`,
        hint: i === parts.length ? 'This folder' : 'Parent folder',
      });
    }
    return { files, types, folders };
  }

  // Individual file
  files.push({
    pattern: trimmed,
    label: trimmed,
    hint: 'Only this file',
  });

  // File type (extension or repeated basename)
  const dotIdx = name.lastIndexOf('.');
  if (dotIdx > 0 && dotIdx < name.length - 1) {
    const ext = name.slice(dotIdx + 1);
    types.push({
      pattern: `*.${ext}`,
      label: `*.${ext}`,
      hint: `All .${ext} files`,
    });

    // Offer compound extension when present (e.g. .tar.gz, .d.ts, .min.js)
    const beforeExt = name.slice(0, dotIdx);
    const secondDot = beforeExt.lastIndexOf('.');
    if (secondDot > 0) {
      const compound = name.slice(secondDot + 1);
      types.push({
        pattern: `*.${compound}`,
        label: `*.${compound}`,
        hint: `All .${compound} files`,
      });
    }
  } else if (name) {
    // Dotfiles (.env, .DS_Store) or extensionless files (Makefile, dump)
    types.push({
      pattern: parts.length > 1 ? `**/${name}` : name,
      label: parts.length > 1 ? `**/${name}` : name,
      hint: `All "${name}" files`,
    });
  }

  // Ancestor folders (deepest first)
  for (let i = parts.length - 1; i >= 1; i--) {
    const folderPath = `${parts.slice(0, i).join('/')}/`;
    folders.push({
      pattern: folderPath,
      label: folderPath,
      hint: i === parts.length - 1 ? 'Containing folder' : 'Parent folder',
    });
  }

  return { files, types, folders };
}

/**
 * Pure unified diff parser -> array of file blocks with hunks & numbered lines.
 * Rendered purely via React JSX (zero innerHTML / zero XSS risk).
 */
export function parseUnifiedDiff(diffText) {
  if (!diffText || typeof diffText !== 'string') return [];

  const lines = diffText.split(/\r?\n/);
  const files = [];
  let currentFile = null;
  let currentHunk = null;
  let oldLine = 0;
  let newLine = 0;

  const ensureFile = (header = '') => {
    if (!currentFile) {
      currentFile = { header, oldPath: '', newPath: '', binary: false, hunks: [], additions: 0, deletions: 0 };
      files.push(currentFile);
    }
    return currentFile;
  };

  for (const line of lines) {
    if (line.startsWith('diff --git ')) {
      currentFile = { header: line, oldPath: '', newPath: '', binary: false, hunks: [], additions: 0, deletions: 0 };
      const match = line.match(/^diff --git a\/(.+?) b\/(.+)$/);
      if (match) {
        currentFile.oldPath = match[1];
        currentFile.newPath = match[2];
      }
      files.push(currentFile);
      currentHunk = null;
      continue;
    }

    if (line.startsWith('Binary files ') || line.startsWith('Binary file ')) {
      const f = ensureFile(line);
      f.binary = true;
      if (!f.newPath) {
        const m = line.match(/^Binary file(?:s)?\s+(.+)/);
        if (m) f.newPath = m[1];
      }
      continue;
    }

    if (line.startsWith('--- ')) {
      const f = ensureFile();
      f.oldPath = line.slice(4).replace(/^a\//, '');
      continue;
    }

    if (line.startsWith('+++ ')) {
      const f = ensureFile();
      f.newPath = line.slice(4).replace(/^b\//, '');
      continue;
    }

    if (line.startsWith('@@ ')) {
      const f = ensureFile();
      const match = line.match(/^@@\s+-(\d+)(?:,\d+)?\s+\+(\d+)(?:,\d+)?\s+@@(.*)$/);
      oldLine = match ? Number(match[1]) : 1;
      newLine = match ? Number(match[2]) : 1;
      currentHunk = { header: line, lines: [] };
      f.hunks.push(currentHunk);
      continue;
    }

    if (
      line.startsWith('index ') ||
      line.startsWith('new file mode ') ||
      line.startsWith('deleted file mode ') ||
      line.startsWith('similarity index ') ||
      line.startsWith('rename from ') ||
      line.startsWith('rename to ') ||
      line.startsWith('old mode ') ||
      line.startsWith('new mode ')
    ) {
      continue;
    }

    if (currentHunk) {
      if (line.startsWith('+')) {
        currentHunk.lines.push({ type: 'add', oldNum: null, newNum: newLine++, content: line.slice(1) });
        currentFile.additions += 1;
      } else if (line.startsWith('-')) {
        currentHunk.lines.push({ type: 'del', oldNum: oldLine++, newNum: null, content: line.slice(1) });
        currentFile.deletions += 1;
      } else if (line.startsWith('\\')) {
        currentHunk.lines.push({ type: 'meta', oldNum: null, newNum: null, content: line.slice(1).trim() });
      } else if (line.startsWith(' ') || line === '') {
        currentHunk.lines.push({ type: 'ctx', oldNum: oldLine++, newNum: newLine++, content: line.startsWith(' ') ? line.slice(1) : '' });
      }
    }
  }

  // Filter out trailing completely empty EOF line artifacts inside the last hunk
  for (const file of files) {
    for (const hunk of file.hunks) {
      while (
        hunk.lines.length > 0 &&
        hunk.lines[hunk.lines.length - 1].type === 'ctx' &&
        hunk.lines[hunk.lines.length - 1].content === ''
      ) {
        hunk.lines.pop();
      }
    }
  }

  return files;
}
