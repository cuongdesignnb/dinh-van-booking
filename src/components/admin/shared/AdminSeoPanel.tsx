'use client';

import { AlertTriangle, CheckCircle2, CircleAlert, Link2 } from 'lucide-react';
import { useState } from 'react';
import { schemaStatus, MIN_SUBSTANTIVE_TEXT, type SchemaInputs } from '@/lib/seo/schema-rules';
import { fullSeoTitle, useSeoContext } from './useSeoContext';

type Props = {
  kind: SchemaInputs['kind'];
  title: string;
  metaTitle: string;
  metaDescription: string;
  /** Current public path (null = slug not generated yet). */
  path: string | null;
  hasCover: boolean;
  bodyText: string;
  noindex: boolean;
  schema?: Pick<SchemaInputs, 'propertyKind' | 'roomTypeCount' | 'itineraryDays' | 'authorName' | 'exactCoordinates'>;
  /** Cover image for the social preview; `alt` (when known) is checked for ALT text. */
  cover?: { url?: string | null; alt?: string | null } | null;
  /** Rich body (TipTap JSON): image ALT, heading order and internal links are checked. */
  bodyDocument?: unknown;
  /** Other items of the same kind, for duplicate title/description/slug warnings. */
  others?: Array<{ id: string; title: string; slug?: string | null; metaTitle?: string | null; metaDescription?: string | null }>;
  selfId?: string | null;
  slug?: string | null;
};

type DocNode = { type?: string; text?: string; attrs?: Record<string, unknown>; marks?: Array<{ type?: string; attrs?: Record<string, unknown> }>; content?: DocNode[] };

/** Images without ALT, heading levels in order, and links found in a TipTap document. */
export function inspectDocument(document: unknown): { imagesWithoutAlt: number; headings: number[]; links: string[] } {
  const result = { imagesWithoutAlt: 0, headings: [] as number[], links: [] as string[] };
  const walk = (node: DocNode | undefined) => {
    if (!node || typeof node !== 'object') return;
    if (node.type === 'image' && !(typeof node.attrs?.alt === 'string' && node.attrs.alt.trim())) result.imagesWithoutAlt += 1;
    if (node.type === 'heading' && typeof node.attrs?.level === 'number') result.headings.push(node.attrs.level);
    for (const mark of node.marks ?? []) if (mark.type === 'link' && typeof mark.attrs?.href === 'string') result.links.push(mark.attrs.href);
    for (const child of node.content ?? []) walk(child);
  };
  walk(document as DocNode);
  result.links = [...new Set(result.links)];
  return result;
}

const fold = (value: string | null | undefined) => (value ?? '').trim().toLocaleLowerCase('vi');

const TITLE_MAX = 60;
const DESCRIPTION_MIN = 70;
const DESCRIPTION_MAX = 160;

/**
 * Read-only SEO panel: Google-style preview, canonical/robots preview, warnings
 * (never blocks saving a draft) and the structured data the page will emit.
 * JSON-LD is generated from typed DB fields; there is no free JSON-LD input.
 */
export function AdminSeoPanel({ kind, title, metaTitle, metaDescription, path, hasCover, bodyText, noindex, schema, cover, bodyDocument, others = [], selfId, slug }: Props) {
  const context = useSeoContext();
  const [linkReport, setLinkReport] = useState<{ checking: boolean; broken: string[]; checked: number } | null>(null);
  const doc = inspectDocument(bodyDocument);
  const shownTitle = fullSeoTitle(metaTitle.trim() || title.trim(), context);
  const description = metaDescription.trim();
  const textLength = bodyText.replace(/\s+/g, ' ').trim().length;
  const url = path ? `${context.origin ?? ''}${path}` : null;

  const warnings: string[] = [];
  if (!metaTitle.trim()) warnings.push('Tiêu đề SEO đang trống (sẽ dùng tiêu đề nội dung).');
  if (shownTitle.length > TITLE_MAX) warnings.push(`Tiêu đề hiển thị dài ${shownTitle.length} ký tự (nên ≤ ${TITLE_MAX}).`);
  if (!description) warnings.push('Mô tả SEO đang trống.');
  else if (description.length < DESCRIPTION_MIN) warnings.push(`Mô tả SEO quá ngắn (${description.length} ký tự, nên ${DESCRIPTION_MIN}–${DESCRIPTION_MAX}).`);
  else if (description.length > DESCRIPTION_MAX) warnings.push(`Mô tả SEO quá dài (${description.length} ký tự, nên ≤ ${DESCRIPTION_MAX}).`);
  if (description && description.toLocaleLowerCase('vi') === (metaTitle.trim() || title.trim()).toLocaleLowerCase('vi')) warnings.push('Mô tả SEO trùng tiêu đề.');
  if (!hasCover) warnings.push('Chưa có ảnh đại diện (dùng làm ảnh chia sẻ OG/Twitter).');
  if (!path) warnings.push('Chưa Generate đường dẫn: chưa thể xuất bản.');
  if (noindex) warnings.push('Đang bật noindex: trang sẽ không vào Google và sitemap.');
  if (textLength < MIN_SUBSTANTIVE_TEXT) warnings.push(`Nội dung mỏng (${textLength} ký tự, cần ≥ ${MIN_SUBSTANTIVE_TEXT} để được index và có schema).`);
  if (hasCover && cover && cover.alt !== undefined && !cover.alt?.trim()) warnings.push('Ảnh đại diện chưa có mô tả ảnh (ALT): điền trong Thư viện ảnh.');
  if (doc.imagesWithoutAlt) warnings.push(`${doc.imagesWithoutAlt} ảnh trong nội dung chưa có mô tả ảnh (ALT).`);
  if (doc.headings.includes(1)) warnings.push('Nội dung có Tiêu đề 1 (H1): trang đã có H1 là tiêu đề bài, hãy dùng H2/H3.');
  const jump = doc.headings.findIndex((level, index) => index > 0 ? level > doc.headings[index - 1] + 1 : level > 2);
  if (jump >= 0) warnings.push(`Tiêu đề nhảy cấp (H${jump > 0 ? doc.headings[jump - 1] : 1} → H${doc.headings[jump]}): dùng H2 rồi mới đến H3.`);
  const peers = others.filter((item) => item.id !== selfId);
  const sameTitle = peers.find((item) => fold(item.metaTitle || item.title) && fold(item.metaTitle || item.title) === fold(metaTitle || title));
  if (sameTitle) warnings.push(`Tiêu đề SEO trùng với “${sameTitle.title}”.`);
  const sameDescription = description && peers.find((item) => fold(item.metaDescription) === fold(description));
  if (sameDescription) warnings.push(`Mô tả SEO trùng với “${sameDescription.title}”.`);
  const sameSlug = slug && peers.find((item) => fold(item.slug) === fold(slug));
  if (sameSlug) warnings.push(`Đường dẫn trùng với “${sameSlug.title}”.`);
  const internalLinks = doc.links.filter((href) => href.startsWith('/') && !href.startsWith('//'));

  const checkLinks = async () => {
    setLinkReport({ checking: true, broken: [], checked: 0 });
    const broken: string[] = [];
    await Promise.all(internalLinks.map(async (href) => {
      try {
        const response = await fetch(href.split('#')[0], { method: 'HEAD', redirect: 'follow', cache: 'no-store' });
        if (response.status >= 400) broken.push(`${href} (${response.status})`);
      } catch {
        broken.push(`${href} (không truy cập được)`);
      }
    }));
    setLinkReport({ checking: false, broken, checked: internalLinks.length });
  };

  const status = schemaStatus({ kind, hasSlug: !!path, hasCover, bodyTextLength: textLength, noindex, ...schema });
  const missingSchema = status.filter((item) => !item.ok && item.note?.startsWith('thiếu'));
  if (missingSchema.length) warnings.push(`Schema thiếu dữ liệu: ${missingSchema.map((item) => `${item.type} (${item.note})`).join('; ')}.`);

  const robots = noindex
    ? 'noindex, follow (nội dung này tắt lập chỉ mục)'
    : context.indexingAllowed ? 'index, follow' : 'noindex, follow (toàn site chưa được Owner bật index)';

  return <section className="admin-seo-panel" aria-labelledby={`seo-panel-${kind}`} data-testid="seo-panel">
    <h4 id={`seo-panel-${kind}`}>SEO: xem trước và kiểm tra</h4>
    <div className="admin-seo-panel__serp" aria-label="Xem trước kết quả Google">
      <span className="admin-seo-panel__serp-url">{url ?? 'Chưa có đường dẫn'}</span>
      <strong className="admin-seo-panel__serp-title">{shownTitle || 'Chưa có tiêu đề'}</strong>
      <span className="admin-seo-panel__serp-desc">{description || 'Chưa có mô tả SEO.'}</span>
    </div>
    <dl className="admin-seo-panel__facts">
      <dt>Canonical</dt>
      <dd>{path ? <code>{url}</code> : 'Chưa có (chưa Generate đường dẫn)'}</dd>
      <dt>Robots</dt>
      <dd>{robots}</dd>
      <dt>Ảnh OG</dt>
      <dd>{hasCover ? 'Ảnh đại diện (1200×630 trở lên là đẹp nhất)' : 'Chưa có: dùng ảnh chia sẻ mặc định của thương hiệu'}</dd>
    </dl>
    <div className="admin-seo-panel__social" aria-label="Xem trước khi chia sẻ Facebook/Zalo">
      {/* eslint-disable-next-line @next/next/no-img-element -- preview of the library file or the static default */}
      <img src={hasCover && cover?.url ? cover.url : '/og/cucphuongtravel-1200x630.jpg'} alt="" width={300} height={157} loading="lazy" />
      <span className="admin-seo-panel__social-domain">{(context.origin ?? '').replace(/^https?:\/\//, '').toUpperCase()}</span>
      <strong>{shownTitle || 'Chưa có tiêu đề'}</strong>
      <span>{description || 'Chưa có mô tả SEO.'}</span>
    </div>
    {warnings.length > 0 && <ul className="admin-seo-panel__warnings" data-testid="seo-warnings">
      {warnings.map((warning) => <li key={warning}><AlertTriangle size={14} aria-hidden="true" /> {warning}</li>)}
    </ul>}
    {internalLinks.length > 0 && <div className="admin-seo-panel__links">
      <button type="button" className="abtn abtn--ghost abtn--sm" onClick={() => void checkLinks()} disabled={linkReport?.checking}>
        <Link2 size={14} aria-hidden="true" /> {linkReport?.checking ? 'Đang kiểm tra…' : `Kiểm tra ${internalLinks.length} liên kết nội bộ`}
      </button>
      {linkReport && !linkReport.checking && (linkReport.broken.length
        ? <ul className="admin-seo-panel__warnings">{linkReport.broken.map((item) => <li key={item}><AlertTriangle size={14} aria-hidden="true" /> Liên kết lỗi: {item}</li>)}</ul>
        : <p className="ahint">Cả {linkReport.checked} liên kết nội bộ đều mở được.</p>)}
    </div>}
    <div className="admin-seo-panel__schema" data-testid="seo-schema-status">
      <strong>Schema (JSON-LD tự sinh từ dữ liệu)</strong>
      <ul>
        {status.map((item) => <li key={item.type} className={item.ok ? 'is-ok' : 'is-missing'}>
          {item.ok ? <CheckCircle2 size={14} aria-hidden="true" /> : <CircleAlert size={14} aria-hidden="true" />}
          <span>{item.ok ? '✓' : '!'} {item.type}{item.note ? `: ${item.note}` : ''}</span>
        </li>)}
      </ul>
    </div>
  </section>;
}
