import type { AstroGlobalLike } from '../../utils.js';
import superjson from 'superjson';
import { parseFormData } from '../../form-tools/post.js';
import { FormsSettings, getFormOptions } from '../../settings.js';
import { BindForm } from './bind-form.js';
import { deflateRaw, inflateRaw } from 'node:zlib';
import { promisify } from 'node:util';
import { getSomeProps, omitProps } from '../props-utils.js';
import crypto from 'crypto';
import { ensureValidationSecret } from '../../form-tools/csrf.js';
import ThrowOverrideResponse from '../../throw-action/throwOverrideResponse.js';

const CRYPTO_ALGORITHM = 'aes-256-gcm';
const FORMAT_VERSION = 'v3';
const KEY_PURPOSE = 'astro-forms:view-state:v3';
const compress = promisify(deflateRaw);
const uncompress = promisify(inflateRaw);
const SALT_LENGTH = 32;
const KEY_LENGTH = 32;
const NONCE_LENGTH = 12;
const AUTH_TAG_LENGTH = 16;

export default class ViewStateManager {
    private readonly _FORM_OPTIONS: FormsSettings;
    /**
     * @internal
     */
    _bind: BindForm<any>;

    get filedName() {
        if (!this._FORM_OPTIONS.forms) {
            throw new Error('Forms options not set');
        }

        return this._FORM_OPTIONS.forms.viewStateFormFiled! + this._bindId;
    }

    get stateProp() {
        return this._astro.props.state ?? true;
    }

    get omitProps() {
        return this._astro.props.omitState;
    }

    get useState() {
        return this.stateProp;
    }

    constructor(_bind: BindForm<any>, private _elementsState: any, private _astro: AstroGlobalLike, private _bindId: string | number) {
        this._bind = _bind;
        this._FORM_OPTIONS = getFormOptions(_astro);

        if (!this._FORM_OPTIONS.secret) {
            throw new Error('Secret not set in form options');
        }
    }

    // A new key for every state, so one key never encrypts two messages
    private _deriveKey(salt: Buffer) {
        const bytes = Buffer.from(crypto.hkdfSync('sha256', this._FORM_OPTIONS.secret!, salt, KEY_PURPOSE, KEY_LENGTH + NONCE_LENGTH));
        return { key: bytes.subarray(0, KEY_LENGTH), nonce: bytes.subarray(KEY_LENGTH) };
    }

    // A state is valid only for the visitor, page and form it was created for
    private async _getOwner() {
        const { pathname, search } = new URL(this._astro.request.url);
        const visitorSecret = await ensureValidationSecret(this._astro);
        return Buffer.from(JSON.stringify([visitorSecret, pathname + search, this._bindId]));
    }

    private async _extractStateFromForm() {
        const form = await parseFormData(this._astro.request);
        return form.get(this.filedName)?.toString();
    }

    private async _openViewState(sent: string) {
        const [version, salt, authTag, content] = sent.split('.');
        if (version !== FORMAT_VERSION) {
            throw new Error('Unknown view state version');
        }

        const { key, nonce } = this._deriveKey(Buffer.from(salt, 'base64'));
        const decipher = crypto.createDecipheriv(CRYPTO_ALGORITHM, key, nonce, { authTagLength: AUTH_TAG_LENGTH });
        decipher.setAAD(await this._getOwner());
        decipher.setAuthTag(Buffer.from(authTag, 'base64'));
        const decrypted = Buffer.concat([decipher.update(Buffer.from(content, 'base64')), decipher.final()]);

        const state: any = superjson.parse((await uncompress(decrypted)).toString());
        if (state.expiresAt < Date.now()) {
            throw new Error('View state expired');
        }

        return state;
    }

    private _notifyRejected() {
        const message = this._FORM_OPTIONS.forms?.viewStateRejectedMessage;
        const { __formsInternalUtils, forms } = this._astro.locals;
        if (!message || __formsInternalUtils.viewStateRejected) {
            return;
        }

        __formsInternalUtils.viewStateRejected = true;
        forms.alert(message);
    }

    private async _parseState() {
        let sent: string | undefined;
        try {
            sent = await this._extractStateFromForm();
            if (sent == null) return;

            return await this._openViewState(sent);
        } catch (error: any) {
            // A form that is too large is not a bad view state
            if (error instanceof ThrowOverrideResponse) {
                throw error;
            }
            this._FORM_OPTIONS.logs?.('warn', `ViewStateManager: ${error.message}`);
            if (sent != null) {
                this._notifyRejected();
            }
        }
    }

    public async loadState() {
        if (this._astro.request.method !== 'POST') {
            return false;
        }

        const state: any = await this._parseState();
        if (!state) return false;

        if (state.bind && state.elements) {
            Object.assign(this._bind, state.bind);
            Object.assign(this._elementsState, state.elements);
        }
        return true;
    }

    public async createViewState(): Promise<string> {
        const data = this.useState ? {
            bind: this.omitProps ?
                omitProps(this._bind.__getState(), this.omitProps) :
                getSomeProps(this._bind.__getState(), this.stateProp),
            elements: this._elementsState
        } : {};

        const expiresAt = Date.now() + this._FORM_OPTIONS.forms!.viewStateMaxAge!;
        const stringify = superjson.stringify({ ...data, expiresAt });
        const compressed = await compress(stringify);

        const salt = crypto.randomBytes(SALT_LENGTH);
        const { key, nonce } = this._deriveKey(salt);
        const cipher = crypto.createCipheriv(CRYPTO_ALGORITHM, key, nonce, { authTagLength: AUTH_TAG_LENGTH });
        cipher.setAAD(await this._getOwner());
        const encrypted = Buffer.concat([cipher.update(compressed), cipher.final()]);

        const parts = [salt, cipher.getAuthTag(), encrypted].map(part => part.toString('base64'));
        return [FORMAT_VERSION, ...parts].join('.');
    }
}
