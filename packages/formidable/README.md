# Astro Formidable

Allow you to use formidable for request parse.


>  If parsing form data does not work with the default `Astro.request.formData()`.

## Usage

`pages/upload.json.ts`
```ts
import type {APIRoute} from 'astro';
import {parseAstroForm, isFormidableFile} from '@astro-utils/formidable';
import fs from 'fs/promises';

export const POST: APIRoute = async ({request}) => {
    const formData = await parseAstroForm(request);
    let name = 'Not-File';

    const file = formData.getFile('file');
    if(isFormidableFile(file)){
        const content = await fs.readFile(file.filepath);
        name = file.originalFilename + ' - ' + content.length;
    }

    return new Response(name);
}
```

A refused form, like one over the size limit or with more than 1000 files (`maxFiles`) or urlencoded fields (`maxFields`), gives an empty result. A failed write, or an exception from your `filter` or `filename` option, throws. The name of an uploaded file comes from the user, do not use it as a path.

`pages/index.page`
```astro
---
import {parseAstroForm, isFormidableFile} from '@astro-utils/formidable';

if(Astro.request.method === "POST"){
    const formData: FormData = await parseAstroForm(Astro.request);

    const file = formData.getFile('my-file');
    if(isFormidableFile(file)){
        console.log('The user upload a file');
    }
}
---
```
