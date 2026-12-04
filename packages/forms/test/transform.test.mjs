import assert from 'node:assert/strict';
import test from 'node:test';
import { formIdTransform } from '../dist/integration/plugins/form-id-transform/index.js';

const component = body => `import {render as $$render, createComponent as $$createComponent} from "astro/compiler-runtime";
const $$Page = $$createComponent(async ($$result, $$props, $$slots) => {
${body}
}, 'page.astro', undefined);
Astro.self = $$Page;`;

const transform = body => formIdTransform('/app').transform(component(body), '/app/page.astro', { ssr: true }).code;
const isDelayed = (code, expression) => code.includes(`$$renderProp((${expression}), $$args)`);

test('what the component assigns does not stop the delay', () => {
    const code = transform(`
const form = {on: {}};
form.on.newState = () => {};
Astro.locals.user = 'a';
let total = 0;
total++;
return $$render\`\${form.items}\${Astro.locals.user}\${total}\`;`);

    for (const expression of ['form.items', 'Astro.locals.user', 'total']) {
        assert.ok(isDelayed(code, expression), expression);
    }
});

test('what a function in the markup changes is read at once', () => {
    const code = transform(`
let n = 0;
return $$render\`\${items.map(i => { n++; return $$render\`\${n}\${i}\`; })}\`;`);

    assert.ok(!isDelayed(code, 'n'));
    assert.ok(isDelayed(code, 'i'));
});
