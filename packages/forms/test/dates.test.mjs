import assert from 'node:assert/strict';
import { execFileSync } from 'node:child_process';
import test from 'node:test';

const script = `
const { parseDate } = await import('./dist/components-control/form-utils/parse.js');
const { inputReturnValueAttr, validateFormInput } = await import('./dist/components-control/input-parse.js');

const roundTrip = Object.entries({ date: '2026-01-31', month: '2026-03', week: '2027-W01', 'datetime-local': '2026-01-31T10:30', time: '10:30' }).map(([type, sent]) => {
    const about = { formValue: sent, catchParse() {} };
    parseDate(about, type);
    return inputReturnValueAttr({ props: { type, name: 'd' } }, { d: about.formValue }).value;
});

const monday = { formValue: '2026-W01', catchParse() {} };
parseDate(monday, 'week');

const shown = value => inputReturnValueAttr({ props: { type: 'date', name: 'd' } }, { d: value }).value;
const newYear = inputReturnValueAttr({ props: { type: 'week', name: 'd' } }, { d: new Date('2024-01-01') }).value;
console.log(JSON.stringify({ newYear, roundTrip, monday: monday.formValue.toDateString(), localDates: [shown(new Date(2026, 0, 31)), shown(new Date(2026, 0, 31, 23, 30))] }));
`;

const run = zone => JSON.parse(execFileSync(process.execPath, ['--input-type=module', '-e', script], { env: { ...process.env, TZ: zone }, encoding: 'utf8' }));

for (const zone of ['Asia/Jerusalem', 'America/New_York', 'Pacific/Kiritimati', 'UTC']) {
    test(`date inputs keep their value in ${zone}`, () => {
        const result = run(zone);

        assert.deepEqual(result.roundTrip, ['2026-01-31', '2026-03', '2027-W01', '2026-01-31T10:30', '10:30']);
        assert.equal(result.monday, 'Mon Dec 29 2025');
        assert.equal(result.newYear, '2024-W01');
        assert.deepEqual(result.localDates, ['2026-01-31', '2026-01-31']);
    });
}
