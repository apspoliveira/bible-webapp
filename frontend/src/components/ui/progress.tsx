import { Progress as P } from 'radix-ui';
import { cn } from '@/lib/utils';

const TONES = { primary: 'bg-primary', accent: 'bg-accent', success: 'bg-success' } as const;
const SIZES = { sm: 'h-1.5', md: 'h-2' } as const;

interface ProgressProps {
  /** 0 to 100 */
  value: number;
  /** Accessible name; required unless the bar only repeats a number shown beside it (`decorative`). */
  label?: string;
  tone?: keyof typeof TONES;
  size?: keyof typeof SIZES;
  /** Hidden from assistive technology, for a bar that repeats text already on screen. */
  decorative?: boolean;
  className?: string;
}

export function Progress({ value, label, tone = 'accent', size = 'md', decorative, className }: ProgressProps) {
  const clamped = Math.max(0, Math.min(100, value));
  const track = cn('relative w-full overflow-hidden rounded-full bg-surface-2', SIZES[size], className);
  const fill = cn('h-full rounded-full transition-[width] duration-500 ease-out', TONES[tone]);
  if (decorative) {
    return (
      <div className={track} aria-hidden>
        <div className={fill} style={{ width: `${clamped}%` }} />
      </div>
    );
  }
  return (
    <P.Root aria-label={label} value={clamped} className={track}>
      <P.Indicator className={fill} style={{ width: `${clamped}%` }} />
    </P.Root>
  );
}
