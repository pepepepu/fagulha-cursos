const CONTROL_CHARS = /[\u0000-\u0008\u000B\u000C\u000E-\u001F\u007F​-‍﻿]/g;
const DANGEROUS_BLOCKS = /<\s*(script|style|iframe|object|embed|noscript|template)\b[^>]*>[\s\S]*?<\s*\/\s*\1\s*>/gi;
const HTML_TAGS = /<\/?[a-z!][^>]*>/gi;
const DANGEROUS_SCHEMES = /\b(?:javascript|vbscript|data)\s*:/gi;

export function cleanText(value: string): string {
  return value
    .normalize("NFC")
    .replace(CONTROL_CHARS, "")
    .replace(DANGEROUS_BLOCKS, "")
    .replace(HTML_TAGS, "")
    .replace(DANGEROUS_SCHEMES, "")
    .replace(/\s+/g, " ")
    .trim();
}

export function cleanEmail(value: string): string {
  return value.replace(CONTROL_CHARS, "").replace(/\s+/g, "").toLowerCase();
}

export function cleanMarkdown(value: string): string {
  return value.normalize("NFC").replace(/\r\n?/g, "\n").replace(CONTROL_CHARS, "").replace(DANGEROUS_BLOCKS, "");
}

export const stripDiacritics = (value: string) => value.normalize("NFD").replace(/[\u0300-\u036f]/g, "");

export const normalizeForSearch = (value: string) =>
  stripDiacritics(value)
    .toLowerCase()
    .replace(/[^a-z0-9]/g, "");
