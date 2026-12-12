import { ArrowRight, BookOpenText, Envelope, Lock, Moon, Path, Sun, Timer, User } from "@phosphor-icons/react";
import { useRef, useState, type FormEvent, type MouseEvent } from "react";
import { Link, Navigate, useLocation, useNavigate } from "react-router";
import { safeRedirect } from "../../auth/redirect";
import { useAuth } from "../../auth/useAuth";
import { Grainient } from "../../components/Grainient";
import { GradualBlur } from "../../components/GradualBlur";
import { EDGE_BLUR } from "../../components/ScrollPane";
import { IconButton } from "../../components/IconButton";
import { PasswordInput } from "../../components/PasswordInput";
import { LogoMark } from "../../layout/Logo";
import { enterFrom, gsap, lockTransitions, RISE, STAGGER, stagger, useGSAP } from "../../lib/motion";
import { cleanEmail, cleanText } from "../../lib/sanitize";
import { useTheme } from "../../theme/ThemeContext";
import { useToast } from "../../toast/ToastContext";
import { Spinner } from "../../components/Spinner";

type Mode = "login" | "register";

const COPY: Record<Mode, { title: string; subtitle: string; submit: string; busy: string }> = {
  login: {
    title: "Que bom te ver de novo",
    subtitle: "Entre para continuar de onde parou.",
    submit: "Entrar",
    busy: "Entrando…",
  },
  register: {
    title: "Comece a estudar hoje",
    subtitle: "Crie sua conta em menos de um minuto.",
    submit: "Criar conta",
    busy: "Criando…",
  },
};

/*
 * Cores do fundo Grainient, derivadas da paleta "fagulha" (styles/tokens.css).
 * A primeira é o --bg de cada tema, para as bordas se fundirem à página; as demais
 * são tons do laranja primário e do âmbar secundário, médios o bastante para o card de vidro seguir legível.
 */
const GRAINIENT_COLORS: Record<"light" | "dark", string[]> = {
  light: ["#f9f8f6", "#f7dccf", "#f1b39b", "#f4cf98", "#ea8a6b"],
  dark: ["#121110", "#2a1912", "#5a2a1b", "#5f3e12", "#a8452d"],
};

const FEATURES = [
  { icon: Path, title: "Trilhas com começo, meio e fim", text: "Formações, módulos e cursos em ordem." },
  { icon: BookOpenText, title: "Leitura confortável", text: "Aulas em Markdown, feitas para ler sem cansar." },
  { icon: Timer, title: "Foco de verdade", text: "Pomodoro e modo foco a um clique." },
];

export function AuthScreen({ mode }: { mode: Mode }) {
  const { user, login, register } = useAuth();
  const { theme, toggleTheme } = useTheme();
  const toast = useToast();
  const navigate = useNavigate();
  const location = useLocation();
  const from = (location.state as { from?: unknown } | null)?.from;

  const [name, setName] = useState("");
  const [email, setEmail] = useState("");
  const [password, setPassword] = useState("");
  const [submitting, setSubmitting] = useState(false);

  const rootRef = useRef<HTMLDivElement>(null);

  useGSAP(
    () => {
      return lockTransitions(rootRef.current, () =>
        gsap.from(".auth__reveal", enterFrom({ stagger: stagger(STAGGER * 1.4) })),
      );
    },
    { scope: rootRef },
  );

  useGSAP(
    () => {
      gsap.from(".auth__fields > *, .auth__heading > *", enterFrom({ y: RISE / 2, stagger: stagger(STAGGER) }));
    },
    { scope: rootRef, dependencies: [mode], revertOnUpdate: true },
  );

  if (user) return <Navigate to={safeRedirect(from, user.role)} replace />;

  async function handleSubmit(event: FormEvent) {
    event.preventDefault();
    if (submitting) return;
    setSubmitting(true);
    try {
      const safeEmail = cleanEmail(email);
      const signedIn =
        mode === "login"
          ? await login({ email: safeEmail, password })
          : await register({ name: cleanText(name), email: safeEmail, password });
      const first = signedIn.name.split(" ")[0];
      toast.success(mode === "login" ? `Olá de novo, ${first}!` : `Conta criada. Bem-vindo, ${first}!`);
      navigate(safeRedirect(from, signedIn.role), { replace: true });
    } catch (err) {
      toast.error(err);
    } finally {
      setSubmitting(false);
    }
  }

  const copy = COPY[mode];

  /* Durante o envio, trocar entre Entrar e Criar conta fica bloqueado
     (nada de requisições repetidas ou formulário trocando no meio). */
  const lockedLink = submitting
    ? {
        "aria-disabled": true,
        tabIndex: -1,
        onClick: (event: MouseEvent<HTMLAnchorElement>) => event.preventDefault(),
      }
    : {};

  return (
    <div ref={rootRef} className="auth scroll-area">
      <div className="auth__backdrop" aria-hidden="true">
        <Grainient
          colors={GRAINIENT_COLORS[theme === "dark" ? "dark" : "light"]}
          angle={135}
          flow={0.9}
          scale={1.2}
          speed={0.7}
          silk={0.3}
          grainAmount={theme === "dark" ? 0.06 : 0.05}
          grainSize={1.2}
          stir={0.7}
          clickSwirl={false}
        />
      </div>

      <header className="auth__top">
        <Link to="/login" className="auth__logo" aria-label="fagulha">
          <LogoMark />
          <span>fagulha</span>
        </Link>
        <IconButton glass label={theme === "dark" ? "Usar tema claro" : "Usar tema escuro"} onClick={toggleTheme}>
          {theme === "dark" ? <Sun size={20} /> : <Moon size={20} />}
        </IconButton>
      </header>

      <div className="auth__layout">
        <section className="auth__story" aria-label="Sobre a plataforma">
          <p className="auth__headline auth__reveal">
            Aprender com calma, <em>um passo de cada vez.</em>
          </p>
          <ul className="auth__features">
            {FEATURES.map(({ icon: Icon, title, text }) => (
              <li key={title} className="auth__feature auth__reveal">
                <span className="auth__feature-icon" aria-hidden="true">
                  <Icon size={20} weight="duotone" />
                </span>
                <span className="auth__feature-text">
                  <strong>{title}</strong>
                  <span>{text}</span>
                </span>
              </li>
            ))}
          </ul>
        </section>

        <div className="auth__card glass-panel auth__reveal">
          <nav
            className="auth__tabs"
            data-mode={mode}
            data-disabled={submitting || undefined}
            aria-label="Entrar ou criar conta"
          >
            <span className="auth__tabs-indicator" aria-hidden="true" />
            <Link
              to="/login"
              replace
              state={location.state}
              aria-current={mode === "login" ? "page" : undefined}
              {...lockedLink}
            >
              Entrar
            </Link>
            <Link
              to="/register"
              replace
              state={location.state}
              aria-current={mode === "register" ? "page" : undefined}
              {...lockedLink}
            >
              Criar conta
            </Link>
          </nav>

          <div className="auth__card-scroll">
            <div className="auth__card-body">
              <div className="auth__heading">
                <h1 className="auth__title">{copy.title}</h1>
                <p className="auth__subtitle">{copy.subtitle}</p>
              </div>

              <form className="auth__form" onSubmit={handleSubmit} aria-busy={submitting}>
                {/* Enquanto a requisição corre, o fieldset desabilita todos os campos de uma vez. */}
                <fieldset className="auth__fields" disabled={submitting}>
                  {mode === "register" && (
                    <label className="field">
                      <span className="field__label">Nome</span>
                      <span className="input-wrap input-wrap--icon">
                        <User className="input-wrap__icon" size={18} aria-hidden="true" />
                        <input
                          className="input"
                          value={name}
                          onChange={(e) => setName(e.target.value)}
                          onBlur={() => setName((v) => cleanText(v))}
                          autoComplete="name"
                          placeholder="Como podemos te chamar?"
                          minLength={2}
                          maxLength={100}
                          required
                        />
                      </span>
                    </label>
                  )}

                  <label className="field">
                    <span className="field__label">E-mail</span>
                    <span className="input-wrap input-wrap--icon">
                      <Envelope className="input-wrap__icon" size={18} aria-hidden="true" />
                      <input
                        className="input"
                        type="email"
                        inputMode="email"
                        value={email}
                        onChange={(e) => setEmail(e.target.value)}
                        onBlur={() => setEmail((v) => cleanEmail(v))}
                        autoComplete="email"
                        placeholder="voce@email.com"
                        maxLength={254}
                        required
                      />
                    </span>
                  </label>

                  <PasswordInput
                    label={mode === "register" ? "Senha (mínimo 8 caracteres)" : "Senha"}
                    icon={Lock}
                    value={password}
                    onChange={(e) => setPassword(e.target.value)}
                    autoComplete={mode === "register" ? "new-password" : "current-password"}
                    placeholder={mode === "register" ? "Crie uma senha" : "Sua senha"}
                    minLength={mode === "register" ? 8 : 1}
                    maxLength={128}
                    required
                  />
                </fieldset>

                <button type="submit" className="btn btn--primary btn--lg btn--block btn--glow" disabled={submitting}>
                  {submitting && <Spinner />}
                  {submitting ? copy.busy : copy.submit}
                  {!submitting && <ArrowRight size={18} weight="bold" />}
                </button>
              </form>

              <p className="auth__alt" data-disabled={submitting || undefined}>
                {mode === "login" ? "Ainda não tem conta? " : "Já tem conta? "}
                <Link to={mode === "login" ? "/register" : "/login"} replace state={location.state} {...lockedLink}>
                  {mode === "login" ? "Crie agora" : "Entre aqui"}
                </Link>
              </p>
            </div>
            <GradualBlur position="top" {...EDGE_BLUR.top} autoHide zIndex={2} />
            <GradualBlur position="bottom" {...EDGE_BLUR.bottom} autoHide zIndex={2} />
          </div>
        </div>
      </div>
    </div>
  );
}
