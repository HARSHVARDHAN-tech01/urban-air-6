import { Component, type ErrorInfo, type ReactNode } from 'react';

interface ErrorBoundaryProps {
  children: ReactNode;
  onError?: (error: Error, componentStack?: string) => void;
}

interface ErrorBoundaryState {
  hasError: boolean;
  message: string;
}

/**
 * Top-level boundary ensuring unexpected client render exceptions degrade gracefully
 * rather than leaving a blank viewport.
 */
export class ErrorBoundary extends Component<ErrorBoundaryProps, ErrorBoundaryState> {
  state: ErrorBoundaryState = {
    hasError: false,
    message: '',
  };

  static getDerivedStateFromError(error: Error): ErrorBoundaryState {
    return {
      hasError: true,
      message: error.message || 'Something went wrong while rendering AirWise.',
    };
  }

  componentDidCatch(error: Error, info: ErrorInfo): void {
    this.props.onError?.(error, info.componentStack ?? undefined);
  }

  render() {
    if (this.state.hasError) {
      return (
        <main className="mx-auto max-w-xl px-6 py-16">
          <div role="alert" className="surface-card space-y-4 p-6 text-center">
            <h1 className="text-xl font-extrabold">AirWise encountered a display error</h1>
            <p className="text-sm text-muted">{this.state.message}</p>
            <button
              type="button"
              onClick={() => {
                window.location.reload();
              }}
              className="btn-primary rounded-xl px-5 py-2.5 text-sm"
            >
              Reload AirWise
            </button>
          </div>
        </main>
      );
    }

    return this.props.children;
  }
}
