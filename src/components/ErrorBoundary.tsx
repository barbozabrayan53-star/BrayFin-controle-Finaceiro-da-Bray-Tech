import { Component, type ErrorInfo, type ReactNode } from 'react';
import { AlertTriangle, RotateCcw } from 'lucide-react';
import { BrayLogo } from './BrayLogo';

interface Props {
  children: ReactNode;
}

interface State {
  hasError: boolean;
  message: string;
}

export class ErrorBoundary extends Component<Props, State> {
  state: State = {
    hasError: false,
    message: '',
  };

  static getDerivedStateFromError(error: Error): State {
    let message = error.message || 'Ocorreu um erro inesperado.';
    try {
      const parsed = JSON.parse(message) as { error?: string };
      if (parsed?.error) {
        if (parsed.error.includes('Quota exceeded')) {
          message = 'Limite diário gratuito do banco de dados atingido. Tente novamente amanhã.';
        } else if (parsed.error.includes('permission') || parsed.error.includes('PERMISSION')) {
          message = 'Sem permissão para acessar esses dados. Faça login novamente com sua conta Google.';
        } else {
          message = parsed.error;
        }
      }
    } catch {
      // Keep plain error message
    }
    return { hasError: true, message };
  }

  componentDidCatch(error: Error, info: ErrorInfo) {
    console.error('BrayFin ErrorBoundary:', error, info);
  }

  handleReload = () => {
    this.setState({ hasError: false, message: '' });
    window.location.reload();
  };

  render() {
    if (this.state.hasError) {
      return (
        <div className="min-h-screen bg-[#04070F] text-slate-100 flex items-center justify-center p-6">
          <div className="max-w-md w-full bg-[#0A1122] border border-[#1A2847] rounded-2xl p-8 text-center">
            <div className="flex justify-center mb-6">
              <BrayLogo size={40} wordmark="BrayFin" />
            </div>
            <div className="w-12 h-12 rounded-xl bg-rose-500/15 border border-rose-500/30 text-rose-400 flex items-center justify-center mx-auto mb-4">
              <AlertTriangle className="w-6 h-6" />
            </div>
            <h1 className="text-xl font-bold text-white mb-2">Algo saiu do esperado</h1>
            <p className="text-sm text-slate-400 mb-6 leading-relaxed">{this.state.message}</p>
            <button
              type="button"
              onClick={this.handleReload}
              className="inline-flex items-center justify-center gap-2 px-5 py-2.5 rounded-lg bg-[#1D72FF] hover:bg-[#2D7FFF] text-white text-sm font-semibold transition-colors cursor-pointer"
            >
              <RotateCcw className="w-4 h-4" />
              Recarregar aplicativo
            </button>
          </div>
        </div>
      );
    }
    return this.props.children;
  }
}
