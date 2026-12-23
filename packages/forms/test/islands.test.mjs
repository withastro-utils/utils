import assert from 'node:assert/strict';
import fs from 'node:fs/promises';
import test, { after, before } from 'node:test';
import { fileURLToPath } from 'node:url';
import { build } from 'astro';
import forms from '../dist/integration.js';

const root = new URL('./fixtures/islands/', import.meta.url);

const stubRenderer = {
    name: 'stub-renderer',
    hooks: {
        'astro:config:setup': ({ addRenderer }) => addRenderer({
            name: 'stub',
            serverEntrypoint: new URL('renderer/server.js', root),
            clientEntrypoint: fileURLToPath(new URL('renderer/client.js', root)),
        }),
    },
};

const inProcessAdapter = {
    name: 'in-process-adapter',
    hooks: {
        'astro:config:done': ({ setAdapter }) => setAdapter({
            name: 'in-process-adapter',
            serverEntrypoint: new URL('server.js', root),
            entrypointResolution: 'auto',
            supportedAstroFeatures: { serverOutput: 'stable', sharpImageService: 'stable' },
        }),
    },
};

// Each server island has its own script, the rest Astro prints once per page
function scriptsAndStyles(page) {
    const tags = page.match(/<(script|style)\b[^>]*>.*?<\/\1>/gs);
    return tags.filter(tag => !/^<script[^>]* data-island-id=/.test(tag));
}

let render;

before(async () => {
    await build({
        root: fileURLToPath(root),
        configFile: false,
        logLevel: 'error',
        output: 'server',
        integrations: [forms, stubRenderer],
        adapter: inProcessAdapter,
        // The workspace root holds an older internal-helpers than Astro's own, it has to be bundled
        vite: { ssr: { noExternal: ['@astro-utils/forms', '@astrojs/internal-helpers'] } },
    });
    const { default: app } = await import(new URL('dist/server/entry.mjs', root));
    render = (path, init) => app.render(new Request(`http://site.test${path}`, init));
});

after(() => Promise.all(['.astro', 'dist', 'node_modules'].map(folder => fs.rm(new URL(folder, root), { recursive: true, force: true }))));

test('a BindForm keeps the island scripts and styles Astro prints once', async () => {

    const expected = scriptsAndStyles(await (await render('/plain')).text());
    assert.ok(expected.some(tag => tag.includes('function replaceServerIsland')));

    function assertPrintedOnce(page) {
        const printed = scriptsAndStyles(page);
        for (const tag of expected) {
            assert.equal(printed.filter(other => other === tag).length, 1, tag.slice(0, 200));
        }
    }

    const firstVisit = await render('/form');
    const page = await firstVisit.text();
    assertPrintedOnce(page);

    const body = new FormData();
    for (const [, name, value] of page.matchAll(/<input type="hidden" name="([^"]+)" value="([^"]+)"/g)) {
        body.set(name, value);
    }
    body.set('button-callback', page.match(/name="button-callback" value="([^"]+)"/)[1]);
    const cookie = firstVisit.headers.getSetCookie().map(header => header.split(';')[0]).join('; ');

    const postBack = await (await render('/form', { method: 'POST', body, headers: { cookie, origin: 'http://site.test' } })).text();
    assert.match(postBack, />reloaded</);
    assertPrintedOnce(postBack);
});

test('pagePostBack runs only for a request with a valid CSRF token', async () => {
    const first = await render('/postback');
    const page = await first.text();
    assert.match(page, />idle</);

    const cookie = first.headers.getSetCookie().map(header => header.split(';')[0]).join('; ');
    const postBack = async change => {
        const body = new FormData();
        for (const [, name, value] of page.matchAll(/<input type="hidden" name="([^"]+)" value="([^"]+)"/g)) {
            body.set(name, value);
        }
        change(body);
        return await (await render('/postback', { method: 'POST', body, headers: { cookie, origin: 'http://site.test' } })).text();
    };

    assert.match(await postBack(() => {}), />postback ran</);
    assert.match(await postBack(body => body.delete('request-validation-token')), />idle</);
    assert.match(await postBack(body => body.set('request-validation-token', 'forged.token')), />idle</);
});

test('a rendered page is private to a shared cache, with or without forms', async () => {
    const cookie = (await render('/plain')).headers.getSetCookie().map(header => header.split(';')[0]).join('; ');

    for (const path of ['/plain', '/postback']) {
        assert.equal((await render(path, { headers: { cookie } })).headers.get('cache-control'), 'private', path);
    }
});
