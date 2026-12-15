# Security Policy

## Credential Storage

GitDock stores personal access tokens strictly in your operating system's native keychain via `keytar` under service name `GitDock`. Tokens are **not** written to `.git/config` or `gitdock.json`; during HTTPS `fetch`, `pull`, and `push`, credentials are passed transiently via the child `git` process environment.

## Reporting a Vulnerability

If you discover a security issue in GitDock, **please do not open a public GitHub issue** with exploit details.

Instead, report it privately via GitHub Security Advisories (**Security → Advisories → Report a vulnerability**) on this repository with:

- A clear description of the issue and potential impact
- Steps to reproduce or a minimal proof of concept
- Your GitDock version and operating system

Please allow time to investigate and release a fix before public disclosure.
