import 'reflect-metadata';
import { access, mkdir, readFile, writeFile } from 'node:fs/promises';
import { dirname, resolve, sep } from 'node:path';
import { loadConfig } from '../common/config/env';
import { encodeMediaWebp, type MediaProcessingSettings } from '../media/media.service';
import { PrismaService } from '../prisma/prisma.service';
import { SettingsService } from '../settings/settings.service';

/*
 * Creates the missing responsive WebP renditions (thumb/card/wide from
 * `media.processing`) for public images that were imported without them, e.g.
 * the 2172px logo seeded before renditions existed, or whose rendition rows point
 * at files that are not on disk (e.g. a database copied without its media
 * folder). The stored file is never changed; only `<name>-<rendition>.webp`
 * siblings are (re)written and recorded.
 *
 *   npm run backfill:media-renditions            # dry run: lists what would be made
 *   npm run backfill:media-renditions -- --apply # writes files + DB rows
 */

type Rendition = { url: string; width: number };

export function missingRenditions(
  width: number | null,
  existing: Record<string, Rendition>,
  rules: Array<{ name: string; width: number }>,
  onDisk: (name: string) => boolean = () => true,
): Array<{ name: string; width: number }> {
  if (!width) return [];
  return rules.filter((rule) => rule.width < width && !(existing[rule.name] && onDisk(rule.name)));
}

async function fileExists(path: string): Promise<boolean> {
  try { await access(path); return true; } catch { return false; }
}

export function renditionKey(storageKey: string, name: string): string {
  return storageKey.replace(/\.webp$/i, '') + `-${name}.webp`;
}

async function run(): Promise<void> {
  const apply = process.argv.includes('--apply');
  const config = loadConfig();
  const root = resolve(config.mediaRoot);
  const prisma = new PrismaService();
  await prisma.$connect();
  try {
    const rules = await new SettingsService(prisma).get<MediaProcessingSettings>('media.processing');
    const assets = await prisma.mediaAsset.findMany({
      where: { visibility: 'public', processingStatus: 'ready', mimeType: { in: ['image/webp', 'image/jpeg', 'image/png'] } },
      select: { id: true, storageKey: true, width: true, renditions: true },
    });
    console.log('DVB_MEDIA_RENDITIONS_BACKFILL');
    console.log(`MODE=${apply ? 'APPLY' : 'DRY_RUN'} ASSETS=${assets.length}`);
    let made = 0;
    for (const asset of assets) {
      const existing = (asset.renditions ?? {}) as Record<string, Rendition>;
      const source = resolve(root, asset.storageKey);
      if (!source.startsWith(`${root}${sep}`)) continue;
      const present = new Set<string>();
      for (const name of Object.keys(existing)) {
        if (await fileExists(resolve(root, renditionKey(asset.storageKey, name)))) present.add(name);
      }
      const todo = missingRenditions(asset.width, existing, rules.renditions, (name) => present.has(name));
      if (!todo.length) continue;
      if (!(await fileExists(source))) { console.log(`SKIP ${asset.id} missing file`); continue; }
      console.log(`${asset.id} ${asset.storageKey} ${asset.width}px -> ${todo.map((item) => item.name).join(',')}`);
      if (!apply) { made += todo.length; continue; }
      const buffer = await readFile(source);
      const next: Record<string, Rendition> = { ...existing };
      for (const rule of todo) {
        const variant = await encodeMediaWebp(buffer, rules, rule.width, false);
        const key = renditionKey(asset.storageKey, rule.name);
        const target = resolve(root, key);
        await mkdir(dirname(target), { recursive: true });
        await writeFile(target, variant.data);
        next[rule.name] = { url: `${config.mediaPublicBase}/${key}`, width: variant.width };
        made += 1;
      }
      await prisma.mediaAsset.update({ where: { id: asset.id }, data: { renditions: next as object } });
    }
    console.log(`RENDITIONS=${made}`);
    console.log('DVB_MEDIA_RENDITIONS_BACKFILL=PASS');
  } finally {
    await prisma.$disconnect();
  }
}

if (require.main === module) run().catch((error: unknown) => { console.error(error); process.exitCode = 1; });
