import { CheckCircle, PlusCircle, SealCheck, SignOut } from "@phosphor-icons/react";
import { learnApi, type Enrollment, type EnrollmentType } from "../api/learn";
import { useConfirm } from "../dialog/ConfirmContext";
import { useAction } from "../hooks/useAction";
import { useToast } from "../toast/ToastContext";
import { Spinner } from "./Spinner";

const LABEL: Record<EnrollmentType, { cta: string; where: string; done: string }> = {
  courses: { cta: "Matricule-se neste curso", where: "neste curso", done: "Matrícula no curso confirmada" },
  modules: { cta: "Matricule-se neste módulo", where: "neste módulo", done: "Matrícula no módulo confirmada" },
  formations: { cta: "Matricule-se nesta formação", where: "nesta formação", done: "Matrícula na formação confirmada" },
};

export function EnrollButton({
  type,
  id,
  title,
  enrollment,
}: {
  type: EnrollmentType;
  id: string;
  title: string;
  enrollment: Enrollment;
}) {
  const toast = useToast();
  const confirm = useConfirm();
  const label = LABEL[type];

  const [enroll, enrolling] = useAction(async () => {
    await learnApi.enroll(type, id);
    toast.success(label.done, { description: title });
  });

  const [unenroll, leaving] = useAction(async () => {
    await learnApi.unenroll(type, id);
    toast.info("Matrícula cancelada", { description: "Seu progresso fica salvo caso você volte." });
  });

  const askUnenroll = async () => {
    const ok = await confirm({
      title: `Cancelar matrícula ${label.where}?`,
      description: (
        <>
          Você deixa de ver <strong>{title}</strong> na sua página inicial. Seu progresso fica salvo caso você volte.
        </>
      ),
      confirmLabel: "Cancelar matrícula",
      cancelLabel: "Manter matrícula",
      tone: "danger",
      icon: SignOut,
    });
    if (ok) await unenroll();
  };

  if (!enrollment.isEnrolled) {
    return (
      <button type="button" className="btn btn--primary btn--enroll" onClick={() => void enroll()} disabled={enrolling}>
        {enrolling ? <Spinner /> : <PlusCircle size={18} weight="bold" />} {enrolling ? "Matriculando…" : label.cta}
      </button>
    );
  }

  if (!enrollment.isDirect) {
    return (
      <span className="enroll-badge" title="Incluído em uma matrícula sua num nível acima">
        <SealCheck size={18} weight="fill" /> Incluído na sua matrícula
      </span>
    );
  }

  return (
    <span className="enroll-row">
      <span className="enroll-badge">
        <CheckCircle size={18} weight="fill" /> Matriculado
      </span>
      <button type="button" className="btn btn--ghost" onClick={() => void askUnenroll()} disabled={leaving}>
        {leaving && <Spinner />}
        {leaving ? "Cancelando…" : "Cancelar matrícula"}
      </button>
    </span>
  );
}
