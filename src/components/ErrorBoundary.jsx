import { Component } from 'react';

export default class ErrorBoundary extends Component {
  constructor(props) {
    super(props);
    this.state = { hasError: false, error: null };
  }

  static getDerivedStateFromError(error) {
    return { hasError: true, error };
  }

  componentDidCatch(error, errorInfo) {
    console.error('Agent Trio UI ErrorBoundary caught error:', error, errorInfo);
  }

  handleReload = () => {
    this.setState({ hasError: false, error: null });
    window.location.assign('/');
  };

  render() {
    if (this.state.hasError) {
      return (
        <div className="min-h-screen bg-surface flex items-center justify-center p-gutter-lg">
          <div className="max-w-lg w-full bg-surface-container-lowest border border-outline-variant rounded-lg p-gutter-xl shadow-sm flex flex-col gap-gutter-md">
            <div className="flex items-center gap-gutter-sm">
              <span className="w-10 h-10 rounded-full bg-error-container text-on-error-container flex items-center justify-center shrink-0">
                <span className="material-symbols-outlined text-headline-md" aria-hidden="true">error</span>
              </span>
              <div>
                <h1 className="font-headline text-headline-md text-on-surface">Something went wrong</h1>
                <p className="font-body text-body-md text-on-surface-variant">
                  The workspace hit an unexpected error, but your saved plans are safe.
                </p>
              </div>
            </div>
            {this.state.error?.message && (
              <pre className="p-gutter-sm rounded bg-surface-container-low border border-outline-variant font-mono text-mono-md text-on-error-container overflow-x-auto whitespace-pre-wrap">
                {this.state.error.message}
              </pre>
            )}
            <div className="flex items-center justify-end gap-gutter-sm">
              <button
                type="button"
                onClick={() => this.setState({ hasError: false, error: null })}
                className="px-gutter-md py-gutter-sm rounded border border-outline-variant bg-surface-container-lowest text-on-surface font-label text-label-lg hover:bg-surface-container-low"
              >
                Try again
              </button>
              <button
                type="button"
                onClick={this.handleReload}
                className="px-gutter-md py-gutter-sm rounded bg-primary text-on-primary font-label text-label-lg hover:opacity-95"
              >
                Go to home
              </button>
            </div>
          </div>
        </div>
      );
    }

    return this.props.children;
  }
}
