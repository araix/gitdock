import simpleGit from 'simple-git';

class GitManager {
  constructor() {
    this.currentRepo = null;
  }

  setCurrentRepo(repoPath) {
    this.currentRepo = repoPath;
  }

  async init(repoPath) {
    const git = simpleGit(repoPath);
    await git.init();
    this.currentRepo = repoPath;
    return true;
  }

  getGit() {
    if (!this.currentRepo) {
      throw new Error('No repository selected');
    }
    return simpleGit(this.currentRepo);
  }

  async status() {
    const git = this.getGit();
    const status = await git.status();
    return {
      staged: status.staged,
      unstaged: status.modified.concat(status.deleted),
      untracked: status.not_added,
      ahead: status.ahead,
      behind: status.behind,
      current: status.current,
      isClean: status.isClean(),
    };
  }

  async stage(files) {
    const git = this.getGit();
    if (files === '.') {
      await git.add('.');
    } else {
      await git.add(files);
    }
    return true;
  }

  async unstage(files) {
    const git = this.getGit();
    await git.reset(['--', ...files]);
    return true;
  }

  async commit(message) {
    const git = this.getGit();
    await git.commit(message);
    return true;
  }

  async pull() {
    const git = this.getGit();
    await git.pull();
    return true;
  }

  async push() {
    const git = this.getGit();
    await git.push();
    return true;
  }

  async fetch() {
    const git = this.getGit();
    await git.fetch();
    return true;
  }

  async branches() {
    const git = this.getGit();
    const branches = await git.branch();
    return {
      local: branches.all.filter(b => !b.includes('remotes/')),
      remote: branches.all.filter(b => b.includes('remotes/')).map(b => b.replace('remotes/', '')),
      current: branches.current,
    };
  }

  async checkout(branch) {
    const git = this.getGit();
    await git.checkout(branch);
    return true;
  }

  async createBranch(name) {
    const git = this.getGit();
    await git.checkoutBranch(name, 'HEAD');
    return true;
  }

  async deleteBranch(name) {
    const git = this.getGit();
    await git.deleteLocalBranch(name);
    return true;
  }

  async log(limit = 20) {
    const git = this.getGit();
    const log = await git.log({ '--oneline': null, n: limit });
    return log.all.map(commit => ({
      hash: commit.hash,
      message: commit.message,
      author: commit.author_name,
      date: commit.date,
    }));
  }

  async diff(file) {
    const git = this.getGit();
    const diff = await git.diff([file]);
    return diff;
  }

  async getRemoteOrigin() {
    const git = this.getGit();
    const remotes = await git.getRemotes(true);
    const origin = remotes.find(r => r.name === 'origin');
    return origin ? origin.refs.fetch : null;
  }
}

const gitManager = new GitManager();

export default gitManager;