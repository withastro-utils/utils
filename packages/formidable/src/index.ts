import formidable, {VolatileFile, PersistentFile} from 'formidable';
import ExtendedFormData, {FormDataValue, FormFile} from './ExtendedFormData.js';
import UploadForm, {ParsedForm} from './UploadForm.js';

/**
 * Parse form data - urlencoded, multipart and all other plugins of formidable,
 * you can specify which plugins to use in the options
 */
export default async function parseAstroForm(request: Request, options?: formidable.Options) {
    const parsed = await new UploadForm(options).parse(request);
    const formData = new ExtendedFormData();

    if (parsed) {
        appendFields(formData, parsed.fields);
        appendFiles(formData, parsed.files);
    }

    return formData;
}

function appendFields(formData: ExtendedFormData, fields: ParsedForm['fields']) {
    const isObject = fields !== null && typeof fields === 'object' && !Array.isArray(fields);
    if (!isObject) {
        return;
    }

    for (const [name, values] of Object.entries(fields)) {
        for (const value of [values].flat()) {
            formData.append(name, value);
        }
    }
}

function appendFiles(formData: ExtendedFormData, files: ParsedForm['files']) {
    for (const [name, file] of files) {
        const isEmptyInput = !file.originalFilename && file.size === 0;
        if (isEmptyInput) {
            file.destroy();
        } else {
            formData.append(name, file);
        }
    }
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
