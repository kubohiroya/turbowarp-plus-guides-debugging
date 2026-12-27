// SPDX-License-Identifier: MPL-2.0
// Localized lessons are derived from the Japanese source: story/locales/<locale>/*.yml only holds
// wording, so scenes, blocks, layout and guide targets cannot drift between languages.
import assert from 'node:assert/strict';
import {existsSync} from 'node:fs';
import {copyFile, mkdir, readFile, readdir, rm, writeFile} from 'node:fs/promises';
import path from 'node:path';
import YAML from 'yaml';
import {lessonManifest} from './lesson-dsl.ts';

export const locales = ['en'];
// Includes Japanese punctuation and full-width signs such as 「」 and ＋.
const japanese = /[\p{Script=Hiragana}\p{Script=Katakana}\p{Script=Han}\u3000-\u303f\uff01-\uff60]/u;
export const hasJapanese = (text: string) => japanese.test(text);

/** The spoken text without inline styles, as lessonManifest reads it. */
export const plain = (text: any): string => typeof text === 'string' ? text :
    text.map((run: any) => typeof run === 'string' ? run : run.span?.text ?? run.ruby.base).join('');
const styles = (text: any) => typeof text === 'string' ? [] : text.flatMap((run: any) => run.span ? [run.span.style] : []);

/** Exact-match translations. Every lookup is recorded so that leftovers can be reported. */
export class Catalog {
    private entries = new Map<string, string>();
    private used = new Set<string>();
    private where: string;
    constructor(where: string, ...groups: Array<Array<{ja: string; en: string}> | undefined>) {
        this.where = where;
        for (const {ja, en} of groups.flatMap(group => group ?? [])) {
            assert.ok(ja && en, `${where}: incomplete translation: ${ja}`);
            assert.ok(!hasJapanese(en), `${where}: untranslated text: ${en}`);
            assert.ok(!this.entries.has(ja) || this.entries.get(ja) === en, `${where}: conflicting translations: ${ja}`);
            this.entries.set(ja, en);
        }
    }
    text(ja: string): string {
        if (!hasJapanese(ja)) return ja;
        const found = this.entries.get(ja);
        assert.ok(found !== undefined, `${this.where}: no translation for: ${ja}`);
        this.used.add(ja);
        return found;
    }
    unused(group: Array<{ja: string}> = []) {return group.map(e => e.ja).filter(ja => !this.used.has(ja));}
}

/** Return the translation, unless its recorded Japanese no longer matches the source. */
export const current = (where: string, entry: any, source: string) => {
    assert.ok(entry, `${where}: missing translation`);
    assert.equal(entry.ja, source, `${where}: the Japanese source changed; review the translation, then update ja`);
    assert.ok(entry.en && !hasJapanese(plain(entry.en)), `${where}: untranslated text`);
    return entry.en;
};

/** Translate wording only. Speech is matched by anchor, everything else by exact text. */
export function localizeDocument(source: any, wording: any, catalog: Catalog, id: string) {
    const document = structuredClone(source), seen = new Set<string>();
    document.presentation.chatTitle = catalog.text(document.presentation.chatTitle);
    for (const speaker of Object.values(document.presentation.speakers) as any[]) speaker.name = catalog.text(speaker.name);
    for (const [name, value] of Object.entries(document.variables)) document.variables[name] = catalog.text(value as string);
    for (const action of Object.values(document.scenes).flat() as any[]) {
        const [command, value] = Object.entries(action)[0] as [string, any];
        if (command === 'broadcastMessageAndWait') action[command] = catalog.text(value);
        if (!command.endsWith('.say')) continue;
        const entry = wording.lines?.[value.anchor], where = `${id}: ${value.anchor}`;
        const text = current(where, entry, plain(value.text));
        assert.deepEqual(styles(text).sort(), styles(value.text).sort(), `${where}: inline styles differ`);
        value.text = text; seen.add(value.anchor);
        assert.equal(!!entry.figure, !!value.figure, `${where}: figure wording does not match the source`);
        for (const key of ['alt', 'caption']) if (value.figure?.[key])
            value.figure[key] = current(`${where}: figure ${key}`, entry.figure[key], value.figure[key]);
    }
    assert.deepEqual(Object.keys(wording.lines ?? {}).filter(anchor => !seen.has(anchor)), [], `${id}: translations for removed lines`);
    return document;
}

const englishGuide = (url: string) =>
    url.replace(/^(https:\/\/kubohiroya\.github\.io\/turbowarp-plus-guides-editor\/features\/(?:[\w-]+\/)?)(?=#|$)/, '$1index.en.html');

export function localizePresentation(source: any, catalog: Catalog) {
    const result = structuredClone(source);
    for (const actor of Object.values(result.actors) as any[]) actor.name = catalog.text(actor.name);
    for (const note of Object.values(result.annotations) as any[]) {
        if (note.stamp) note.stamp.alt = catalog.text(note.stamp.alt);
        for (const link of note.links ?? []) Object.assign(link, {label: catalog.text(link.label), url: englishGuide(link.url)});
    }
    result.operationWaits = Object.fromEntries(Object.entries(result.operationWaits).map(([message, spec]: [string, any]) =>
        [catalog.text(message), {...spec, message: catalog.text(spec.message)}]));
    return result;
}

/** Translate names, literals and notes. IDs stay as they are, so every reference still resolves. */
export function localizeSprite(source: any, catalog: Catalog) {
    const groups = ['variables', 'lists', 'broadcasts', 'blocks', 'comments'];
    const ids = new Set(groups.flatMap(group => Object.keys(source[group] ?? {})));
    const visit = (value: any): any => typeof value === 'string' ? (ids.has(value) ? value : catalog.text(value)) :
        Array.isArray(value) ? value.map(visit) :
        value && typeof value === 'object' ? Object.fromEntries(Object.entries(value).map(([key, child]) => [key, visit(child)])) : value;
    return visit(source);
}

export function localizeSvg(svg: string, entries: Array<{ja: string; en: string}>, where: string) {
    const catalog = new Catalog(where, entries);
    const xml = (text: string) => text.replaceAll('&', '&amp;').replaceAll('<', '&lt;').replaceAll('>', '&gt;');
    const result = svg.replace(/(<text\b[^>]*>)([^<]*)(<\/text>)/g, (_, open, text, close) => open + xml(catalog.text(text)) + close);
    assert.ok(!hasJapanese(result), `${where}: Japanese text outside <text>`);
    assert.deepEqual(catalog.unused(entries), [], `${where}: translations for removed labels`);
    return result;
}

export async function localizeCourse(root: string, locale: string, course: any) {
    const words = YAML.parse(await readFile(path.join(root, 'story/locales', locale, 'course.yml'), 'utf8'), {uniqueKeys: true});
    return {title: current(`${locale}: title`, words.title, course.title) as string,
        summary: current(`${locale}: summary`, words.summary, course.summary) as string};
}

/** One unit's wording together with the strings and lines every unit shares. */
export async function readUnit(folder: string, id: string) {
    const read = async (file: string) => YAML.parse(await readFile(path.join(folder, file), 'utf8'), {uniqueKeys: true});
    const [common, wording] = await Promise.all([read('common.yml'), read(id + '.yml')]);
    return {...wording, common: common.strings, lines: {...common.lines, ...wording.lines}};
}

/** Load the translated units and lay out their sources and figures under .tmp for the App builder. */
export async function readLocale(root: string, locale: string, lessons: any[], {draft = false} = {}) {
    const folder = path.join(root, 'story/locales', locale), storyRoot = path.join(root, '.tmp/locales', locale);
    const files = (await readdir(folder)).filter(file => file.endsWith('.yml') && !['common.yml', 'course.yml'].includes(file));
    assert.deepEqual(files.filter(file => !lessons.some(l => l.entry.id + '.yml' === file)), [], `${locale}: unknown units`);
    await rm(storyRoot, {recursive: true, force: true});
    const translated = [];
    for (const lesson of lessons.filter(l => files.includes(l.entry.id + '.yml'))) {
        const id = lesson.entry.id, wording = await readUnit(folder, id);
        const catalog = new Catalog(`${locale}/${id}`, wording.common, wording.strings);
        const document = localizeDocument(lesson.document, wording, catalog, id);
        const presentation = localizePresentation(lesson.presentation, catalog);
        const base = path.join(storyRoot, path.dirname(lesson.entry.source)), drawn = new Set<string>();
        for (const asset of Object.values(document.assets) as any[]) {
            if (asset.kind !== 'image') continue;
            const original = path.join(root, 'story', path.dirname(lesson.entry.source), asset.file);
            const redrawn = path.join(folder, asset.file), target = path.join(base, asset.file);
            await mkdir(path.dirname(target), {recursive: true});
            if (wording.figures?.[asset.file]) {
                drawn.add(asset.file);
                await writeFile(target, localizeSvg(await readFile(original, 'utf8'), wording.figures[asset.file], `${id}: ${asset.file}`));
            } else if (existsSync(redrawn)) {
                assert.ok(!hasJapanese(await readFile(redrawn, 'utf8')), `${id}: ${asset.file} still has Japanese text`);
                await copyFile(redrawn, target);
            } else {
                assert.ok(draft, `${id}: ${asset.file} has no ${locale} version; run figures:blocks -- --locale=${locale}`);
                console.warn(`DRAFT ${id}: Japanese ${asset.file}`);
                await copyFile(original, target);
            }
        }
        assert.deepEqual(Object.keys(wording.figures ?? {}).filter(file => !drawn.has(file)), [], `${id}: translations for removed figures`);
        const source = `# ${document.variables.title}\n# Generated from the Japanese source story/${lesson.entry.source} and story/locales/${locale}/${id}.yml.\n` +
            YAML.stringify(document, {lineWidth: 0, aliasDuplicateObjects: false});
        await writeFile(path.join(storyRoot, lesson.entry.source), source);
        translated.push({entry: lesson.entry, source, document, presentation, catalog, wording,
            manifest: lessonManifest(document, presentation)});
    }
    return {locale, storyRoot, lessons: translated, unusedStrings: () => translated.flatMap(l => l.catalog.unused(l.wording.strings))};
}
