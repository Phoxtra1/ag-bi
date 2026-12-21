import React from "react";
import { AlertTriangle, Compass, Home, RefreshCw } from "lucide-react";

type Props = {
  children: React.ReactNode;
  resetKey?: string;
};

type State = {
  hasError: boolean;
  error: Error | null;
};

export class ErrorBoundary extends React.Component<Props, State> {
  state: State = {
    hasError: false,
    error: null,
  };

  static getDerivedStateFromError(error: Error): State {
    return { hasError: true, error };
  }

  componentDidCatch(error: Error, info: React.ErrorInfo) {
    console.error("Application render error:", error, info.componentStack);
  }

  componentDidUpdate(prevProps: Props) {
    if (this.state.hasError && prevProps.resetKey !== this.props.resetKey) {
      this.setState({ hasError: false, error: null });
    }
  }

  private handleReset = () => {
    this.setState({ hasError: false, error: null });
  };

  private handleReload = () => {
    window.location.reload();
  };

  private handleHome = () => {
    this.setState({ hasError: false, error: null });
    window.location.assign("/");
  };

  render() {
    if (!this.state.hasError) {
      return this.props.children;
    }

    const message = this.state.error?.message || "An unexpected rendering error occurred.";

    return (
      <div
        className="flex min-h-[100dvh] w-full flex-col items-center justify-center px-4 py-8 text-[#241638]"
        style={{
          background:
            "radial-gradient(circle at 15% 15%, rgba(118,80,200,0.08), transparent 36%), radial-gradient(circle at 85% 85%, rgba(56,32,82,0.07), transparent 40%), #faf9fd",
        }}
        role="alert"
      >
        <div className="mb-6 flex items-center gap-3">
          <span className="grid h-9 w-9 place-items-center rounded-full bg-[#241638] text-[#c9b8ff] shadow-sm">
            <Compass size={19} />
          </span>
          <span className="leading-tight">
            <b className="block text-sm font-bold tracking-[0.14em] text-[#241638]">INFO SOLUTION</b>
            <small className="block text-[10px] font-semibold tracking-[0.18em] text-[#5935a8]">
              BY AMINEVA GLOBAL
            </small>
          </span>
        </div>

        <div className="w-full max-w-md rounded-2xl border border-[#e2d9ee] bg-white p-7 text-center shadow-[0_20px_50px_rgba(36,22,56,0.12)]">
          <div className="mx-auto mb-4 grid h-11 w-11 place-items-center rounded-full bg-[#fff0ee] text-[#a44840]">
            <AlertTriangle size={22} />
          </div>
          <h1 className="text-lg font-bold text-[#241638]">Something went wrong</h1>
          <p className="mt-2 text-xs leading-relaxed text-[#5c6270]">
            This page encountered an unexpected error and could not be displayed. You can try again, reload the page, or return home.
          </p>
          <div className="mt-4 rounded-lg border border-[#f0ebf6] bg-[#faf9fd] px-3 py-2 text-left font-mono text-[11px] text-[#4b3a5a] break-words">
            {message}
          </div>
          <div className="mt-5 flex flex-wrap items-center justify-center gap-2">
            <button
              type="button"
              onClick={this.handleReset}
              className="inline-flex h-9 items-center gap-1.5 rounded-lg bg-[#7650c8] px-4 text-xs font-semibold text-white transition hover:bg-[#5935a8]"
            >
              Try again
            </button>
            <button
              type="button"
              onClick={this.handleReload}
              className="inline-flex h-9 items-center gap-1.5 rounded-lg border border-[#e2d9ee] bg-white px-4 text-xs font-semibold text-[#241638] transition hover:bg-[#f5f1fc]"
            >
              <RefreshCw size={13} /> Reload
            </button>
            <button
              type="button"
              onClick={this.handleHome}
              className="inline-flex h-9 items-center gap-1.5 rounded-lg border border-[#e2d9ee] bg-white px-4 text-xs font-semibold text-[#241638] transition hover:bg-[#f5f1fc]"
            >
              <Home size={13} /> Home
            </button>
          </div>
        </div>
      </div>
    );
  }
}
