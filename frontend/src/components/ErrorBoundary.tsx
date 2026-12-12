import { CloudSlash, House, SmileySad } from "@phosphor-icons/react";
import { Component, type ErrorInfo, type ReactNode } from "react";
import { useLocation } from "react-router";
import { FallbackScreen, ReloadButton } from "./FallbackScreen";

type Props = {
  children: ReactNode;
  resetKey?: string;
};
type State = { error: Error | null };

export class ErrorBoundary extends Component<Props, State> {
  state: State = { error: null };

  static getDerivedStateFromError(error: Error): State {
    return { error };
  }

  componentDidCatch(error: Error, info: ErrorInfo) {
    console.error("[Fagulha] Erro inesperado na interface:", error, info.componentStack);
  }

  componentDidUpdate(prev: Props) {
    if (this.state.error && prev.resetKey !== this.props.resetKey) this.setState({ error: null });
  }

  render() {
    const { error } = this.state;
    if (!error) return this.props.children;

    const staleBuild = /dynamically imported module|Importing a module script failed|Loading chunk/i.test(
      error.message,
    );
    const offline = typeof navigator !== "undefined" && !navigator.onLine;

    const actions = (
      <>
        <a href="#/" className="btn" onClick={() => this.setState({ error: null })}>
          <House size={18} /> Ir para o início
        </a>
        <ReloadButton />
      </>
    );

    if (offline) {
      return (
        <FallbackScreen
          icon={CloudSlash}
          title="Você está sem conexão"
          description="Verifique a internet e recarregue. Seu progresso salvo continua lá."
          actions={actions}
        />
      );
    }

    return (
      <FallbackScreen
        icon={SmileySad}
        title={staleBuild ? "Tem uma versão nova da Fagulha" : "Algo deu errado por aqui"}
        description={
          staleBuild
            ? "Recarregue a página para usar a versão mais recente."
            : "Não foi culpa sua. Recarregue a página ou volte ao início; seu progresso salvo não se perde."
        }
        actions={actions}
        details={import.meta.env.DEV ? `${error.name}: ${error.message}\n\n${error.stack ?? ""}` : undefined}
      />
    );
  }
}

export function RouteErrorBoundary({ children }: { children: ReactNode }) {
  const { pathname } = useLocation();
  return <ErrorBoundary resetKey={pathname}>{children}</ErrorBoundary>;
}
