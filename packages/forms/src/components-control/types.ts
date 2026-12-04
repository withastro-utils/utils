import { BindTypes } from "./form-utils/bind-form.js";
import ViewStateManager from "./form-utils/view-state.js";

export type BindContext = {
    executeAfter: (() => void | Promise<void>)[]
    method: string
    bind: BindTypes<unknown>
    elementsState: Record<string, any>
    buttonIds: [string, string | null, boolean][],
    onSubmitClickGlobal: string
    settings: {
        showValidationErrors: boolean;
        reloadState: boolean;
    }
    bindId: string
    newState: boolean
    renderForm?: boolean
    reloadForm?: boolean
    renderedBy: Set<string>
    viewState?: ViewStateManager
}