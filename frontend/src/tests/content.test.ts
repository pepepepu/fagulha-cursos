import { describe, expect, it } from "vitest";
import { youtubeId } from "../components/MarkdownRenderer";
import { blankQuestion, blankQuiz, quizProblems } from "../components/teacher/quizForm";
import {
  FLASHCARD_JSON_EXAMPLE,
  FLASHCARD_MD_EXAMPLE,
  looksLikeJson,
  parseFlashcardsJson,
  parseFlashcardsMarkdown,
  parseQuizzesJson,
  QUIZ_JSON_EXAMPLE,
} from "../lib/bulkImport";
import { lessonToFile, safeFileName } from "../lib/markdownExport";
import { applyEdit, formatSelection, type MarkdownFormat } from "../lib/markdownFormat";
import { parseMarkdown } from "../lib/markdownImport";
import { cleanMarkdown, cleanText, normalizeForSearch } from "../lib/sanitize";

const lessons = [
  { id: "l1", title: "Limites" },
  { id: "l2", title: "Derivação" },
];

describe("importação em lote", () => {
  it("aceita os exemplos mostrados na tela", () => {
    const md = parseFlashcardsMarkdown(FLASHCARD_MD_EXAMPLE, lessons);
    expect(md.errors).toEqual([]);
    expect(md.items.map((card) => card.lessonId)).toEqual(["l1", null]);

    const json = parseFlashcardsJson(FLASHCARD_JSON_EXAMPLE, lessons);
    expect(json.errors).toEqual([]);
    expect(json.items[0]).toEqual({ front: "Derivada de $\\sin x$", back: "$\\cos x$", lessonId: "l2" });

    const quizzes = parseQuizzesJson(QUIZ_JSON_EXAMPLE, lessons);
    expect(quizzes.errors).toEqual([]);
    expect(quizzes.items[0]).toMatchObject({ isRequired: true, passPercent: 70, isPublished: false, lessonId: "l1" });
    expect(quizzes.items[0]?.questions.map((q) => q.options.findIndex((o) => o.isCorrect))).toEqual([1, 1]);
  });

  it("encontra a aula por número ou título, sem depender de acento", () => {
    const { items } = parseFlashcardsMarkdown("## A\nverso\naula: derivacao\n\n## B\nverso\naula: 1", lessons);
    expect(items.map((card) => card.lessonId)).toEqual(["l2", "l1"]);
  });

  it("aponta o item com problema", () => {
    expect(parseFlashcardsMarkdown("sem cards", lessons).errors).toHaveLength(1);
    expect(parseFlashcardsMarkdown("## Só a frente", lessons).errors).toEqual(["Card 1: falta o verso"]);
    expect(parseFlashcardsJson('[{"frente":"a","verso":"b","aula":9}]', lessons).errors[0]).toContain("aula 9");
    expect(parseFlashcardsJson("{", lessons).errors[0]).toContain("JSON inválido");
  });

  it("recusa questão sem exatamente uma alternativa correta", () => {
    const quiz = (question: object) => JSON.stringify({ titulo: "Q", questoes: [question] });
    const noAnswer = parseQuizzesJson(quiz({ enunciado: "?", alternativas: ["a", "b"] }), lessons);
    expect(noAnswer.items).toHaveLength(0);
    expect(noAnswer.errors[0]).toContain("exatamente uma");
    const badBoolean = parseQuizzesJson(quiz({ tipo: "vf", enunciado: "?", resposta: "sim" }), lessons);
    expect(badBoolean.errors[0]).toContain("true ou false");
  });

  it("distingue JSON de Markdown", () => {
    expect([looksLikeJson(' [{"a":1}]'), looksLikeJson("## Frente")]).toEqual([true, false]);
  });
});

describe("arquivos Markdown", () => {
  it("lê o título do frontmatter ou do primeiro cabeçalho", () => {
    expect(parseMarkdown('---\ntitle: "Aula 1"\n---\n\nTexto')).toEqual({ title: "Aula 1", content: "Texto\n" });
    expect(parseMarkdown("# **Limites**\r\n\r\nTexto").title).toBe("Limites");
    expect(parseMarkdown("Texto").title).toBeNull();
  });

  it("exporta com nome seguro e título no topo", () => {
    expect(lessonToFile("Derivação: regras", "Texto")).toEqual({
      name: "derivacao-regras",
      content: "# Derivação: regras\n\nTexto\n",
    });
    expect(lessonToFile("Outro", "# Já tem\n\nTexto").content).toBe("# Já tem\n\nTexto\n");
    expect([safeFileName("a/b:c", "nota"), safeFileName("  ", "nota")]).toEqual(["a-b-c", "nota"]);
  });
});

describe("barra de formatação", () => {
  const run = (value: string, start: number, end: number, format: MarkdownFormat) => {
    const edit = formatSelection(value, start, end, format);
    const result = applyEdit(value, edit);
    return [result, result.slice(edit.selectFrom, edit.selectTo)];
  };
  const bold: MarkdownFormat = { kind: "wrap", before: "**", after: "**", placeholder: "texto" };

  it("envolve a seleção ou insere um texto de exemplo", () => {
    expect(run("um dois", 3, 7, bold)).toEqual(["um **dois**", "dois"]);
    expect(run("", 0, 0, bold)).toEqual(["**texto**", "texto"]);
  });

  it("aplica prefixo em todas as linhas selecionadas", () => {
    const ordered: MarkdownFormat = { kind: "line", prefix: (i) => `${i + 1}. `, placeholder: "item" };
    expect(run("a\nb\nc", 2, 5, ordered)[0]).toBe("a\n1. b\n2. c");
  });

  it("seleciona o endereço do link e escolhe entre código em linha e bloco", () => {
    expect(run("ver site", 4, 8, { kind: "link" })).toEqual(["ver [site](https://)", "https://"]);
    expect(run("x = 1", 0, 5, { kind: "code" })).toEqual(["`x = 1`", "x = 1"]);
    expect(run("a\nb", 0, 3, { kind: "code" })).toEqual(["\n```\na\nb\n```\n", "a\nb"]);
  });
});

describe("limpeza de texto", () => {
  it("remove HTML perigoso e preserva Markdown e LaTeX", () => {
    expect(cleanText("  Olá <b>mundo</b><script>x()</script> ")).toBe("Olá mundo");
    expect(cleanMarkdown("a\r\n<script>x()</script>$x<y$")).toBe("a\n$x<y$");
    expect(normalizeForSearch("Equações, EDO I")).toBe("equacoesedoi");
  });

  it("reconhece apenas links do YouTube", () => {
    expect(youtubeId("https://youtu.be/dQw4w9WgXcQ")).toBe("dQw4w9WgXcQ");
    expect(youtubeId("https://exemplo.com/watch?v=dQw4w9WgXcQ")).toBeNull();
  });
});

describe("formulário de questionário", () => {
  it("lista o que impede salvar", () => {
    const quiz = blankQuiz();
    expect(quizProblems(quiz)).toEqual([
      "Dê um título ao questionário.",
      "Questão 1: escreva o enunciado.",
      "Questão 1: há alternativa vazia.",
    ]);
    expect(quizProblems({ ...quiz, title: "Q", questions: [], isPublished: true })).toHaveLength(1);
    const question = { ...blankQuestion(), promptMd: "?", options: [{ text: "a", isCorrect: false }, { text: "b", isCorrect: false }] };
    expect(quizProblems({ ...quiz, title: "Q", questions: [question] })).toEqual(["Questão 1: marque a alternativa correta."]);
  });
});
