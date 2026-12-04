import type { AstroGlobalLike } from '../utils.js';
import { getFormMultiValue } from '../form-tools/post.js';
import AboutFormName from './form-utils/about-form-name.js';
import HTMLSelectPlugin from './form-utils/bind-form-plugins/select.js';
import { BindForm } from './form-utils/bind-form.js';
import { parseMultiDate, parseMultiNumber } from './form-utils/parse-multi.js';
import { validateRequire } from './form-utils/validate.js';
import { keepReadonlyValue } from './input-parse.js';
import { getProperty } from 'dot-prop';
import { decodeHTML } from 'entities';

type InputTypes = 'number' | 'date' | 'text';


export function stringifySelectValue(value: Date | Number | string) {
    if (value instanceof Date) {
        value = value.getTime();
    }
    return String(value);
}

// The same text a browser submits for an option without a value
export function getOptionText(slotHTML = '') {
    return decodeHTML(slotHTML).replace(/[\t\n\f\r ]+/g, ' ').replace(/^ | $/g, '');
}

export async function validateSelect(astro: AstroGlobalLike, bind: BindForm<any>, bindId: string) {
    const { type, required, name, multiple, errorMessage, readonly } = astro.props;
    if (readonly) {
        keepReadonlyValue(astro, bind);
        return getSelectValueFromBind(bind, astro);
    }

    let parseValue = (await getFormMultiValue(astro.request, bindId + name)).map(String);
    // An empty choice would become 0, or 1970 for a date
    if (required || type === 'number' || type === 'date') {
        parseValue = parseValue.filter(value => value !== '');
    }
    const aboutSelect = new AboutFormName(bind, name, parseValue, errorMessage);
    if (!parseValue.length) {
        aboutSelect.formValue = multiple ? [] : null;
    }

    if (!validateRequire(aboutSelect, required)) {
        aboutSelect.setValue();
        return [];
    }

    const selectPlugin = bind.getPlugin('HTMLSelectPlugin') as HTMLSelectPlugin;
    selectPlugin.addNewValue(aboutSelect, parseValue, multiple, required);

    switch (type as InputTypes) {
        case 'date':
            parseMultiDate(aboutSelect);
            break;

        case 'number':
            parseMultiNumber(aboutSelect);
            break;
    }

    // plugin will set value in the form

    return parseValue;
}

export function validateSelectOption(bind: BindForm<any>, name: string, stringifyValue: string) {
    const selectPlugin = bind.getPlugin('HTMLSelectPlugin') as HTMLSelectPlugin;
    selectPlugin.addOption(name, stringifyValue);
}


export function getSelectValueFromBind(bind: BindForm<any>, astro: AstroGlobalLike) {
    const newValue: any[] = [getProperty(bind, astro.props.name, astro.props.value)].flat();

    return newValue.map(stringifySelectValue);
}
