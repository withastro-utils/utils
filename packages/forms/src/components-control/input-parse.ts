import type { AstroGlobalLike } from '../utils.js';
import { getFormValue } from '../form-tools/post.js';
import AboutFormName from './form-utils/about-form-name.js';
import type HTMLInputRadioPlugin from './form-utils/bind-form-plugins/input-radio.js';
import { BindForm } from './form-utils/bind-form.js';
import { DEFAULT_DATE_AS_MILLISECONDS, WEEK_FORMAT, parseCheckbox, parseColor, parseDate, parseEmail, parseEmptyFiles, parseFiles, parseJSON, parseNumber, parseTimeFormat, parseURL } from './form-utils/parse.js';
import { validateFunc, validateRequire, validateStringPatters } from './form-utils/validate.js';
import { getProperty, setProperty } from 'dot-prop';
import { ZodType } from 'zod';
import { format } from 'date-fns/format';
import { parseISO } from 'date-fns/parseISO';

const OK_NOT_STRING_VALUE = ['checkbox', 'file'] as const;
const DAY_IN_MS = 86400000;
const TYPES_WITHOUT_TEXT = ['number', 'range', 'int', 'date', 'datetime-local', 'month', 'week', 'time', 'json'];

type InputTypes =
    | 'button'
    | 'checkbox'
    | 'color'
    | 'date'
    | 'datetime-local'
    | 'email'
    | 'file'
    | 'hidden'
    | 'image'
    | 'month'
    | 'number'
    | 'password'
    | 'radio'
    | 'range'
    | 'reset'
    | 'search'
    | 'submit'
    | 'tel'
    | 'text'
    | 'time'
    | 'url'
    | 'week';

type ExtendedInputTypes = InputTypes | 'int' | 'json';

export function keepReadonlyValue(astro: AstroGlobalLike, bind: BindForm<any>) {
    const { type, name, value, checked } = astro.props;
    if (type === 'radio' && !checked) {
        return;
    }
    setProperty(bind, name, getProperty(bind, name, value));
}

export async function validateFormInput(astro: AstroGlobalLike, bind: BindForm<any>, bindId: string) {
    const { type, value: originalValue, minlength, maxlength, pattern, required, name, errorMessage, validate, readonly } = astro.props;
    if (readonly) {
        keepReadonlyValue(astro, bind);
        return;
    }

    let parseValue: any = await getFormValue(astro.request, bindId + name);
    if (typeof parseValue === 'string') {
        // Forms send "\r\n", which the browser's maxlength counts as one character
        parseValue = parseValue.replace(/\r\n/g, '\n');
    }
    const aboutInput = new AboutFormName(bind, name, parseValue, errorMessage);

    // validate filed exits
    const mayBeMissing = type === 'checkbox' && !required;
    if (!mayBeMissing && !validateRequire(aboutInput, required)) {
        if (type === 'file') {
            parseEmptyFiles(aboutInput, astro);
        } else if (TYPES_WITHOUT_TEXT.includes(type)) {
            aboutInput.formValue = null;
        }
        aboutInput.setValue();
        return;
    }

    // validate string patters
    const checkStringPatterns = (parseValue !== originalValue) && !OK_NOT_STRING_VALUE.includes(type);
    if (checkStringPatterns && !validateStringPatters(aboutInput, minlength, maxlength, pattern)) {
        return;
    }

    // specific validation by type / function
    let setValue = await validateByInputType(astro, aboutInput, bind);
    if (!aboutInput.hadError) {
        if (typeof validate == 'function') {
            await validateFunc(aboutInput, validate);
        } else if (validate instanceof ZodType) {
            await aboutInput.catchParseAsync(validate);
        }
    }

    if(setValue){
        aboutInput.setValue();
    }
}

async function validateByInputType(astro: AstroGlobalLike, aboutInput: AboutFormName, bind: BindForm<any>) {
    const { type, min, max, step, value: originalValue, parseTimeFormat: timeFormat, multiple } = astro.props;

    let setValue = true;
    switch (type) {
        case 'checkbox':
            parseCheckbox(aboutInput, originalValue);
            break;

        case 'color':
            parseColor(aboutInput);
            break;

        case 'date':
        case 'datetime-local':
        case 'month':
        case 'week':
        case 'time':
            // The same limits the browser gets in the attributes
            parseDate(aboutInput, type, stringifyCustomValue(min, step, type) as string, stringifyCustomValue(max, step, type) as string);

            if(type === 'time'){
                parseTimeFormat(aboutInput, timeFormat);
            }
            break;

        case 'email':
            parseEmail(aboutInput);
            break;

        case 'number':
        case 'range':
        case 'int':
            parseNumber(aboutInput, type, min, max);
            break;

        case 'radio':
            const plugin = bind.getPlugin('HTMLInputRadioPlugin') as HTMLInputRadioPlugin;
            plugin.addNewValue(aboutInput, originalValue);
            setValue = false;
            break;

        case 'url':
            parseURL(aboutInput);
            break;

        case 'json':
            parseJSON(aboutInput);
            break;

        case 'file':
            await parseFiles(aboutInput, astro, multiple);
            break;
    }

    return setValue;
}

function stringifyCustomValue(date?: Date | string, dateStep?: string, type?: ExtendedInputTypes) {
    if (typeof date === 'string' || date == null) {
        return date;
    }

    switch (type) {
        case 'date':
            return toCalendarDate(date);
        case 'month':
            return toCalendarDate(date).slice(0, 7);
        case 'week':
            return format(parseISO(toCalendarDate(date)), WEEK_FORMAT);
        case 'datetime-local':
            return `${ toLocalDate(date) }T${ formatTime(date, dateStep) }`;
        case 'time':
            return formatTime(date, dateStep)
        case 'json':
            return JSON.stringify(date);
    }

    return date;
}

function getStepDecimals(step: number) {
    for (let decimals = 0; decimals <= 3; decimals++) {
        if (Number.isInteger(step * 10 ** decimals)) return decimals;
    }

    return 3;
}

function formatTime(time: Date | number, dateStep: string = '') {
    const step = parseFloat(dateStep);

    if(typeof time === 'number'){
        time = new Date(DEFAULT_DATE_AS_MILLISECONDS + time);
    }

    const hours = String(time.getHours()).padStart(2, '0');
    const minutes = String(time.getMinutes()).padStart(2, '0');

    let formattedTime = `${ hours }:${ minutes }`;

    if (step < 60) {
        formattedTime += ':' + String(time.getSeconds()).padStart(2, '0');

        if (step < 1) {
            const decimals = getStepDecimals(step);
            const milliseconds = String(time.getMilliseconds()).padStart(3, '0');

            formattedTime += '.' + milliseconds.slice(0, decimals);
        }
    }

    return formattedTime;
}

function toCalendarDate(date: Date) {
    // A submitted date is UTC midnight, which is the day before in local time west of UTC
    const isUtcMidnight = date.getTime() % DAY_IN_MS === 0;
    return isUtcMidnight ? date.toISOString().slice(0, 10) : toLocalDate(date);
}

function toLocalDate(date: Date) {
    const year = date.getFullYear();
    const month = String(date.getMonth() + 1).padStart(2, '0'); // Months are zero-based
    const day = String(date.getDate()).padStart(2, '0');

    return `${ year }-${ month }-${ day }`;
}

function isRadioChecked(astro: AstroGlobalLike, bind: BindForm<any>) {
    const { name, value: optionValue, checked: checkedByDefault } = astro.props;
    const pickedValue = getProperty(bind, name);
    if (pickedValue == null) {
        return checkedByDefault;
    }
    return String(pickedValue) === String(optionValue);
}

export function toPatternAttribute(pattern?: RegExp) {
    if (!pattern || /[ims]/.test(pattern.flags)) return;

    // The browser matches the whole value, RegExp matches any part of it
    return `.*(?:${ pattern.source }).*`;
}

export function inputReturnValueAttr(astro: AstroGlobalLike, bind: BindForm<any>) {
    const value = stringifyCustomValue(getProperty(bind, astro.props.name, astro.props.value), astro.props.step, astro.props.type);
    const min = stringifyCustomValue(astro.props.min, astro.props.step, astro.props.type);
    const max = stringifyCustomValue(astro.props.max, astro.props.step, astro.props.type);

    switch (astro.props.type as ExtendedInputTypes) {
        case 'checkbox': {
            const { value: boxValue, checked } = astro.props;
            const defaultChecked = typeof boxValue === 'boolean' ? boxValue : checked;
            return { checked: getProperty(bind, astro.props.name, defaultChecked) };
        }
        case 'radio':
            return { checked: isRadioChecked(astro, bind) };
        case 'file':
        case 'password':
            return {};
    }

    return { value, min, max };
}


export function caseTypes(type: ExtendedInputTypes): { type: ExtendedInputTypes; } & { [key: string]: string; } {
    if (type == 'int') {
        return {
            type: 'number',
            pattern: '\\d+',
            step: '1'
        };
    } else if (type == 'json') {
        return {
            type: 'text'
        };
    }

    return { type };
}
