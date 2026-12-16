import { toast } from 'sonner';

interface MemoItem {
  bookIdx: number;
  chapter: number;
  verseStart: number;
  verseEnd: number;
  [key: string]: unknown;
}

/** Adds passages to the memorisation list and offers to take exactly those back (Nielsen 3: user control). */
export function saveManyWithUndo(items: MemoItem[], onChange: () => void) {
  const memo = window.BibleMemoList!;
  const fresh = items.filter((i) => !memo.has(memo.makeKey(i.bookIdx, i.chapter, i.verseStart, i.verseEnd)));
  const res = memo.addMany(items);
  onChange();
  if (!res.addedCount) {
    toast.info('Todas estas passagens já estavam na lista de memorização.');
    return;
  }
  toast.success(`${res.addedCount} passagem(ns) adicionada(s) à lista de memorização (total: ${res.total}).`, {
    duration: 10000,
    action: {
      label: 'Anular',
      onClick: () => {
        fresh.forEach((i) => memo.remove(memo.makeKey(i.bookIdx, i.chapter, i.verseStart, i.verseEnd)));
        onChange();
        toast.info(`${fresh.length} passagem(ns) retirada(s) da lista.`);
      },
    },
  });
}

/** Toggles one passage; when it was added, the toast offers to undo. */
export function toggleWithUndo(item: MemoItem, label: string, onChange: () => void) {
  const memo = window.BibleMemoList!;
  const key = memo.makeKey(item.bookIdx, item.chapter, item.verseStart, item.verseEnd);
  const out = memo.toggle(item);
  onChange();
  toast.info(out.saved ? `${label} guardado na lista de memorização.` : `${label} removido da lista de memorização.`, {
    duration: 8000,
    action: {
      label: 'Anular',
      onClick: () => {
        if (memo.has(key) !== out.saved) memo.toggle(item);
        onChange();
      },
    },
  });
}
