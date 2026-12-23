import {ExpressRoute} from '@astro-utils/express-endpoints';
import {z} from 'zod';

const router = new ExpressRoute();

router.body('auto');

// this validation applies to the PUT route only, and `req.body` is typed by it
export const PUT = router.validate({
    body: z.object({
        name: z.string()
    })
}).route(async (req, res) => {
    await new Promise(res => setTimeout(res, 1000));
    res.json({
        name: req.body.name,
        url: 'This is a PUT request'
    });
});

export const POST = router.route((req, res) => {
    const myFile = req.filesOne.myFile;

    res.json({
        name: myFile?.name || 'No file',
    });
});
