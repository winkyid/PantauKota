import React from 'react';
import { Button } from '@/src/components/ui/button';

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
    return {
      hasError: true,
      message: error.message || 'Terjadi gangguan saat memuat data aplikasi.',
    };
  }

  render() {
    if (this.state.hasError) {
      return (
        <div className="min-h-screen bg-background text-foreground flex items-center justify-center p-6">
          <div className="max-w-lg w-full rounded-xl border border-border bg-card p-6 space-y-4">
            <h2 className="text-lg font-semibold">Gangguan Sinkronisasi Data</h2>
            <p className="text-sm text-muted-foreground leading-relaxed">
              Sistem mendeteksi kesalahan saat membaca atau menulis data ke pusat informasi publik.
            </p>
            <pre className="text-xs font-mono bg-secondary p-3 rounded-md overflow-x-auto text-foreground">
              {this.state.message}
            </pre>
            <Button onClick={() => window.location.reload()}>Muat Ulang Aplikasi</Button>
          </div>
        </div>
      );
    }
    return this.props.children;
  }
}
