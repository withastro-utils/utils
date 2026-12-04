import formidable, {VolatileFile, PersistentFile} from 'formidable';
import {EventEmitter} from 'node:events';
import ExtendedFormData, {FormDataValue, FormFile} from './ExtendedFormData.js';

class FormidableRequest extends EventEmitter {
    headers: { [key: string]: string };

    constructor(request: Request) {
        super();
        this.headers = Object.fromEntries(request.headers.entries());
    }

    pause() {
    }

    resume() {
    }
}

async function readBody(request: Request, sizeLimit: number) {
    const chunks: Uint8Array[] = [];
    let received = 0;
    for await (const chunk of <any>request.body ?? []) {
        received += chunk.byteLength;
        if (sizeLimit && received > sizeLimit) {
            return;
        }
        chunks.push(chunk);
    }
    return Buffer.concat(chunks);
}

/**
 * Parse form data - urlencoded, multipart and all other plugins of formidable,
 * you can specify witch plugins to use in the options
 * @param request
 * @param options
 * @returns
 */
export default async function parseAstroForm(request: Request, options?: formidable.Options) {
    const formData = new ExtendedFormData();
    const form = formidable(options);

    const formidableRequest = new FormidableRequest(request);
    let listening: unknown;
    const dataFinish = new Promise((res: any) => {
        listening = form.parse(<any>formidableRequest, (err, fields, files) => {
            if (err) return res();

            for (const [key, values] of Object.entries(fields)) {
                for (const value of values) {
                    formData.append(key, value);
                }
            }

            for (const [key, values] of Object.entries(files)) {
                for (const value of <any>values) {
                    formData.append(key, value);
                }
            }

            res();
        });
    });


    await listening;

    const sizeLimit = (options?.maxFieldsSize ?? 0) + (options?.maxTotalFileSize ?? 0);
    const bodyData = await readBody(request, sizeLimit);
    if (bodyData) {
        formidableRequest.emit('data', bodyData);
        formidableRequest.emit('end');
    } else {
        formidableRequest.emit('aborted');
    }

    await dataFinish;

    return formData;
}

const isFormidableFile = ExtendedFormData.isFormidableFile;

export type {
    FormFile,
    FormDataValue
}

export {
    parseAstroForm,
    VolatileFile, 
    PersistentFile,
    ExtendedFormData,
    isFormidableFile,
};
