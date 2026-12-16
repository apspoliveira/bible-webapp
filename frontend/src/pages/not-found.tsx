import { Link } from 'react-router';
import { Button } from '@/components/ui/button';

export function NotFoundPage() {
  return (
    <div className="mx-auto flex max-w-md flex-col items-center px-6 py-24 text-center">
      <h1 className="font-serif text-2xl font-semibold">Página não encontrada</h1>
      <p className="mt-3 text-muted">Este endereço não corresponde a nenhuma ferramenta. Use a pesquisa ou volte ao início.</p>
      <Button asChild variant="primary" className="mt-6">
        <Link to="/">Voltar ao início</Link>
      </Button>
    </div>
  );
}
