import unique from 'unique-selector';

export function saveState() {
    const scrolls = {};

    for (const el of document.querySelectorAll('*')) {
        if (!el.scrollTop) continue;
        try {
            scrolls[unique(el)] = el.scrollTop;
        } catch { }
    }

    try {
        sessionStorage.setItem(location.pathname, JSON.stringify(scrolls));
    } catch { }
}

export function restoreState() {
    let scrolls = {};
    try {
        scrolls = JSON.parse(sessionStorage.getItem(location.pathname) ?? '{}');
        sessionStorage.removeItem(location.pathname);
    } catch { }

    for (const scroll in scrolls) {
        try {
            document.querySelector(scroll)?.scrollTo(0, scrolls[scroll]);
        } catch { }
    }
}
