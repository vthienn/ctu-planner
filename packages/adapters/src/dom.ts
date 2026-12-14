import { parseHTML } from 'linkedom';

export function cleanText(input: string | null | undefined): string {
  return (input ?? '').replace(/\u00a0/g, ' ').replace(/\s+/g, ' ').trim();
}

export function parseDocument(html: string): Document {
  const { document } = parseHTML(html);
  return document as unknown as Document;
}

export function isLoginPageHtml(html: string): boolean {
  const lower = html.toLowerCase();
  if (lower.includes('name="txtusername"') || lower.includes('name=txtusername')) return true;
  if (lower.includes('name="txtpassword"') || lower.includes('name=txtpassword')) return true;
  if (lower.includes('dangnhap') && lower.includes('type="password"')) return true;
  return false;
}

export function parseNumberLoose(raw: string): number | undefined {
  const cleaned = cleanText(raw).replace(',', '.');
  if (!cleaned) return undefined;
  const n = Number(cleaned);
  return Number.isFinite(n) ? n : undefined;
}
