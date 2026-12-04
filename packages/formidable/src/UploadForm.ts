import formidable from 'formidable';
import FormidableRequest from './FormidableRequest.js';

const DEFAULT_OPTIONS: formidable.Options = {
    allowEmptyFiles: true,
    minFileSize: 0,
    maxFiles: 1000,
};

const MULTIPART_HEADERS_SIZE = 64 * 1024;
const MAX_FILE_NAME_HEADER = 8 * 1024;

export type ParsedForm = {
    fields: Record<string, any>;
    files: [name: string, file: any][];
};

export default class UploadForm {
    private form: any;
    private startedFiles: any[] = [];
    private failure: unknown;

    constructor(options?: formidable.Options) {
        this.form = formidable({...DEFAULT_OPTIONS, ...options});
        this.trackFiles();
        this.guardParts();
        this.limitFileNameHeader();
    }

    async parse(request: Request): Promise<ParsedForm | null> {
        const result = await this.read(request);

        // formidable does not check the size of application/octet-stream
        const isFileTooBig = this.startedFiles.some(file => file.size > this.form.options.maxFileSize);

        if (!result || this.failure || isFileTooBig) {
            this.form.openedFiles.forEach((file: any) => file.destroy());
            if (this.failure) {
                throw this.failure;
            }
            return null;
        }

        return {
            fields: result.fields,
            files: this.filesInSentOrder(result.files),
        };
    }

    private async read(request: Request) {
        const source = new FormidableRequest(request);

        let listening: Promise<unknown>;
        const parsed = new Promise<{ fields: any, files: any } | null>(resolve => {
            listening = this.form.parse(source, (error: unknown, fields: any, files: any) => {
                resolve(error ? null : {fields, files});
            });
        });
        await listening;

        const {maxFieldsSize, maxTotalFileSize} = this.form.options;
        const hasFiles = ['multipart', 'octet-stream'].includes(this.form.type);
        const sizeLimit = hasFiles ? maxFieldsSize + maxTotalFileSize + MULTIPART_HEADERS_SIZE : maxFieldsSize;

        await source.sendBody(sizeLimit).catch(error => {
            this.failure ??= error;
            source.emit('aborted');
        });

        return await parsed;
    }

    private trackFiles() {
        this.form.on('fileBegin', (_name: string, file: any) => {
            this.startedFiles.push(file);
            // formidable misses late and raw upload write errors: lost data, or a crash
            file.on('error', (error: unknown) => this.failure ??= error);
        });
    }

    private guardParts() {
        const handlePart = this.form.onPart.bind(this.form);

        this.form.onPart = (part: any) => {
            // formidable keeps opening files after an error
            if (this.form.error) {
                return;
            }

            // formidable does not catch these, they would stop the process
            return Promise.resolve(handlePart(part)).catch(error => {
                this.failure ??= error;
                this.form._error(error);
            });
        };
    }

    // formidable's file name pattern takes quadratic time, a crafted header would freeze the server
    private limitFileNameHeader() {
        const getFileName = this.form._getFileName.bind(this.form);

        this.form._getFileName = (header: string) => {
            if (header.length > MAX_FILE_NAME_HEADER) {
                this.form._error(new Error('Part header is too long'));
                return null;
            }
            return getFileName(header);
        };
    }

    private filesInSentOrder(files: Record<string, any>) {
        return Object.entries<any[]>(files)
            .flatMap(([name, sameName]) => sameName.map(file => [name, file] as ParsedForm['files'][number]))
            .sort(([, first], [, second]) => this.startedFiles.indexOf(first) - this.startedFiles.indexOf(second));
    }
}
