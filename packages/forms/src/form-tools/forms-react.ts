import type { ValidRedirectStatus } from 'astro';
import { AsyncLocalStorage } from 'node:async_hooks';
import type { AstroGlobalLike } from '../utils.js';

const actionSettings = new AsyncLocalStorage<{ forms: FormsReact; settings: { reloadState: boolean } }>();

class FormSearchParams extends URLSearchParams {
    set(name: string, value?: string | null) {
        if (value == null) {
            this.delete(name);
        } else {
            super.set(name, value);
        }
    }
}

export default class FormsReact {
    public scriptToRun = '';
    public overrideResponse: Response | null = null;


    public constructor(private _astro: AstroGlobalLike) {
    }

    /**
     * Reload the state (BindForm) without client redirect. If that a POST request, buttons will not be invoked again.
     * Call BindForm.on.reloadState() to reload the state of every form relevant to this reload.
     */
    public reloadState() {
        const scope = actionSettings.getStore();
        if (scope?.forms !== this || !scope.settings) throw new Error('forms.reloadState() must be called from a form action.');
        scope.settings.reloadState = true;
    }

    /**
     * @internal
     */
    public async ___runWithSettings<T>(settings: { reloadState: boolean }, callback: () => Promise<T>) {
        return actionSettings.run({ forms: this, settings }, callback);
    }

    /**
     * Redirects the user to the given URL after the given timeout. (using `setTimeout`)
     * @param location
     * @param timeoutSec - timeout in seconds
     */
    public redirectTimeoutSeconds(location: string, timeoutSec = 2) {
        const { protocol } = new URL(location, 'http://example.com');
        if (protocol === 'javascript:') {
            throw new Error('redirectTimeoutSeconds can not redirect to a "javascript:" URL');
        }

        this.scriptToRun += `
            setTimeout(function() {
                window.location.href = new URL(${this._toScriptValue(location)}, window.location.href).href;
            }, ${timeoutSec * 1000});
        `.trim();
    }

    /**
     * Redirect the user to the given URL.
     * @param location
     * @param status - redirect status code
     */
    public redirect(location: string, status?: ValidRedirectStatus) {
        this.overrideResponse = new Response(null, {
            status: status || 302,
            headers: {
                Location: location,
            },
        });
    }

    /**
     * Update the search parameters of the current URL and return `Response` object.
     */
    public updateSearchParams() {
        const url = new URL(this._astro.request.url, 'http://example.com');
        const search = new FormSearchParams(url.search);
        const self = this;

        return {
            search,
            redirect(status?: ValidRedirectStatus, removeEmptyParams = true) {
                const copySearch = new URLSearchParams(search);
                if (removeEmptyParams) {
                    // A copy, deleting while iterating skips entries
                    for (const [key, value] of [...copySearch]) {
                        if (value === '') {
                            copySearch.delete(key, value);
                        }
                    }
                }

                const searchString = copySearch.toString();
                // Without "./" a last segment like "http:other.site" redirects to that site
                let pathWithSearch = './' + url.pathname.split('/').pop();
                if (searchString) {
                    pathWithSearch += '?' + searchString;
                }

                self.overrideResponse = new Response(null, {
                    status: status || 302,
                    headers: {
                        Location: pathWithSearch,
                    },
                });
            }
        };
    }

    /**
     * Update **one** search parameter of the current URL and return `Response` object.
     * @param key - search parameter key
     * @param value - search parameter value (if `null` the parameter will be removed)
     * @param status - redirect status code
     */
    public updateOneSearchParam(key: string, value?: string, status?: ValidRedirectStatus) {
        const { search, redirect } = this.updateSearchParams();

        search.set(key, value);
        redirect(status);
    }

    /**
     * Prompt alert message to the user with the `window.alert` function.
     * @param message
     */
    public alert(message: string) {
        this.callFunction('alert', message);
    }

    /**
     * Print a message to the client console with the `console` class.
     */
    public console(type: keyof Console, ...messages: any[]) {
        if (!(type in console)) {
            throw new Error(`Invalid console type: ${type}`);
        }

        this.callFunction(`console.${type}`, ...messages);
    }

    /**
     * Print a message to the client console with the `console.log` function.
     */
    public consoleLog(...messages: any[]) {
        this.console('log', ...messages);
    }

    /**
     * Call a client side function with the given arguments.
     * @warning - this is **not** a safe function, make sure to validate the arguments before calling this function.
     */
    public callFunction(func: string, ...args: any[]) {
        this.scriptToRun += `
            ${func}(...${this._toScriptValue(args)});
        `.trim();
    }

    private _toScriptValue(value: unknown) {
        return JSON.stringify(value).replace(/</g, '\\u003c');
    }
}
