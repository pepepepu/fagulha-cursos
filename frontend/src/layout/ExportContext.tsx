import { createContext, useContext, useEffect, useMemo, useState, type ReactNode } from "react";

type Exportable = { title: string; markdown: string };

type ExportContextValue = {
  exportable: Exportable | null;
  setExportable: (value: Exportable | null) => void;
};

const ExportContext = createContext<ExportContextValue | null>(null);

export function ExportProvider({ children }: { children: ReactNode }) {
  const [exportable, setExportable] = useState<Exportable | null>(null);
  const value = useMemo(() => ({ exportable, setExportable }), [exportable]);
  return <ExportContext.Provider value={value}>{children}</ExportContext.Provider>;
}

export function useExportContext() {
  const context = useContext(ExportContext);
  if (!context) throw new Error("useExportContext precisa estar dentro de <ExportProvider>");
  return context;
}

export function useExportable(title: string | undefined, markdown: string | undefined) {
  const { setExportable } = useExportContext();

  useEffect(() => {
    if (!title || markdown === undefined) {
      setExportable(null);
      return;
    }
    setExportable({ title, markdown });
    return () => setExportable(null);
  }, [title, markdown, setExportable]);
}
