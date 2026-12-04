import {ZodError, type ZodType} from 'zod';
import {BindForm} from './bind-form.js';
import {setProperty} from 'dot-prop';

export default class AboutFormName {
    hadError = false;

    constructor(public form: BindForm<any>, public originalName: string, public formValue?: any, public errorMessage?: string) {

    }

    pushError(zodError: ZodError, overrideMessage?: string) {
        this.hadError = true;
        const topMessage = overrideMessage ?? zodError.issues.at(0).message;

        this.form.errors.push({
            name: this.originalName,
            value: this.formValue,
            message: this.errorMessage ?? topMessage,
            issues: zodError.issues.map(x => ({code: x.code, message: x.message}))
        });
    }

    pushErrorManually(code: string, errorMessage: string) {
        this.hadError = true;
        this.form.errors.push({
            name: this.originalName,
            value: this.formValue,
            message: this.errorMessage ?? errorMessage,
            issues: [{code, message: errorMessage}]
        });
    }

    catchParse(zObject: ZodType, overrideMessage?: string) {
        try {
            this.formValue = zObject.parse(this.formValue);
            return true;
        } catch (err) {
            this.pushError(err, overrideMessage);
        }
    }

    async catchParseAsync(zObject: ZodType) {
        try {
            this.formValue = await zObject.parseAsync(this.formValue);
        } catch (err) {
            this.pushError(err);
        }
    }

    setValue() {
        if (this.hadError) return;
        setProperty(this.form, this.originalName, this.formValue);
    }
}
