import { formatFractions, type FractionStyle } from './fractions'

// Wendet die gewählte Bruch-Schreibweise auf den angezeigten Text der ganzen App an.
// Brüche stehen in Inhalten, Tabellen, Auswahllisten und Skizzen. Statt jede Stelle einzeln
// umzubauen, schreibt ein MutationObserver die Textknoten direkt um. Er ändert nur den Inhalt
// vorhandener Knoten (nie die Knoten selbst), daher kommt React damit zurecht.

/** Hier wird nichts umgeschrieben: Eingaben, Code und bewusst beide Schreibweisen zeigende Stellen */
const SKIP_TEXT = 'script,style,textarea,input,[contenteditable],[data-keep-fractions]'
const SKIP_ATTRIBUTES = '[data-keep-fractions]'
const ATTRIBUTES = ['aria-label', 'title', 'placeholder', 'alt']

interface Memo {
  /** Text, wie React ihn gesetzt hat */
  original: string
  /** Text, wie er zuletzt angezeigt wurde */
  rendered: string
}

// Der Originaltext bleibt gemerkt, damit ein Wechsel der Schreibweise immer vom Original ausgeht
const textMemo = new WeakMap<Text, Memo>()
const attributeMemo = new WeakMap<Element, Map<string, Memo>>()

function rewrite(current: string, memo: Memo | undefined, style: FractionStyle): Memo | undefined {
  const original = memo && memo.rendered === current ? memo.original : current
  const rendered = formatFractions(original, style)
  if (!memo && rendered === original) return undefined
  return { original, rendered }
}

function applyText(node: Text, style: FractionStyle) {
  const parent = node.parentElement
  if (!parent || parent.closest(SKIP_TEXT)) return
  const memo = rewrite(node.data, textMemo.get(node), style)
  if (!memo) return
  textMemo.set(node, memo)
  if (node.data !== memo.rendered) node.data = memo.rendered
}

function applyAttribute(element: Element, name: string, style: FractionStyle) {
  const current = element.getAttribute(name)
  if (current === null || element.closest(SKIP_ATTRIBUTES)) return
  const memos = attributeMemo.get(element)
  const memo = rewrite(current, memos?.get(name), style)
  if (!memo) return
  if (memos) memos.set(name, memo)
  else attributeMemo.set(element, new Map([[name, memo]]))
  if (current !== memo.rendered) element.setAttribute(name, memo.rendered)
}

function applyTree(root: Node, style: FractionStyle) {
  if (root.nodeType === Node.TEXT_NODE) {
    applyText(root as Text, style)
    return
  }
  if (!(root instanceof Element)) return
  const walker = document.createTreeWalker(root, NodeFilter.SHOW_TEXT)
  for (let node = walker.nextNode(); node; node = walker.nextNode()) applyText(node as Text, style)
  const selector = ATTRIBUTES.map((name) => `[${name}]`).join(',')
  for (const element of [root, ...root.querySelectorAll(selector)]) {
    for (const name of ATTRIBUTES) applyAttribute(element, name, style)
  }
}

/** Schreibt alles unter root einmal um und hält es danach aktuell. Rückgabe beendet die Beobachtung. */
export function observeFractionNotation(root: Element, style: FractionStyle): () => void {
  applyTree(root, style)
  const observer = new MutationObserver((mutations) => {
    for (const mutation of mutations) {
      if (mutation.type === 'characterData') applyText(mutation.target as Text, style)
      else if (mutation.type === 'attributes' && mutation.attributeName)
        applyAttribute(mutation.target as Element, mutation.attributeName, style)
      else mutation.addedNodes.forEach((node) => applyTree(node, style))
    }
  })
  observer.observe(root, {
    subtree: true,
    childList: true,
    characterData: true,
    attributes: true,
    attributeFilter: ATTRIBUTES,
  })
  return () => observer.disconnect()
}
