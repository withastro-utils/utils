import {withLock} from 'lifecycle-utils';
import {type AstroGlobalLike, type ExtendedRequest} from '../utils.js';
import {validateFrom} from './csrf.js';

const FORM_CONTENT_TYPE = /^(multipart\/form-data|application\/x-www-form-urlencoded)/i;


export function isPost(astro: AstroGlobalLike){
    return astro.request.method === "POST";
}

export async function parseFormData(request: ExtendedRequest): Promise<FormData> {
    return await withLock([request, 'formData'], async () => {
        const isForm = FORM_CONTENT_TYPE.test(request.headers.get('content-type') ?? '');
        const formData = isForm ? await request.formData() : new FormData();
        request.formData = () => Promise.resolve(formData);

        return formData;
    });
}

export async function getFormValue(request: ExtendedRequest, key: string): Promise<FormDataEntryValue | null> {
    const data = await parseFormData(request);
    return data.get(key);
}

export async function getFormMultiValue(request: ExtendedRequest, key: string): Promise<FormDataEntryValue[]> {
    const data = await parseFormData(request);
    return data.getAll(key);
}

export async function validateAction(astro: AstroGlobalLike, formKey: string, value: string){
    return await validateFrom(astro) && await getFormValue(astro.request, formKey) == value;
}
