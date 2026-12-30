import React, { Component, ReactNode } from 'react';

interface Props {
  children: ReactNode;
}

interface State {
  hasError: boolean;
  message: string;
}

export class ErrorBoundary extends Component<Props, State> {
  state: State = { hasError: false, message: '' };

  static getDerivedStateFromError(error: Error): State {
    return {
      hasError: true,
      message: error?.message || 'An unexpected error occurred.',
    };
  }

  componentDidCatch(error: Error) {
    console.error('AM CHATS ErrorBoundary:', error);
  }

  render() {
    if (this.state.hasError) {
      return (
        <div className="min-h-screen flex items-center justify-center bg-[#F0F2F5] dark:bg-[#0B141A] p-6">
          <div className="max-w-md w-full rounded-2xl bg-white dark:bg-[#202C33] p-6 shadow-sm border border-[#E9EDEF] dark:border-[#2A3942]">
            <h1 className="text-lg font-semibold text-[#111B21] dark:text-[#E9EDEF]">
              Something went wrong
            </h1>
            <p className="mt-2 text-sm text-[#54656F] dark:text-[#8696A0] break-words">
              {this.state.message}
            </p>
            <button
              type="button"
              onClick={() => window.location.reload()}
              className="mt-5 w-full rounded-xl bg-[#008069] px-4 py-2.5 text-sm font-medium text-white hover:bg-[#017561] transition-colors cursor-pointer"
            >
              Reload AM CHATS
            </button>
          </div>
        </div>
      );
    }
    return this.props.children;
  }
}
