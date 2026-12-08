import { AlertOctagon, RotateCcw } from 'lucide-react';
import { Component, type ErrorInfo, type ReactNode } from 'react';

interface ErrorBoundaryProps {
  children: ReactNode;
}

interface ErrorBoundaryState {
  hasError: boolean;
  errorMessage: string;
}

/**
 * Accessible React Error Boundary styled in the Washi Paper & Sumi Ink system
 * so unexpected client rendering errors fail gracefully with a recovery action.
 */
export class ErrorBoundary extends Component<ErrorBoundaryProps, ErrorBoundaryState> {
  public override state: ErrorBoundaryState = {
    hasError: false,
    errorMessage: '',
  };

  public static getDerivedStateFromError(error: Error): ErrorBoundaryState {
    return {
      hasError: true,
      errorMessage: error.message || 'An unexpected rendering error occurred.',
    };
  }

  public override componentDidCatch(_error: Error, _info: ErrorInfo): void {
    // Error details remain local in browser state; no external telemetry is dispatched.
  }

  private handleReload = (): void => {
    window.location.reload();
  };

  public override render(): ReactNode {
    if (this.state.hasError) {
      return (
        <div
          role="alert"
          className="min-h-screen bg-[#F3F0E6] text-[#2B2B2B] flex items-center justify-center p-6"
        >
          <div className="w-full max-w-md bg-[#FFFFFF] border border-[#D8D2C5] rounded-md p-6 shadow-sm">
            <div className="flex items-center gap-2.5 text-[#E53A3B]">
              <AlertOctagon className="w-5 h-5 shrink-0" aria-hidden="true" />
              <h1 className="font-display text-lg font-bold text-[#2B2B2B]">
                Workspace Encountered an Error
              </h1>
            </div>
            <p className="mt-2.5 text-sm text-[#5C5952] leading-relaxed">
              TenderGuard AI caught an unexpected interface error. Your MSME Vault remains safe in
              local server RAM.
            </p>
            <p className="mt-3 p-2.5 rounded bg-[#F3F0E6] border border-[#D8D2C5] font-mono text-xs text-[#2B2B2B] break-words">
              {this.state.errorMessage}
            </p>
            <button
              type="button"
              onClick={this.handleReload}
              aria-label="Reload TenderGuard AI workspace"
              className="mt-4 inline-flex items-center gap-2 px-4 py-2 text-sm font-semibold text-white bg-[#3B7A57] rounded-md hover:bg-[#2E6145] transition-colors focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#3B7A57] focus-visible:ring-offset-2"
            >
              <RotateCcw className="w-4 h-4" aria-hidden="true" />
              <span>Reload Workspace</span>
            </button>
          </div>
        </div>
      );
    }

    return this.props.children;
  }
}
