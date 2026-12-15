// PreToolUse-Hook: blockiert Semikolons und Gedankenstriche in neuen Texten unter content/.
// Erlaubt bleiben:
//  - Bis-Striche zwischen Zahlen ("16–63", "S. 58–59", "⅜–4")
//  - Verbindungsstriche zwischen zwei einzelnen Begriffen ("Inverter – Verdichter", "AB – Abluft")
//  - Fundstellen, Formeln und Lexikon-Begriffe: Zeilen mit "source", "where", "expression" oder "term"
// Bei Write auf bestehende Dateien und bei Edit zählen nur neue oder veränderte Zeilen.
// Auch als Modul nutzbar: import { problems } from './check-content-style.mjs'
import { readFileSync } from 'node:fs';
import { fileURLToPath } from 'node:url';
import { resolve } from 'node:path';

const NUM = '[0-9½¼¾⅓⅔⅛⅜⅝⅞]';
const rangeDash = new RegExp(`${NUM}\\s*[–—]\\s*${NUM}`, 'g');
const EXEMPT_KEYS = /"(source|where|expression|term)"\s*:/;
const CONJ = new Set(['und', 'oder', 'bzw.', 'sowie']);

// Ist der Strich an Position i ein Verbindungsstrich zwischen zwei Begriffen?
function isConnector(s, i) {
  const left = s.slice(0, i).match(/(\S+)\s+$/);
  const rightM = s.slice(i + 1).match(/^\s+(\S+)(.*)$/);
  if (!left || !rightM) return false;
  const [, rightWord, rest] = rightM;
  const startsUpper = (w) => /^[„"(]?[A-ZÄÖÜ0-9]/.test(w);
  if (!startsUpper(left[1]) || !startsUpper(rightWord)) return false;
  if (/[,:.;!?)]$/.test(left[1])) return false;
  if (/[,.;:)"“]$/.test(rightWord)) return true;
  const next = rest.match(/^\s+(\S+)/);
  if (!next) return true;
  if (/^[–—]$/.test(next[1])) return true;
  if (/^[(<>=≤≥×]/.test(next[1])) return true;
  return /^[a-zäöüß]/.test(next[1]) && !CONJ.has(next[1]);
}

export function problems(line) {
  if (EXEMPT_KEYS.test(line)) return [];
  const found = [];
  if (line.includes(';')) found.push('Semikolon');
  const s = line.replace(rangeDash, (m) => m.replace(/[–—]/, '~'));
  for (let i = 0; i < s.length; i++) {
    // Halbgeviertstrich nur mit Leerzeichen auf beiden Seiten ist ein Gedankenstrich.
    // Ohne Leerzeichen ist er Minus (–40 °C), Gleichspannung (24 V–), Code (–A) oder Paar (TC1–TC0).
    const spaced = /\s/.test(s[i - 1] ?? '') && /\s/.test(s[i + 1] ?? '');
    if (s[i] === '–' && !spaced) continue;
    if ((s[i] === '–' || s[i] === '—') && !isConnector(s, i)) {
      found.push('Gedankenstrich');
      break;
    }
  }
  return found;
}

const badLines = (text) =>
  String(text ?? '')
    .split(/\r?\n/)
    .map((l) => ({ l, p: problems(l) }))
    .filter((x) => x.p.length > 0);

// Zeilen vergleichen ohne Einrückung und angehängtes JSON-Komma
const norm = (l) => l.trim().replace(/,$/, '');
const newHits = (oldText, newText) => {
  const old = new Set(badLines(oldText).map((x) => norm(x.l)));
  return badLines(newText).filter((x) => !old.has(norm(x.l)));
};

function main() {
  const input = JSON.parse(readFileSync(0, 'utf8'));
  const tool = input.tool_name;
  const ti = input.tool_input ?? {};
  const filePath = String(ti.file_path ?? '').replace(/\\/g, '/');
  if (!/(^|\/)content\/.+\.(json|md)$/i.test(filePath)) return 0;

  let hits = [];
  if (tool === 'Write') {
    let existing = '';
    try {
      existing = readFileSync(ti.file_path, 'utf8');
    } catch {
      // neue Datei
    }
    hits = newHits(existing, ti.content);
  } else if (tool === 'Edit') {
    hits = newHits(ti.old_string, ti.new_string);
  } else if (tool === 'MultiEdit') {
    for (const e of ti.edits ?? []) hits.push(...newHits(e.old_string, e.new_string));
  }
  if (hits.length === 0) return 0;

  const list = hits
    .slice(0, 10)
    .map((x) => `  [${x.p.join(', ')}] ${x.l.trim().slice(0, 160)}`)
    .join('\n');
  process.stderr.write(
    `Stilregel für content/ verletzt (${filePath}):\n${list}\n` +
      'Keine Semikolons und keine Gedankenstriche in Texten. Stattdessen Punkt, Komma, Doppelpunkt, Klammer oder neuer Satz. ' +
      'Erlaubt sind Bis-Striche zwischen Zahlen (16–63), Verbindungsstriche zwischen zwei Begriffen (Inverter – Verdichter) ' +
      'und Fundstellen in source/where. Bitte Text umformulieren und erneut schreiben.\n',
  );
  return 2;
}

const self = fileURLToPath(import.meta.url).toLowerCase();
if (process.argv[1] && resolve(process.argv[1]).toLowerCase() === self) process.exit(main());
