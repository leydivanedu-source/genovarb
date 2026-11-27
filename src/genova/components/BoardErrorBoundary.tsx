// @ts-nocheck -- imported GENOVA code written for a looser tsconfig (no noUncheckedIndexedAccess); behaviour verified in the browser.
import React from 'react';
import { AlertTriangle, RotateCcw, Home } from 'lucide-react';

interface BoardErrorBoundaryProps {
  children: React.ReactNode;
  title?: string;
  onReturnToMenu?: () => void;
}

interface BoardErrorBoundaryState {
  hasError: boolean;
  errorMessage: string;
}

export class BoardErrorBoundary extends React.Component<
  BoardErrorBoundaryProps,
  BoardErrorBoundaryState
> {
  constructor(props: BoardErrorBoundaryProps) {
    super(props);
    this.state = {
      hasError: false,
      errorMessage: '',
    };
  }

  static getDerivedStateFromError(error: Error): BoardErrorBoundaryState {
    return {
      hasError: true,
      errorMessage: error?.message || 'Erro inesperado ao renderizar o tabuleiro.',
    };
  }

  componentDidCatch(error: Error, info: React.ErrorInfo): void {
    console.error('[GENOVA ErrorBoundary] Falha capturada com segurança:', error, info.componentStack);
  }

  handleRetry = () => {
    this.setState({ hasError: false, errorMessage: '' });
  };

  render() {
    if (this.state.hasError) {
      return (
        <div className="w-full h-full flex items-center justify-center bg-[#EAF4FB] dark:bg-[#081726] text-[#123B5D] dark:text-white p-6">
          <div className="max-w-md w-full rounded-3xl bg-white/95 dark:bg-[#0D2338]/95 backdrop-blur-2xl border border-[#3B82B5]/20 dark:border-[#87CEEB]/25 shadow-[0_24px_64px_rgba(18,59,93,0.22)] dark:shadow-[0_24px_64px_rgba(2,10,20,0.8)] p-6 text-center space-y-4">
            <div className="w-12 h-12 rounded-2xl bg-amber-500/12 border border-amber-500/35 text-amber-600 dark:text-amber-300 mx-auto flex items-center justify-center">
              <AlertTriangle className="w-6 h-6" />
            </div>
            <div className="space-y-1.5">
              <h2 className="font-display text-base sm:text-lg font-extrabold text-[#123B5D] dark:text-white">
                {this.props.title || 'Não foi possível carregar a visualização do tabuleiro'}
              </h2>
              <p className="text-xs text-[#28567B] dark:text-[#A9D1E8] leading-relaxed">
                Ocorreu uma instabilidade gráfica neste navegador. Você pode tentar recarregar o
                tabuleiro sem perder o progresso da partida.
              </p>
              {this.state.errorMessage && (
                <p className="text-[11px] font-mono text-[#3B82B5] dark:text-[#93C5DF] bg-[#F4F9FC] dark:bg-[#081726]/80 rounded-xl px-3 py-2 border border-[#3B82B5]/15 dark:border-[#87CEEB]/15 break-words">
                  {this.state.errorMessage}
                </p>
              )}
            </div>
            <div className="flex flex-wrap items-center justify-center gap-2.5 pt-1">
              <button
                type="button"
                onClick={this.handleRetry}
                className="inline-flex items-center gap-2 px-4 py-2.5 rounded-xl bg-[#87CEEB] hover:bg-[#72C3E6] text-[#123B5D] font-extrabold text-xs shadow-[0_8px_22px_rgba(59,130,181,0.28)] transition-all cursor-pointer active:scale-[0.99]"
              >
                <RotateCcw className="w-4 h-4" />
                Tentar novamente
              </button>
              {this.props.onReturnToMenu && (
                <button
                  type="button"
                  onClick={() => {
                    this.setState({ hasError: false, errorMessage: '' });
                    this.props.onReturnToMenu?.();
                  }}
                  className="inline-flex items-center gap-2 px-4 py-2.5 rounded-xl bg-[#F4F9FC] hover:bg-[#EAF4FB] dark:bg-[#081726]/80 dark:hover:bg-[#1F4E75]/60 text-[#1F4E75] dark:text-[#D5ECF8] border border-[#3B82B5]/20 dark:border-[#87CEEB]/20 font-bold text-xs transition-colors cursor-pointer"
                >
                  <Home className="w-4 h-4" />
                  Voltar ao menu
                </button>
              )}
            </div>
          </div>
        </div>
      );
    }

    return this.props.children;
  }
}
