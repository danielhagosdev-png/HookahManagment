// Reusable error page — 404, 500, network errors.
// Can be used standalone or inside an error boundary.

import { useNavigate } from 'react-router-dom';

const MESSAGES = {
  404: "This page has floated away like smoke.",
  500: "Something went wrong on our end. We're on it.",
  network: "Can't reach the lounge server. Are you on the WiFi?",
};

export default function ErrorPage({ code = 404, message, showRetry, onRetry }) {
  const navigate = useNavigate();
  const text = message || MESSAGES[code] || MESSAGES[500];

  return (
    <div className="min-h-screen bg-slate-900 flex flex-col items-center justify-center p-8 text-center">
      <div className="text-7xl font-black text-slate-700 mb-2">{code}</div>
      <div className="text-3xl font-serif text-amber-400 mb-4">
        {code === 404 ? 'Page Not Found' : code === 500 ? 'Server Error' : 'Error'}
      </div>
      <p className="text-slate-400 max-w-md mb-8 leading-relaxed">{text}</p>
      <div className="flex gap-3 flex-wrap justify-center">
        <button
          onClick={() => navigate(-1)}
          className="px-5 py-2.5 rounded-lg bg-slate-700 hover:bg-slate-600 text-slate-200 text-sm font-medium"
        >
          ← Go Back
        </button>
        {showRetry && (
          <button
            onClick={onRetry || (() => window.location.reload())}
            className="px-5 py-2.5 rounded-lg bg-amber-500 hover:bg-amber-400 text-slate-900 text-sm font-semibold"
          >
            ↺ Retry
          </button>
        )}
        <button
          onClick={() => navigate('/')}
          className="px-5 py-2.5 rounded-lg border border-slate-600 hover:border-amber-500 text-slate-300 hover:text-amber-400 text-sm"
        >
          Go Home
        </button>
      </div>
    </div>
  );
}

// ── React Error Boundary ───────────────────────────────────────────────────────

import React from 'react';

export class ErrorBoundary extends React.Component {
  constructor(props) {
    super(props);
    this.state = { hasError: false, error: null };
  }

  static getDerivedStateFromError(error) {
    return { hasError: true, error };
  }

  componentDidCatch(error, info) {
    // eslint-disable-next-line no-console
    console.error('[ErrorBoundary]', error, info);
  }

  render() {
    if (this.state.hasError) {
      return (
        <div className="min-h-screen bg-slate-900 flex flex-col items-center justify-center p-8 text-center">
          <div className="text-7xl font-black text-slate-700 mb-2">500</div>
          <div className="text-3xl font-serif text-amber-400 mb-4">Something Went Wrong</div>
          <p className="text-slate-400 max-w-md mb-8">{this.state.error?.message || MESSAGES[500]}</p>
          <button
            onClick={() => { this.setState({ hasError: false, error: null }); window.location.reload(); }}
            className="px-5 py-2.5 rounded-lg bg-amber-500 hover:bg-amber-400 text-slate-900 font-semibold"
          >
            ↺ Reload
          </button>
        </div>
      );
    }
    return this.props.children;
  }
}
