import React from 'react';
import { ShieldAlert, RotateCcw } from 'lucide-react';

interface ErrorBoundaryState {
  hasError: boolean;
  message: string;
}

export class ErrorBoundary extends React.Component<
  { children: React.ReactNode },
  ErrorBoundaryState
> {
  constructor(props: { children: React.ReactNode }) {
    super(props);
    this.state = { hasError: false, message: '' };
  }

  static getDerivedStateFromError(error: Error): ErrorBoundaryState {
    let readable = 'Сталася непередбачена помилка під час взаємодії з базою даних.';
    try {
      const parsed = JSON.parse(error.message);
      if (parsed && parsed.error) {
        if (String(parsed.error).toLowerCase().includes('permission')) {
          readable = 'Недостатньо прав доступу для виконання цієї операції в базі даних.';
        } else {
          readable = String(parsed.error);
        }
      }
    } catch {
      if (error.message) {
        readable = error.message;
      }
    }
    return { hasError: true, message: readable };
  }

  render() {
    if (this.state.hasError) {
      return (
        <div className="min-h-screen bg-[#050506] text-zinc-100 flex items-center justify-center p-6">
          <div className="max-w-lg w-full chrome-surface border border-zinc-700/60 p-8 space-y-5">
            <div className="flex items-center gap-3 text-zinc-200">
              <ShieldAlert className="w-6 h-6 text-zinc-300 shrink-0" />
              <h2 className="font-gothic text-2xl font-bold tracking-wide chrome-text">
                Збій системи STAR famQ
              </h2>
            </div>
            <p className="text-sm text-zinc-400 leading-relaxed">{this.state.message}</p>
            <button
              type="button"
              onClick={() => window.location.reload()}
              className="chrome-button inline-flex items-center gap-2 px-5 py-2.5 text-sm font-semibold transition-transform active:scale-[0.98] whitespace-nowrap"
            >
              <RotateCcw className="w-4 h-4" />
              Оновити сторінку
            </button>
          </div>
        </div>
      );
    }

    return this.props.children;
  }
}
