import React from 'react';
import { createRoot } from 'react-dom/client';
import App from './App.tsx';
import './index.css';

declare global {
  interface Window {
    __EMO_MOUNTED__?: boolean;
  }
}

interface ErrorBoundaryState {
  hasError: boolean;
  message: string;
}

class AppErrorBoundary extends React.Component<
  { children: React.ReactNode },
  ErrorBoundaryState
> {
  constructor(props: { children: React.ReactNode }) {
    super(props);
    this.state = { hasError: false, message: '' };
  }

  static getDerivedStateFromError(error: Error): ErrorBoundaryState {
    return {
      hasError: true,
      message: error?.message || 'Unexpected rendering error',
    };
  }

  componentDidCatch(error: Error) {
    console.error('[EmoneyO ErrorBoundary]', error);
  }

  handleReload = () => {
    window.location.reload();
  };

  handleResetAndReload = () => {
    try {
      const keysToRemove: string[] = [];
      for (let i = 0; i < localStorage.length; i++) {
        const key = localStorage.key(i);
        if (key && key.startsWith('emo_') && key !== 'emo_incomplete_regs_v1') {
          keysToRemove.push(key);
        }
      }
      keysToRemove.forEach((k) => localStorage.removeItem(k));
      sessionStorage.clear();
    } catch {
      // ignore storage errors
    }
    window.location.replace(window.location.pathname + window.location.search);
  };

  render() {
    if (this.state.hasError) {
      return (
        <div className="min-h-[100dvh] flex items-center justify-center bg-slate-100 p-4">
          <div className="max-w-md w-full bg-white rounded-2xl border border-slate-200 shadow-xl p-6 text-center space-y-4">
            <div className="w-12 h-12 rounded-2xl bg-blue-50 text-blue-700 font-black text-xl flex items-center justify-center mx-auto border border-blue-200">
              E
            </div>
            <div>
              <h1 className="text-lg font-black text-slate-900">EmoneyO पेज रीस्टोर करें</h1>
              <p className="text-xs text-slate-600 mt-1 leading-relaxed">
                पुराने ब्राउज़र कैश या अस्थायी त्रुटि के कारण स्क्रीन लोड नहीं हो सकी। आपका सेव किया हुआ डेटा सुरक्षित है।
              </p>
            </div>
            {this.state.message && (
              <p className="text-[11px] text-rose-700 bg-rose-50 border border-rose-200 rounded-xl p-2.5 break-words text-left">
                {this.state.message}
              </p>
            )}
            <div className="flex flex-col gap-2 pt-1">
              <button
                type="button"
                onClick={this.handleReload}
                className="w-full py-2.5 px-4 rounded-xl bg-blue-600 hover:bg-blue-700 text-white text-xs font-black transition-colors cursor-pointer"
              >
                पेज रीलोड करें (Reload)
              </button>
              <button
                type="button"
                onClick={this.handleResetAndReload}
                className="w-full py-2.5 px-4 rounded-xl bg-slate-100 hover:bg-slate-200 text-slate-700 text-xs font-bold border border-slate-200 transition-colors cursor-pointer"
              >
                सेशन कैश रीसेट करके खोलें
              </button>
            </div>
          </div>
        </div>
      );
    }
    return this.props.children;
  }
}

// Purge legacy localStorage database records (app now uses live central server database only)
try {
  if (typeof window !== 'undefined' && window.localStorage) {
    const staleKeys: string[] = [];
    for (let i = 0; i < window.localStorage.length; i++) {
      const k = window.localStorage.key(i);
      if (k && k.startsWith('emo_')) staleKeys.push(k);
    }
    staleKeys.forEach((k) => window.localStorage.removeItem(k));
  }
} catch {
  // ignore storage errors
}

const rootEl = document.getElementById('root');
if (rootEl) {
  window.__EMO_MOUNTED__ = true;
  createRoot(rootEl).render(
    <AppErrorBoundary>
      <App />
    </AppErrorBoundary>
  );
}
