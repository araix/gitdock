import React from 'react';
import { copyToClipboard } from '../utils/helpers';

class ErrorBoundary extends React.Component {
  constructor(props) {
    super(props);
    this.state = { hasError: false, error: null, copied: false };
  }

  static getDerivedStateFromError(error) {
    return { hasError: true, error };
  }

  componentDidCatch(error, info) {
    console.error('[GitDock UI Error]', error, info);
  }

  handleCopy = async () => {
    const text = this.state.error
      ? `${this.state.error.message}\n\n${this.state.error.stack || ''}`
      : 'Unknown error';
    const ok = await copyToClipboard(text);
    if (ok) {
      this.setState({ copied: true });
      setTimeout(() => this.setState({ copied: false }), 1800);
    }
  };

  handleReload = () => {
    this.setState({ hasError: false, error: null });
    window.location.reload();
  };

  render() {
    if (!this.state.hasError) {
      return this.props.children;
    }

    return (
      <div className="h-screen w-screen bg-bg-main text-text-main flex items-center justify-center p-6">
        <div className="w-full max-w-lg bg-bg-card border border-border-strong rounded-lg p-5 space-y-4 shadow-xl">
          <div>
            <h1 className="text-sm font-semibold text-danger">Unexpected UI Error</h1>
            <p className="text-xs text-text-muted mt-1">
              GitDock hit a rendering error. Your repository files on disk are safe.
            </p>
          </div>
          <pre className="text-[11px] font-mono bg-bg-input border border-border-main rounded p-3 overflow-auto max-h-48 text-text-secondary whitespace-pre-wrap break-words">
            {this.state.error?.message || 'Unknown error'}
            {this.state.error?.stack ? `\n\n${this.state.error.stack}` : ''}
          </pre>
          <div className="flex justify-end gap-2">
            <button
              type="button"
              onClick={this.handleCopy}
              className="px-3 py-1.5 text-xs font-medium rounded border border-border-main bg-bg-main hover:bg-bg-hover transition-colors"
            >
              {this.state.copied ? 'Copied' : 'Copy Error'}
            </button>
            <button
              type="button"
              onClick={this.handleReload}
              className="px-3 py-1.5 text-xs font-medium rounded bg-primary hover:bg-primary-hover text-white transition-colors"
            >
              Reload App
            </button>
          </div>
        </div>
      </div>
    );
  }
}

export default ErrorBoundary;
