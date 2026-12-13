import React from 'react';

export class ErrorBoundary extends React.Component {
  constructor(props) {
    super(props);
    this.state = { hasError: false, errorMessage: '' };
  }

  static getDerivedStateFromError(error) {
    return {
      hasError: true,
      errorMessage: error?.message || 'An unexpected rendering error occurred.'
    };
  }

  handleReset = () => {
    const isChunkError =
      /dynamically imported module|ChunkLoadError|Loading chunk/i.test(this.state.errorMessage);
    if (isChunkError && typeof window !== 'undefined') {
      window.location.reload();
      return;
    }
    this.setState({ hasError: false, errorMessage: '' });
  };

  render() {
    if (this.state.hasError) {
      const isChunkError =
        /dynamically imported module|ChunkLoadError|Loading chunk/i.test(this.state.errorMessage);

      return (
        <section className="glass-card" style={{ maxWidth: '580px', margin: '3rem auto', textAlign: 'center', padding: '2.5rem' }}>
          <i className="fa-solid fa-triangle-exclamation" style={{ fontSize: '2.2rem', color: 'var(--red-danger)', marginBottom: '0.85rem' }}></i>
          <h2>{isChunkError ? 'Page Module Needs Refresh' : 'Something went wrong'}</h2>
          <p style={{ color: 'var(--text-muted)', margin: '0.6rem 0 1.4rem', fontSize: '0.9rem' }}>
            {isChunkError
              ? 'Ensure the dev server (npm.cmd run dev) is running, then click Refresh Page below.'
              : this.state.errorMessage}
          </p>
          <button type="button" className="btn btn-primary" onClick={this.handleReset}>
            <i className="fa-solid fa-rotate-right"></i> {isChunkError ? 'Refresh Page' : 'Reload Workspace'}
          </button>
        </section>
      );
    }

    return this.props.children;
  }
}
