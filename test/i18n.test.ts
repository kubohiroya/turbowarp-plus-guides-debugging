// SPDX-License-Identifier: MPL-2.0
import assert from 'node:assert/strict';
import {test} from 'node:test';
import {readFile, readdir} from 'node:fs/promises';
import {fileURLToPath} from 'node:url';
import path from 'node:path';
import YAML from 'yaml';
import {strFromU8, unzipSync} from 'fflate';
import {readCourse} from '../scripts/lesson-dsl.ts';
import {Catalog, hasJapanese, locales, localizeDocument, localizeSprite, localizeSvg, readUnit} from '../scripts/i18n.ts';

const root = fileURLToPath(new URL('../', import.meta.url));
const {course, lessons} = await readCourse(root);
const project = async (file: string) => {
    const files = unzipSync(await readFile(path.join(root, file)));
    return {files, json: JSON.parse(strFromU8(files['project.json']!))};
};
const load = async (locale: string, id: string) => {
    const wording = await readUnit(path.join(root, 'story/locales', locale), id);
    return {wording, catalog: new Catalog(id, wording.common, wording.strings)};
};

for (const locale of locales) {
    const ids = (await readdir(path.join(root, 'story/locales', locale))).filter(f => f.startsWith('debugging-')).map(f => f.slice(0, -4));
    test(`${locale}: translated projects keep the Japanese block structure and have no Japanese left`, async () => {
        assert.ok(ids.length);
        // The whole-course project exists once every unit is translated.
        for (const id of ids.length === lessons.length ? [...ids, course.legacyName] : ids) {
            const ja = await project(`docs/work/${id}-4.0.sb3`), en = await project(`docs/${locale}/work/${id}-4.0.sb3`);
            const shape = (p: any) => p.targets.map((t: any) => ({blocks: Object.fromEntries(Object.entries(t.blocks).map(([key, b]: [string, any]) =>
                [key, {opcode: b.opcode, next: b.next, parent: b.parent, x: b.x, y: b.y, inputs: Object.keys(b.inputs), fields: Object.keys(b.fields)}])),
                variables: Object.keys(t.variables), broadcasts: Object.keys(t.broadcasts), x: t.x, y: t.y, layer: t.layerOrder}));
            assert.deepEqual(shape(en.json), shape(ja.json), id);
            const practice = en.json.targets.filter((t: any) => t.name.startsWith('Lesson: '));
            assert.equal(practice.length, id === course.legacyName ? lessons.length : 1, id);
            const ids = new Set(practice.flatMap((t: any) => [...Object.keys(t.variables), ...Object.keys(t.broadcasts)]));
            const strings = (v: any): string[] => typeof v === 'string' ? [v] : v && typeof v === 'object' ? Object.values(v).flatMap(strings) : [];
            assert.deepEqual(strings(practice).filter(s => hasJapanese(s) && !ids.has(s)), [], id);
            const component = en.json.extensionStorage.kubohiroyakamishibai4.components.kubohiroyakamishibairuntime4;
            assert.ok(!hasJapanese(JSON.stringify(YAML.parse(component.source.text))), id);
            for (const [name, bytes] of Object.entries(en.files)) if (name.endsWith('.svg'))
                assert.ok(![...strFromU8(bytes).matchAll(/<text[^>]*>([^<]*)/g)].some(m => hasJapanese(m[1]!)), `${id}: ${name}`);
        }
    });

    test(`${locale}: every link inside the index and glossary resolves`, async () => {
        for (const file of ['index.html', 'glossary.html']) {
            const from = path.join(root, 'docs', locale, file), html = await readFile(from, 'utf8');
            for (const [, href] of html.matchAll(/href="([^"]+)"/g)) {
                if (href!.startsWith('https:')) continue;
                const [name, hash] = href!.split('#');
                const bytes = await readFile(name ? path.resolve(path.dirname(from), name) : from);
                if (hash) assert.equal(bytes.toString('utf8').split(`id="${hash}"`).length, 2, `${file}: ${href}`);
            }
        }
    });
}

test('missing, extra and stale translations stop the build', async () => {
    const source = lessons.find((l: any) => l.entry.id === 'debugging-find')!.document;
    const run = async (edit: (document: any, wording: any) => void) => {
        const {wording, catalog} = await load('en', 'debugging-find'), document = structuredClone(source);
        edit(document, wording);
        return localizeDocument(document, wording, catalog, 'find');
    };
    await run(() => {});
    await assert.rejects(run((_, w) => { delete w.lines.want; }), /want: missing translation/);
    await assert.rejects(run((_, w) => { w.lines.gone = w.lines.want; }), /translations for removed lines/);
    await assert.rejects(run((_, w) => { w.lines.want.ja += '！'; }), /Japanese source changed/);
    await assert.rejects(run((_, w) => { w.lines.want.en = '未訳'; }), /untranslated text/);
    await assert.rejects(run((_, w) => { w.lines['feature-1'].en = 'plain'; }), /inline styles differ/);
    await assert.rejects(run(d => { d.variables.summary = '新しい説明'; }), /no translation for: 新しい説明/);
    assert.throws(() => localizeSprite({variables: {}, name: '新しい名前'}, new Catalog('x')), /no translation/);
    assert.throws(() => localizeSvg('<text>図</text>', [], 'x'), /no translation/);
});
