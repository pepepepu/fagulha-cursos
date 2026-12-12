import { CheckCircle, PlusCircle, SealCheck, SignOut } from "@phosphor-icons/react";
import { useState } from "react";
import { learnApi, type Enrollment, type EnrollmentType } from "../api/learn";
import { useConfirm } from "../dialog/ConfirmContext";
import { useToast } from "../toast/ToastContext";
import { Spinner } from "./Spinner";

const LABEL: Record<EnrollmentType, { cta: string; noun: string; done: string }> = {
  courses: { cta: "Matricule-se neste curso", noun: "curso", done: "Matrícula no curso confirmada" },
  modules: { cta: "Matricule-se neste módulo", noun: "módulo", done: "Matrícula no módulo confirmada" },
  formations: { cta: "Matricule-se nesta formação", noun: "formação", done: "Matrícula na formação confirmada" },
};

export function EnrollButton({
  type,
  id,
  title,
  enrollment,
  onChange,
}: {
  type: EnrollmentType;
  id: string;
  title: string;
  enrollment: Enrollment;
  onChange: () => void;
}) {
  const toast = useToast();
  const [busy, setBusy] = useState(false);
  const confirm = useConfirm();
  const label = LABEL[type];

  const run = async (enroll: boolean) => {
    setBusy(true);
    try {
      if (enroll) {
        await learnApi.enroll(type, id);
        toast.success(label.done, { description: title });
      } else {
        await learnApi.unenroll(type, id);
        toast.info("Matrícula cancelada", { description: "Seu progresso fica salvo caso você volte." });
      }
      onChange();
    } catch (err) {
      toast.error(err);
    } finally {
      setBusy(false);
    }
  };

  const askUnenroll = async () => {
    const ok = await confirm({
      title: `Cancelar matrícula neste ${label.noun}?`,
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
    if (ok) await run(false);
  };

  if (!enrollment.isEnrolled) {
    return (
      <button type="button" className="btn btn--primary btn--enroll" onClick={() => void run(true)} disabled={busy}>
        {busy ? <Spinner /> : <PlusCircle size={18} weight="bold" />} {busy ? "Matriculando…" : label.cta}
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
      <button type="button" className="btn btn--ghost" onClick={() => void askUnenroll()} disabled={busy}>
        {busy && <Spinner />}
        {busy ? "Cancelando…" : "Cancelar matrícula"}
      </button>
    </span>
  );
}
