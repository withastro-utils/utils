import {EventEmitter} from 'node:events';

export default class FormidableRequest extends EventEmitter {
    headers: { [key: string]: string };

    constructor(private request: Request) {
        super();
        this.headers = Object.fromEntries(request.headers.entries());

        // Without a length formidable reads nothing
        this.headers['transfer-encoding'] ??= 'chunked';
    }

    pause() {
    }

    resume() {
    }

    async sendBody(sizeLimit: number) {
        let received = 0;

        for await (const chunk of <any>this.request.body ?? []) {
            received += chunk.byteLength;
            if (received > sizeLimit) {
                this.emit('aborted');
                return;
            }
            this.emit('data', Buffer.from(chunk));
        }

        this.emit('end');
    }
}
