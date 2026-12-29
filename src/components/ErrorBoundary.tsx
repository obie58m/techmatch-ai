import { Component } from 'react';
import type { ErrorInfo, ReactNode } from 'react';

interface ErrorBoundaryProps {
  /** What failed, shown in the fallback, e.g. "the assistant". */
  area: string;
  children: ReactNode;
}

interface ErrorBoundaryState {
  error: Error | null;
}

/** Keeps a failure in one area (such as the assistant) from blanking the whole storefront. */
export class ErrorBoundary extends Component<ErrorBoundaryProps, ErrorBoundaryState> {
  state: ErrorBoundaryState = { error: null };

  static getDerivedStateFromError(error: Error): ErrorBoundaryState {
    return { error };
  }

  componentDidCatch(error: Error, info: ErrorInfo) {
    console.error(`TechMatch AI: ${this.props.area} failed`, error, info.componentStack);
  }

  render() {
    if (this.state.error) {
      return (
        <div className="error-state" role="alert">
          <h2>Something went wrong in {this.props.area}.</h2>
          <p className="muted">{this.state.error.message}</p>
          <button type="button" className="button button--primary" onClick={() => this.setState({ error: null })}>Try again</button>
        </div>
      );
    }
    return this.props.children;
  }
}
