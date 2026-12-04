export default {
    name: 'stub',
    check: component => component.isStub === true,
    renderToStaticMarkup: () => ({ html: '' }),
    renderHydrationScript: () => '<script>window.stubHydration = true;</script>',
};
