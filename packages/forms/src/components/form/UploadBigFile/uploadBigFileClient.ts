const sleep = (ms: number) => new Promise(res => setTimeout(res, ms));

function randomUUID() {
    const bytes = crypto.getRandomValues(new Uint8Array(16));
    bytes[6] = (bytes[6] & 0x0f) | 0x40;
    bytes[8] = (bytes[8] & 0x3f) | 0x80;
    const value = Array.from(bytes, byte => byte.toString(16).padStart(2, '0')).join('');
    return `${value.slice(0, 8)}-${value.slice(8, 12)}-${value.slice(12, 16)}-${value.slice(16, 20)}-${value.slice(20)}`;
}

type ProgressCallback = (progress: number, total: number) => void;

// Anything but JSON means the server did not handle the upload, like after the session expired
function isUploadResponse(xhr: XMLHttpRequest) {
    const succeeded = xhr.status >= 200 && xhr.status < 300;
    return succeeded && xhr.getResponseHeader('content-type')?.includes('application/json');
}

export type BigFileUploadOptions = {
    retryChunks: number;
    retryDelay?: number;
    chunkSize: number;
    parallelChunks: number;
    parallelUploads: number;
    waitFinishDelay?: number;
};

const UPLOAD_BIG_FILE_OPTIONS: BigFileUploadOptions = {
    retryChunks: 5,
    retryDelay: 1000,
    chunkSize: 1024 * 1024 * 5,
    parallelChunks: 3,
    parallelUploads: 3,
    waitFinishDelay: 1000,
};

const clientWFS = (window as any).clientWFS;

async function uploadChunkWithXHR(file: Blob, info: Record<string, any>, progressCallback: ProgressCallback) {
    return new Promise((resolve, reject) => {
        const xhr = new XMLHttpRequest();
        const formData = new FormData();
        xhr.responseType = "text";

        formData.append('file', file);
        formData.append("astroBigFileUpload", "true");
        formData.append('info', JSON.stringify(info));

        if (clientWFS.csrf) {
            formData.append(clientWFS.csrf.filed, clientWFS.csrf.token);
        }

        xhr.upload.onprogress = (event) => {
            progressCallback(event.loaded, event.total);
        };

        xhr.onload = () => {
            if (isUploadResponse(xhr)) {
                resolve(JSON.parse(xhr.responseText));
            } else {
                reject({ ok: false, error: xhr.responseText });
            }
        };
        xhr.onerror = () => {
            reject({ ok: false, error: xhr.responseText });
        };

        xhr.open('POST', location.href, true);
        xhr.send(formData);
    });
}

async function finishUpload(uploadId: string, options: Required<BigFileUploadOptions>) {
    let maxError = options.retryChunks;
    while (true) {
        try {
            const response = await new Promise<any>((resolve, reject) => {
                const xhr = new XMLHttpRequest();
                const formData = new FormData();
                xhr.responseType = "text";

                formData.append('wait', uploadId);
                formData.append("astroBigFileUpload", "true");

                if (clientWFS.csrf) {
                    formData.append(clientWFS.csrf.filed, clientWFS.csrf.token);
                }

                xhr.onload = () => {
                    if (isUploadResponse(xhr)) {
                        resolve(JSON.parse(xhr.responseText));
                    } else {
                        reject({ ok: false, error: xhr.responseText });
                    }
                };
                xhr.onerror = () => {
                    reject({ ok: false, error: xhr.responseText });
                };

                xhr.open('POST', location.href, true);
                xhr.send(formData);
            });

            if (!response.wait) {
                break;
            }

            await sleep(options.waitFinishDelay);
        } catch (error) {
            if (maxError === 0) {
                throw error;
            }
            maxError--;
            await sleep(options.retryDelay);
        }
    }
}

async function uploadBigFile(fileId: string, file: File, progressCallback: ProgressCallback, options: Required<BigFileUploadOptions>) {
    const totalSize = file.size;
    const totalChunks = Math.ceil(totalSize / options.chunkSize);

    const activeChunks = new Set<Promise<void>>();
    const activeLoads = new Map<number, number>();
    let finishedSize = 0;

    const uploadChunk = async (i: number) => {
        while (activeChunks.size >= options.parallelChunks) {
            await Promise.race(activeChunks);
        }

        // last chunks should wait for all active chunks to finish
        if (i + 1 === totalChunks) {
            await Promise.all(activeChunks);
        }

        const start = i * options.chunkSize;
        const end = Math.min(totalSize, start + options.chunkSize);
        const chunk = file.slice(start, end);

        const info = {
            uploadId: fileId,
            uploadSize: totalSize,
            part: i + 1,
            total: totalChunks,
        };

        const stopRetrying = new AbortController();
        const uploadPromiseWithRetry = retry(async () => {
            const upload = await uploadChunkWithXHR(chunk, info, (loaded) => {
                activeLoads.set(i, loaded);
                const loadedSize = Array.from(activeLoads.values()).reduce((a, b) => a + b, 0);
                progressCallback(finishedSize + loadedSize, totalSize);
            });

            const response: any = await upload;
            if (response?.missingChunks && activeChunks.size < options.parallelChunks) {
                const promises: Promise<any>[] = [];
                for (const chunk of response.missingChunks) {
                    const { promise } = await uploadChunk(chunk - 1);
                    promises.push(promise);
                }
                await Promise.all(promises);
            }

            if (!response?.ok) {
                if (response.retry === false) {
                    stopRetrying.abort('Not retryable error');
                }
                throw new Error(response.error);
            }
        }, {retries: options.retryChunks, delay: options.retryDelay, stopRetying: stopRetrying.signal})
            .then(() => {
                activeLoads.delete(i);
                activeChunks.delete(uploadPromiseWithRetry);
                finishedSize += chunk.size;
            });

        activeChunks.add(uploadPromiseWithRetry);
        return { promise: uploadPromiseWithRetry };
    };

    for (let i = 0; i < totalChunks; i++) {
        await uploadChunk(i);
    }

    await Promise.all(activeChunks);
    await finishUpload(fileId, options);
}

export async function uploadAllFiles(els: NodeListOf<HTMLInputElement>, options: Required<BigFileUploadOptions> = { ...UPLOAD_BIG_FILE_OPTIONS, ...clientWFS.bigFileUploadOptions }) {
    const activeUploads = new Set<Promise<void>>();
    const filesToUpload = new Map<HTMLInputElement, string>();

    let failed = false;
    for (const el of els) {
        el.disabled = true;

        const files = el.files;
        if (!files || files.length === 0) {
            continue;
        }

        // onUploadFinished removes the name from the input, and runs once for every file
        const { name } = el;
        const progress = document.querySelector(`progress[data-for="${name}"]`) as HTMLProgressElement;
        const progressCallback = (loaded: number, total: number) => {
            if (!progress) return;
            progress.value = Math.round((loaded / total) * 100);
        };

        for (const file of files) {
            while (activeUploads.size >= options.parallelUploads) {
                await Promise.race(activeUploads);
            }

            if (progress) {
                const onActiveClasses = progress.getAttribute('data-onactive-class');

                if (onActiveClasses) {
                    const addClass = onActiveClasses.split(' ').filter(Boolean);
                    if (addClass.length > 0) {
                        progress.classList.add(...addClass);
                    }
                }
            }

            // Added before uploading, so the server gets the files in the selected order
            const result = document.createElement('input');
            result.type = 'hidden';
            el.before(result);

            const fileId = randomUUID();
            if (failed) {
                onUploadFinished(el, result, name, file, fileId, true);
                continue;
            }

            const upload: Promise<void> = uploadBigFile(fileId, file, progressCallback, options).then(() => {
                filesToUpload.set(el, fileId);
                onUploadFinished(el, result, name, file, fileId);
            }).catch(() => {
                failed = true;
                onUploadFinished(el, result, name, file, fileId, true);
            }).finally(() => {
                activeUploads.delete(upload);
            });

            activeUploads.add(upload);
        }
    }

    await Promise.all(activeUploads);
    return filesToUpload;
}

function onUploadFinished(el: HTMLInputElement, result: HTMLInputElement, name: string, file: File, id: string, failed?: boolean) {
    result.name = name;
    result.value = `big-file:${JSON.stringify({ id, name: file.name, failed })}`;
    el.required = false;
    el.removeAttribute('name');
}

export function countTotalUploads(els: NodeListOf<HTMLInputElement>): { count: number, totalSize: number; } {
    let count = 0;
    let totalSize = 0;

    for (const el of els) {
        const files = el.files;
        if (!files || files.length === 0) {
            continue;
        }

        for (const file of files) {
            count++;
            totalSize += file.size;
        }
    }

    return { count, totalSize };
}

export function finishFormSubmission(form: HTMLFormElement, onClick?: string) {
    if (onClick) {
        const inputElement = document.createElement('input');
        inputElement.type = 'hidden';
        inputElement.name = 'button-callback';
        inputElement.value = onClick;
        form.append(inputElement);
    }

    form.submit();
}

type RetryOptions = {
    retries: number,
    delay: number;
    stopRetying?: AbortSignal;
};

async function retry(fn: () => Promise<void>, options: RetryOptions = {retries: 5, delay: 1000}) {
    let attempts = 0;
    while (attempts < options.retries) {
        try {
            await fn();
            return;
        } catch (error) {
            attempts++;
            if (attempts >= options.retries || options.stopRetying?.aborted) {
                throw error;
            }
            await sleep(options.delay);
        }
    }
}
