import { describe, expect, it } from 'vitest';
import { sanitizeHtml } from './sanitize';

describe('sanitizeHtml', () => {
  it('keeps links to verses and basic emphasis', () => {
    const html = 'Veja <a class="ref" data-ref="42.3.16.16" href="#cited-42-3-16">João 3:16</a> e <em>amor</em>.';
    expect(sanitizeHtml(html)).toBe(html);
  });

  it('removes scripts, handlers and javascript: links', () => {
    const out = sanitizeHtml('<p onclick="x()">a<script>alert(1)</script><a href="javascript:alert(1)">b</a><img src=x onerror=alert(1)></p>');
    expect(out).not.toMatch(/script|onclick|onerror|javascript:|<img/i);
    expect(out).toContain('a');
    expect(out).toContain('b');
  });

  it('unwraps unknown tags but keeps their text', () => {
    expect(sanitizeHtml('<div><font>texto</font></div>')).toBe('texto');
  });
});
