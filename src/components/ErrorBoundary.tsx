import { Component, type ErrorInfo, type ReactNode } from 'react'

interface Props {
  children: ReactNode
}

interface State {
  hasError: boolean
  error: Error | null
}

export class ErrorBoundary extends Component<Props, State> {
  state: State = { hasError: false, error: null }

  static getDerivedStateFromError(error: Error): State {
    return { hasError: true, error }
  }

  componentDidCatch(error: Error, info: ErrorInfo) {
    console.error('[MAXfitness] Unhandled error:', error, info.componentStack)
  }

  handleReset = () => {
    this.setState({ hasError: false, error: null })
  }

  handleHardReset = () => {
    if (window.confirm('Hard reset will reload the page. Unsaved changes will be lost. Continue?')) {
      window.location.reload()
    }
  }

  render() {
    if (this.state.hasError) {
      return (
        <div className="error-boundary">
          <div className="error-boundary__panel">
            <h1>Something broke.</h1>
            <p className="muted">
              MAXfitness hit an unexpected error. Your data is safe — it's stored locally and untouched.
            </p>
            {this.state.error && (
              <pre className="error-boundary__details">{this.state.error.message}</pre>
            )}
            <div className="error-boundary__actions">
              <button type="button" className="btn btn--primary" onClick={this.handleReset}>
                Try again
              </button>
              <button type="button" className="btn btn--ghost" onClick={this.handleHardReset}>
                Reload page
              </button>
            </div>
          </div>
        </div>
      )
    }
    return this.props.children
  }
}
