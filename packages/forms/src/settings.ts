import type { SerializeOptions } from 'cookie';
import { BigFileUploadOptions } from './components/form/UploadBigFile/uploadBigFileClient.js';
import { LoadUploadFilesOptions } from './components/form/UploadBigFile/uploadBigFileServer.js';
import type {CSRFSettings} from './form-tools/csrf.js';
import type {BodyLimit} from './form-tools/body-limit.js';
import type {AstroGlobalLike} from './utils.js';

export type FormsSettings = {
    csrf?: CSRFSettings
    forms?: {
        viewStateFormFiled?: string
        /** How long a page can be submitted after it was rendered, in milliseconds */
        viewStateMaxAge?: number
        /** Shown to the user when a submitted view state is rejected, empty to disable */
        viewStateRejectedMessage?: string
        /** Largest form a visitor can send, larger ones get a 413. Default `"15mb"`, keep it above the big file `chunkSize`. */
        bodyLimit?: BodyLimit
        bigFilesUpload?: {
            bigFileClientOptions?: Partial<BigFileUploadOptions>;
            bigFileServerOptions?:  Partial<LoadUploadFilesOptions>;
        }
    }
    session?: {
        cookieName?: string
        cookieOptions?: SerializeOptions
    },
    secret?: string,
    logs?: (type: 'warn' | 'error' | 'log', message: string) => void
}

export const FORM_OPTIONS: FormsSettings = {} as any;

export function getFormOptions(Astro: AstroGlobalLike) {
    return Astro.locals?.__formsInternalUtils?.FORM_OPTIONS ?? FORM_OPTIONS;
}
