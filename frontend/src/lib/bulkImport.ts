export type LessonRef = { id: string; title: string };

export type ParsedFlashcard = { front: string; back: string; lessonId: string | null };

export type ParseResult<T> = { items: T[]; errors: string[] };

const norm = (value: string) =>
  value
    .normalize("NFD")
    .replace(/[\u0300-\u036f]/g, "")
    .trim()
    .toLowerCase();

export function resolveLesson(value: unknown, lessons: LessonRef[]): { id: string | null; error?: string } {
  if (value === undefined || value === null || value === "") return { id: null };
  if (typeof value === "number" || (typeof value === "string" && /^\d+$/.test(value.trim()))) {
    const lesson = lessons[Number(value) - 1];
    return lesson ? { id: lesson.id } : { id: null, error: `aula ${value} não existe neste curso` };
  }
  if (typeof value === "string") {
    const lesson = lessons.find((l) => l.id === value || norm(l.title) === norm(value));
    return lesson ? { id: lesson.id } : { id: null, error: `aula "${value}" não encontrada` };
  }
  return { id: null, error: "valor de aula inválido" };
}

const pick = (obj: Record<string, unknown>, ...keys: string[]) => {
  for (const key of keys) if (obj[key] !== undefined) return obj[key];
  return undefined;
};

const asText = (value: unknown) => (typeof value === "string" ? value.trim() : "");

function parseJsonArray(text: string, key: string): { list: unknown[]; error?: string } {
  let data: unknown;
  try {
    data = JSON.parse(text);
  } catch (err) {
    return { list: [], error: `JSON inválido: ${err instanceof Error ? err.message : "erro de sintaxe"}` };
  }
  if (Array.isArray(data)) return { list: data };
  if (data && typeof data === "object" && Array.isArray((data as Record<string, unknown>)[key])) {
    return { list: (data as Record<string, unknown[]>)[key] ?? [] };
  }
  return { list: [], error: `Esperava uma lista [...] ou um objeto com "${key}": [...]` };
}

export function parseFlashcardsJson(text: string, lessons: LessonRef[]): ParseResult<ParsedFlashcard> {
  const { list, error } = parseJsonArray(text, "cards");
  if (error) return { items: [], errors: [error] };
  const items: ParsedFlashcard[] = [];
  const errors: string[] = [];
  list.forEach((raw, index) => {
    const n = index + 1;
    if (!raw || typeof raw !== "object") {
      errors.push(`Card ${n}: precisa ser um objeto`);
      return;
    }
    const obj = raw as Record<string, unknown>;
    const front = asText(pick(obj, "frente", "front"));
    const back = asText(pick(obj, "verso", "back"));
    if (!front || !back) {
      errors.push(`Card ${n}: "frente" e "verso" são obrigatórios`);
      return;
    }
    const lesson = resolveLesson(pick(obj, "aula", "lesson"), lessons);
    if (lesson.error) errors.push(`Card ${n}: ${lesson.error}`);
    items.push({ front, back, lessonId: lesson.id });
  });
  return { items, errors };
}

export function parseFlashcardsMarkdown(text: string, lessons: LessonRef[]): ParseResult<ParsedFlashcard> {
  const items: ParsedFlashcard[] = [];
  const errors: string[] = [];
  const blocks = text.replace(/\r\n?/g, "\n").split(/^##\s+/m).slice(1);
  if (blocks.length === 0) return { items, errors: ["Nenhum card encontrado: comece cada card com uma linha \"## Frente\""] };
  blocks.forEach((block, index) => {
    const n = index + 1;
    const newline = block.indexOf("\n");
    const front = (newline === -1 ? block : block.slice(0, newline)).trim();
    let back = newline === -1 ? "" : block.slice(newline + 1);
    let lessonId: string | null = null;
    const lessonLine = /^aula:\s*(.+)$/im.exec(back);
    if (lessonLine) {
      const lesson = resolveLesson(lessonLine[1]?.trim(), lessons);
      if (lesson.error) errors.push(`Card ${n}: ${lesson.error}`);
      lessonId = lesson.id;
      back = back.replace(lessonLine[0], "");
    }
    back = back.replace(/^\s*---\s*$/gm, "").trim();
    if (!front || !back) {
      errors.push(`Card ${n}: falta ${front ? "o verso" : "a frente"}`);
      return;
    }
    items.push({ front, back, lessonId });
  });
  return { items, errors };
}

export const looksLikeJson = (text: string) => /^\s*[[{]/.test(text);

export type ParsedQuiz = {
  title: string;
  description: string | null;
  isRequired: boolean;
  passPercent: number;
  shuffleQuestions: boolean;
  isPublished: boolean;
  lessonId: string | null;
  questions: {
    type: "MULTIPLE_CHOICE" | "TRUE_FALSE";
    promptMd: string;
    explanationMd: string | null;
    options: { text: string; isCorrect: boolean }[];
  }[];
};

const asBool = (value: unknown, fallback: boolean) => (typeof value === "boolean" ? value : fallback);

export function parseQuizzesJson(text: string, lessons: LessonRef[]): ParseResult<ParsedQuiz> {
  let data: unknown;
  try {
    data = JSON.parse(text);
  } catch (err) {
    return { items: [], errors: [`JSON inválido: ${err instanceof Error ? err.message : "erro de sintaxe"}`] };
  }
  const obj = data && typeof data === "object" && !Array.isArray(data) ? (data as Record<string, unknown>) : null;
  const wrapped = obj ? pick(obj, "questionarios", "quizzes") : undefined;
  const list: unknown[] = Array.isArray(data) ? data : Array.isArray(wrapped) ? wrapped : obj ? [obj] : [];
  if (list.length === 0) return { items: [], errors: ["Nenhum questionário encontrado no JSON"] };
  const items: ParsedQuiz[] = [];
  const errors: string[] = [];

  list.forEach((raw, qIndex) => {
    const label = `Questionário ${qIndex + 1}`;
    if (!raw || typeof raw !== "object") {
      errors.push(`${label}: precisa ser um objeto`);
      return;
    }
    const obj = raw as Record<string, unknown>;
    const title = asText(pick(obj, "titulo", "title"));
    if (!title) {
      errors.push(`${label}: "titulo" é obrigatório`);
      return;
    }
    const rawPass = pick(obj, "notaMinima", "passPercent");
    const passPercent = typeof rawPass === "number" ? Math.round(rawPass) : 70;
    if (passPercent < 0 || passPercent > 100) errors.push(`${label}: "notaMinima" precisa estar entre 0 e 100`);
    const lesson = resolveLesson(pick(obj, "aula", "lesson"), lessons);
    if (lesson.error) errors.push(`${label}: ${lesson.error}`);

    const rawQuestions = pick(obj, "questoes", "questions");
    if (!Array.isArray(rawQuestions) || rawQuestions.length === 0) {
      errors.push(`${label}: "questoes" precisa ter pelo menos uma questão`);
      return;
    }

    const questions: ParsedQuiz["questions"] = [];
    rawQuestions.forEach((rq, index) => {
      const qLabel = `${label}, questão ${index + 1}`;
      if (!rq || typeof rq !== "object") {
        errors.push(`${qLabel}: precisa ser um objeto`);
        return;
      }
      const q = rq as Record<string, unknown>;
      const promptMd = asText(pick(q, "enunciado", "prompt"));
      const explanation = asText(pick(q, "explicacao", "explanation"));
      const rawType = asText(pick(q, "tipo", "type")).toLowerCase();
      const isTrueFalse = ["vf", "verdadeiro_falso", "true_false", "verdadeiro/falso"].includes(rawType);
      if (!promptMd) {
        errors.push(`${qLabel}: "enunciado" é obrigatório`);
        return;
      }
      if (isTrueFalse) {
        const answer = pick(q, "resposta", "correta", "answer");
        if (typeof answer !== "boolean") {
          errors.push(`${qLabel}: em Verdadeiro/Falso, "resposta" precisa ser true ou false`);
          return;
        }
        questions.push({
          type: "TRUE_FALSE",
          promptMd,
          explanationMd: explanation || null,
          options: [
            { text: "Verdadeiro", isCorrect: answer },
            { text: "Falso", isCorrect: !answer },
          ],
        });
        return;
      }
      const rawOptions = pick(q, "alternativas", "options");
      if (!Array.isArray(rawOptions) || rawOptions.length < 2) {
        errors.push(`${qLabel}: "alternativas" precisa ter pelo menos 2 itens`);
        return;
      }
      const correctIndex = pick(q, "correta", "correct");
      const options = rawOptions.map((opt, i) => {
        if (typeof opt === "string") return { text: opt.trim(), isCorrect: correctIndex === i };
        const o = (opt ?? {}) as Record<string, unknown>;
        return { text: asText(pick(o, "texto", "text")), isCorrect: asBool(pick(o, "correta", "correct"), false) };
      });
      if (options.some((o) => !o.text)) {
        errors.push(`${qLabel}: há alternativa sem texto`);
        return;
      }
      if (options.filter((o) => o.isCorrect).length !== 1) {
        errors.push(`${qLabel}: marque exatamente uma alternativa correta`);
        return;
      }
      questions.push({ type: "MULTIPLE_CHOICE", promptMd, explanationMd: explanation || null, options });
    });

    if (questions.length === 0) return;
    items.push({
      title,
      description: asText(pick(obj, "descricao", "description")) || null,
      isRequired: asBool(pick(obj, "obrigatorio", "isRequired"), true),
      passPercent: Math.min(100, Math.max(0, passPercent)),
      shuffleQuestions: asBool(pick(obj, "embaralhar", "shuffleQuestions"), false),
      isPublished: asBool(pick(obj, "publicado", "isPublished"), false),
      lessonId: lesson.id,
      questions,
    });
  });

  return { items, errors };
}

export const FLASHCARD_MD_EXAMPLE = `## O que é um limite?
O valor de que $f(x)$ se aproxima quando $x \\to a$.
aula: 1

## Derivada de $x^n$
$$
\\frac{d}{dx}x^n = n\\,x^{n-1}
$$`;

export const FLASHCARD_JSON_EXAMPLE = `[
  {
    "frente": "Derivada de $\\\\sin x$",
    "verso": "$\\\\cos x$",
    "aula": 2
  },
  { "frente": "Integral de $1/x$", "verso": "$\\\\ln|x| + C$" }
]`;

export const QUIZ_JSON_EXAMPLE = `[
  {
    "titulo": "Revisão de limites",
    "descricao": "Treino rápido",
    "obrigatorio": true,
    "notaMinima": 70,
    "embaralhar": false,
    "publicado": false,
    "aula": 1,
    "questoes": [
      {
        "tipo": "multipla",
        "enunciado": "Quanto vale $\\\\lim_{x \\\\to 0} \\\\frac{\\\\sin x}{x}$?",
        "alternativas": ["$0$", "$1$", "$\\\\infty$"],
        "correta": 1,
        "explicacao": "Limite fundamental trigonométrico."
      },
      {
        "tipo": "vf",
        "enunciado": "Toda função contínua é derivável.",
        "resposta": false,
        "explicacao": "$|x|$ é contínua em 0 mas não é derivável."
      }
    ]
  }
]`;
