import {withLock} from 'lifecycle-utils';
import {type AstroGlobalLike, type ExtendedRequest} from '../utils.js';
import {validateFrom} from './csrf.js';
import ThrowOverrideResponse from '../throw-action/throwOverrideResponse.js';
import {formBodyLimit} from './body-limit.js';

const FORM_CONTENT_TYPE = /^(multipart\/form-data|application\/x-www-form-urlencoded)/i;

export function isPost(astro: AstroGlobalLike){
    return astro.request.method === "POST";
}

async function readFormData(request: ExtendedRequest) {
    const limit = formBodyLimit;
    // Already read: formData() returns the saved form
    if (limit === Infinity || request.bodyUsed) {
        return await request.formData();
    }

    const refuse = (status: number, text: string) => new ThrowOverrideResponse(
        new Response(text, { status, headers: { 'Content-Type': 'text/plain' } }), text);

    if (Number(request.headers.get('content-length')) > limit) {
        throw refuse(413, 'Payload Too Large');
    }

    const chunks: Uint8Array[] = [];
    let received = 0;
    for await (const chunk of <any>request.body ?? []) {
        received += chunk.byteLength;
        if (received > limit) {
            throw refuse(413, 'Payload Too Large');
        }
        chunks.push(chunk);
    }

    try {
        return await new Response(Buffer.concat(chunks), { headers: request.headers }).formData();
    } catch {
        throw refuse(400, 'Bad Request');
    }
}

export async function parseFormData(request: ExtendedRequest): Promise<FormData> {
    return await withLock([request, 'formData'], async () => {
        const isForm = FORM_CONTENT_TYPE.test(request.headers.get('content-type') ?? '');
        try {
            const formData = isForm ? await readFormData(request) : new FormData();
            request.formData = () => Promise.resolve(formData);

            return formData;
        } catch (error) {
            // Every later read fails the same way
            request.formData = () => Promise.reject(error);
            throw error;
        }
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
