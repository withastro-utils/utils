import fs from 'fs/promises';
import oldFs from 'fs';
import path from 'path';
import z from 'zod';
import os from 'os';
import {pipeline} from 'stream/promises';
import {withLock} from 'lifecycle-utils';
import {FORM_OPTIONS} from '../../../settings.js';
import {validateFrom} from '../../../form-tools/csrf.js';
import type {AstroGlobalLike} from '../../../utils.js';
import {getFormValue} from '../../../form-tools/post.js';
import ThrowOverrideResponse from '../../../throw-action/throwOverrideResponse.js';
import {BigFile} from './BigFile.js';

const MAX_UPLOAD_CHUNKS = 10_000;
const UPLOAD_ENTRY_NAME = /^(chunks_)?[\da-f]{8}-[\da-f]{4}-[\da-f]{4}-[\da-f]{4}-[\da-f]{12}$/i;

const zodValidationInfo =
    z.preprocess((str: any, ctx) => {
        try {
            return JSON.parse(str);
        } catch {
            ctx.addIssue({
                code: 'custom',
                message: "Invalid JSON",
            });
            return z.NEVER;
        }
    }, z.object({
        uploadId: z.string().uuid(),
        uploadSize: z.number().min(1),
        part: z.number().int().min(1).max(MAX_UPLOAD_CHUNKS),
        total: z.number().int().min(1).max(MAX_UPLOAD_CHUNKS),
        fileName: z.string().optional(),
        fileType: z.string().optional(),
    }).refine(info => info.part <= info.total));

export type LoadUploadFilesOptions = {
    allowUpload?: (file: File, info: z.infer<typeof zodValidationInfo>) => boolean | Promise<boolean>;
    onFinished?: (fileId: string, totalSize: number) => void | Promise<void>;
    maxUploadTime?: number;
    maxUploadSize?: number;
    maxDirectorySize?: number;
    tempDirectory: string;
};

export const DEFAULT_BIG_FILE_UPLOAD_OPTIONS_SERVER: Required<Omit<LoadUploadFilesOptions, 'allowUpload' | 'onFinished'>> = {
    maxUploadTime: 1000 * 60 * 60 * 1.5, // 1.5 hour
    maxUploadSize: 1024 * 1024 * 1024, // 1GB
    maxDirectorySize: 1024 * 1024 * 1024 * 50, // 50GB
    tempDirectory: path.join(os.tmpdir(), "astro_forms_big_files_uploads"),
};

const ACTIVE_FINISHED_UPLOADS = new Set<string>();

async function loadUploadFiles(astro: AstroGlobalLike, options: Partial<LoadUploadFilesOptions> = {}) {
    const uploadOptions = { ...DEFAULT_BIG_FILE_UPLOAD_OPTIONS_SERVER, ...options };
    const { maxUploadTime, tempDirectory } = uploadOptions;
    if (astro.request.method !== "POST" || !await validateFrom(astro)) {
        return false;
    }

    if (await getFormValue(astro.request, "astroBigFileUpload") !== "true") {
        return false;
    }

    const hasWait = await getFormValue(astro.request, "wait");
    if (hasWait) {
        const thisWait = String(hasWait);
        return Response.json({ ok: true, wait: ACTIVE_FINISHED_UPLOADS.has(thisWait) });
    }


    await fs.mkdir(tempDirectory, { recursive: true });
    await deleteOldUploads(tempDirectory, maxUploadTime);
    const uploadInfo = await getFormValue(astro.request, "info");
    const uploadFileMayBe = await getFormValue(astro.request, "file");

    const { data, success } = zodValidationInfo.safeParse(uploadInfo);
    if (!success || uploadFileMayBe instanceof File === false) {
        return Response.json({ ok: false, error: "Invalid request" });
    }
    // One part of an upload at a time, so a repeated part can not assemble the file twice
    return await withLock([ACTIVE_FINISHED_UPLOADS, data.uploadId], () => saveUploadPart(uploadFileMayBe as File, data, uploadOptions));
}

async function saveUploadPart(uploadFile: File, info: z.infer<typeof zodValidationInfo>, options: typeof DEFAULT_BIG_FILE_UPLOAD_OPTIONS_SERVER & Partial<LoadUploadFilesOptions>) {
    const { allowUpload, onFinished, maxUploadSize, maxDirectorySize, tempDirectory } = options;
    const { uploadId, uploadSize, part, total, fileName, fileType } = info;

    const uploadFilePath = path.join(tempDirectory, uploadId);
    if (ACTIVE_FINISHED_UPLOADS.has(uploadId) || await checkIfFileExists(uploadFilePath)) {
        return Response.json({ ok: true, finished: true });
    }

    const uploadDir = path.join(tempDirectory, 'chunks_' + uploadId);
    await fs.mkdir(uploadDir, { recursive: true });

    const sendError = async (errorMessage: string, emptyDir = true, extraInfo?: any) => {
        if (emptyDir) {
            await fs.rm(uploadDir, { recursive: true, force: true });
            await fs.mkdir(uploadDir, { recursive: true });
        }
        const errorPath = path.join(uploadDir, 'error.txt');
        if (!await checkIfFileExists(errorPath)) {
            await fs.writeFile(path.join(uploadDir, 'error.txt'), errorMessage);
        }
        return Response.json({ ok: false, error: errorMessage, ...extraInfo });
    };

    if (typeof allowUpload === "function") {
        const namedPart = new File([uploadFile], fileName ?? uploadFile.name, { type: fileType ?? uploadFile.type });
        if (!await allowUpload(namedPart, info)) {
            return await sendError('File not allowed', true, {retry: false});
        }
    }

    if (uploadSize > maxUploadSize) {
        return await sendError('File size exceeded', true, {retry: false});
    }

    const addedSize = part === 1 ? uploadSize : uploadFile.size;
    if (await totalDirectorySize(tempDirectory) + addedSize > maxDirectorySize) {
        return await sendError("Directory size exceeded");
    }

    const newTotalSize = (await totalDirectorySize(uploadDir)) + uploadFile.size;
    if (newTotalSize > maxUploadSize) {
        return await sendError("Upload size exceeded");
    }

    const chunkSavePath = path.join(uploadDir, `${part}-${total}`);
    if (!await checkIfFileExists(chunkSavePath)) {
        const buffer = await uploadFile.arrayBuffer();
        // A part cut short by a failed write must not count as received
        const unfinishedPath = chunkSavePath + '.tmp';
        await fs.writeFile(unfinishedPath, Buffer.from(buffer));
        await fs.rename(unfinishedPath, chunkSavePath);
    }

    if (part !== total) {
        return Response.json({ ok: true });
    }

    const files = await fs.readdir(uploadDir);
    const missingChunks: number[] = [];
    for (let i = 1; i <= total; i++) {
        if (!files.includes(`${i}-${total}`)) {
            missingChunks.push(i);
        }
    }
    if (missingChunks.length > 0) {
        return await sendError(`Missing chunks ${missingChunks}, upload failed`, false, { missingChunks });
    }

    const partSizes = await Promise.all(Array.from({ length: total }, (_, i) => BigFile.loadFileSize(path.join(uploadDir, `${i + 1}-${total}`))));
    const receivedSize = partSizes.reduce((sum, size) => sum + size, 0);
    if (receivedSize !== uploadSize) {
        return await sendError('Upload size mismatch');
    }

    ACTIVE_FINISHED_UPLOADS.add(uploadId);
    assembleUpload(uploadDir, uploadFilePath, total)
        .then(() => onFinished?.(uploadId, uploadSize))
        .catch(error => FORM_OPTIONS.logs?.('error', `Big file upload ${uploadId} failed: ${error.message}`))
        .finally(() => ACTIVE_FINISHED_UPLOADS.delete(uploadId));

    return Response.json({ ok: true, finished: true });
}

async function* readParts(uploadDir: string, total: number) {
    for (let i = 1; i <= total; i++) {
        const partPath = path.join(uploadDir, `${i}-${total}`);
        yield* oldFs.createReadStream(partPath);
        await fs.rm(partPath, { force: true });
    }
}

async function assembleUpload(uploadDir: string, uploadFilePath: string, total: number) {
    const assembledPath = path.join(uploadDir, 'assembled');
    try {
        await pipeline(readParts(uploadDir, total), oldFs.createWriteStream(assembledPath));
        await fs.rename(assembledPath, uploadFilePath);
    } finally {
        await fs.rm(uploadDir, { recursive: true, force: true });
    }
}

export async function processBigFileUpload(astro: AstroGlobalLike, options: Partial<LoadUploadFilesOptions> = astro.locals.__formsInternalUtils.FORM_OPTIONS.forms?.bigFilesUpload?.bigFileServerOptions ?? {}) {
    const haveFileUpload = await loadUploadFiles(astro, options);
    if (haveFileUpload) {
        throw new ThrowOverrideResponse(haveFileUpload);
    }
}

async function deleteOldUploads(tempDirectory: string, maxUploadTime: number) {
    const files = await fs.readdir(tempDirectory);
    for (const file of files) {
        // The directory may hold other files, only uploads are deleted
        if (!UPLOAD_ENTRY_NAME.test(file)) {
            continue;
        }
        const fullPath = path.join(tempDirectory, file);

        try {
            const stat = await fs.stat(fullPath);
            if (Date.now() - stat.mtime.getTime() > maxUploadTime) {
                await fs.rm(fullPath, { recursive: true, force: true });
            }
        } catch (error) {
            if ((error as NodeJS.ErrnoException).code !== "ENOENT") {
                throw error;
            }
        }
    }
}

async function totalDirectorySize(directory: string) {
    const files = await fs.readdir(directory);
    let totalSize = 0;

    for (const file of files) {
        const fullPath = path.join(directory, file);
        try {
            const stat = await fs.stat(fullPath);

            if (stat.isDirectory()) {
                totalSize += await totalDirectorySize(fullPath);
            } else {
                totalSize += stat.size;
            }
        } catch (error) {
            if ((error as NodeJS.ErrnoException).code !== "ENOENT") {
                throw error;
            }
        }
    }

    return totalSize;
}

export async function checkIfFileExists(filePath: string) {
    try {
        const file = await fs.stat(filePath);
        return file.isFile();
    } catch {
        return false;
    }
}
