import { NotebookPen } from 'lucide-react';
import { useState, type FormEvent } from 'react';
import { Link } from 'react-router';
import { toast } from 'sonner';
import { Button } from '@/components/ui/button';
import { Dialog, DialogContent, DialogTrigger } from '@/components/ui/dialog';
import { Field, Input, Select } from '@/components/ui/field';
import { addItem, addTopic, useTopics, type NewItem } from '@/lib/my-study';

const LAST = 'bible.myStudy.last';

/** Chooses the topic (or names a new one) and puts the item there. */
export function AddToStudyForm({ item, onDone }: { item: NewItem; onDone: () => void }) {
  const topics = useTopics();
  const [chosen, setChosen] = useState(() => localStorage.getItem(LAST) ?? '');
  const [name, setName] = useState('');
  const [text, setText] = useState('');
  const topicId = topics.some((t) => t.id === chosen) ? chosen : (topics[0]?.id ?? '');
  const submit = (event: FormEvent) => {
    event.preventDefault();
    if (!name.trim() && !topicId) return;
    try {
      const id = name.trim() ? addTopic(name).id : topicId;
      addItem(id, { ...item, text: text.trim() || item.text });
      localStorage.setItem(LAST, id);
      toast.success('Juntado ao seu estudo ✓');
      onDone();
    } catch {
      toast.error('Não foi possível guardar neste navegador (armazenamento cheio ou bloqueado).');
    }
  };
  return (
    <form onSubmit={submit} className="mt-4 grid gap-3">
      <p className="text-sm font-medium">{item.title}</p>
      {topics.length > 0 && (
        <Field label="Tema" htmlFor="mys-topic">
          <Select id="mys-topic" value={topicId} disabled={!!name.trim()} onChange={(e) => setChosen(e.target.value)}>
            {topics.map((t) => <option key={t.id} value={t.id}>{t.name}</option>)}
          </Select>
        </Field>
      )}
      <Field label={topics.length ? 'Ou um tema novo' : 'Nome do primeiro tema'} htmlFor="mys-new">
        <Input id="mys-new" value={name} onChange={(e) => setName(e.target.value)} placeholder="ex.: Sábado, Oração…" autoComplete="off" />
      </Field>
      <Field label="Nota (opcional)" htmlFor="mys-note">
        <Input id="mys-note" value={text} onChange={(e) => setText(e.target.value)} autoComplete="off" />
      </Field>
      <div className="flex flex-wrap items-center justify-between gap-2">
        <Link className="text-sm text-primary underline" to="/estudar/meu-estudo">Abrir O meu estudo</Link>
        <Button type="submit" variant="primary" disabled={!name.trim() && !topicId}>Juntar</Button>
      </div>
    </form>
  );
}

export function AddToStudy({ item, label = 'Juntar ao meu estudo' }: { item: NewItem; label?: string }) {
  const [open, setOpen] = useState(false);
  return (
    <Dialog open={open} onOpenChange={setOpen}>
      <DialogTrigger asChild>
        <Button size="sm" variant="secondary">
          <NotebookPen aria-hidden /> {label}
        </Button>
      </DialogTrigger>
      <DialogContent title="Juntar ao meu estudo">
        <AddToStudyForm item={item} onDone={() => setOpen(false)} />
      </DialogContent>
    </Dialog>
  );
}
