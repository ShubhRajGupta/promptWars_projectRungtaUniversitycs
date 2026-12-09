import React from 'react';
import { AlertTriangle, RotateCcw } from 'lucide-react';

interface ErrorBoundaryProps {
  children: React.ReactNode;
}

interface ErrorBoundaryState {
  hasError: boolean;
  message: string;
}

export class ErrorBoundary extends React.Component<ErrorBoundaryProps, ErrorBoundaryState> {
  constructor(props: ErrorBoundaryProps) {
    super(props);
    this.state = { hasError: false, message: '' };
  }

  static getDerivedStateFromError(error: Error): ErrorBoundaryState {
    let cleanMessage = error.message || 'An unexpected interface error occurred.';
    try {
      const parsed = JSON.parse(cleanMessage) as { error?: string; operationType?: string };
      if (parsed.error && parsed.operationType) {
        cleanMessage = `Database ${parsed.operationType} check failed: ${parsed.error}`;
      }
    } catch {
      // plain string message
    }
    return { hasError: true, message: cleanMessage };
  }

  override render() {
    if (this.state.hasError) {
      return (
        <div
          role="alert"
          className="min-h-screen bg-[#F8FAFC] flex items-center justify-center p-6"
        >
          <div className="max-w-lg w-full bg-white border border-[#E2E8F0] rounded-lg p-8 space-y-4">
            <div className="flex items-center gap-3 text-[#B91C1C]">
              <AlertTriangle className="w-5 h-5 shrink-0" aria-hidden="true" />
              <h1 className="text-lg font-semibold text-[#0F172A]">Workspace Recovery</h1>
            </div>
            <p className="text-sm text-[#475569] leading-relaxed">{this.state.message}</p>
            <button
              type="button"
              onClick={() => this.setState({ hasError: false, message: '' })}
              className="inline-flex items-center gap-2 px-4 py-2 text-sm font-medium text-white bg-[#1D4ED8] hover:bg-[#1E40AF] rounded-md transition-colors whitespace-nowrap"
            >
              <RotateCcw className="w-4 h-4" aria-hidden="true" />
              Reload Workspace
            </button>
          </div>
        </div>
      );
    }

    return this.props.children;
  }
}
