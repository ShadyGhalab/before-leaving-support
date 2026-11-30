/* Progressive enhancement only: all public content is readable without JavaScript. */
(() => {
    'use strict';
    const nav = document.getElementById('siteNav');
    const menuButton = document.getElementById('menuButton');
    const navLinks = document.getElementById('navLinks');
    if (nav && menuButton && navLinks) {
        const mobile = window.matchMedia('(max-width: 860px)');
        let open = false;
        const renderMenu = () => {
            navLinks.hidden = mobile.matches && !open;
            navLinks.classList.toggle('open', mobile.matches && open);
            menuButton.setAttribute('aria-expanded', String(mobile.matches && open));
            menuButton.setAttribute('aria-label', open ? 'Close menu' : 'Open menu');
        };
        const closeMenu = (restoreFocus = false) => {
            open = false;
            renderMenu();
            if (restoreFocus) menuButton.focus();
        };
        menuButton.addEventListener('click', () => { open = !open; renderMenu(); });
        navLinks.addEventListener('click', (event) => {
            if (event.target instanceof Element && event.target.closest('a')) closeMenu();
        });
        document.addEventListener('keydown', (event) => {
            if (event.key === 'Escape' && open) closeMenu(true);
        });
        document.addEventListener('click', (event) => {
            if (open && event.target instanceof Node && !nav.contains(event.target)) closeMenu();
        });
        const onViewportChange = () => {
            const focusWasInMenu = navLinks.contains(document.activeElement);
            closeMenu(mobile.matches && focusWasInMenu);
        };
        if (mobile.addEventListener) mobile.addEventListener('change', onViewportChange);
        else mobile.addListener(onViewportChange);
        renderMenu();
        document.body.classList.add('js-enhanced');
        const updateNav = () => nav.classList.toggle('scrolled', window.scrollY > 18);
        updateNav();
        window.addEventListener('scroll', updateNav, { passive: true });
    }
    // The source CSS reveal treatment is intentionally overridden: no JS-dependent hidden text.
    document.querySelectorAll('.reveal').forEach(element => element.classList.add('visible'));
    const track = document.getElementById('storyTrack');
    const prev = document.getElementById('storyPrev');
    const next = document.getElementById('storyNext');
    if (track && prev && next) {
        const updateControls = () => {
            const remaining = track.scrollWidth - track.clientWidth - track.scrollLeft;
            prev.disabled = track.scrollLeft <= 2;
            next.disabled = remaining <= 2;
        };
        const distance = () => {
            const cards = track.querySelectorAll('.story-card');
            return cards.length > 1
                ? Math.abs(cards[1].offsetLeft - cards[0].offsetLeft)
                : track.clientWidth;
        };
        const scroll = (direction) => track.scrollBy({
            left: direction * distance(),
            behavior: window.matchMedia('(prefers-reduced-motion: reduce)').matches ? 'auto' : 'smooth'
        });
        prev.addEventListener('click', () => scroll(-1));
        next.addEventListener('click', () => scroll(1));
        track.addEventListener('scroll', updateControls, { passive: true });
        window.addEventListener('resize', updateControls, { passive: true });
        if (typeof ResizeObserver !== 'undefined') {
            const observer = new ResizeObserver(updateControls);
            observer.observe(track);
        }
        updateControls();
    }
})();

/* Local sample checklist — no network calls or persistent state. */
(() => {
    'use strict';
    const root = document.getElementById('try-readykin');
    if (!root) return;
    const scenario = root.querySelector('#ready-demo-scenario'), list = root.querySelector('#ready-demo-list'), progress = root.querySelector('#ready-demo-progress'), count = root.querySelector('[data-ready-count]'), status = root.querySelector('.ready-demo-status');
    const examples = {"weekend":["Travel documents if needed","Phone and charger","Weather-appropriate clothes","Toiletries","Check the departure time"],"work":["Keys and wallet","Phone and charger","Work laptop","Lunch or water bottle","Check your first appointment"],"pet":["Food and water","Lead or carrier","Waste bags","Medication if prescribed","Confirm the care schedule"]};
    const update = () => {
        const boxes = [...list.querySelectorAll('input[type="checkbox"]')], checked = boxes.filter(b => b.checked).length;
        progress.max = boxes.length; progress.value = checked; count.textContent = checked + ' of ' + boxes.length + ' ready';
        status.textContent = checked === boxes.length ? 'Sample plan complete! You can choose another situation.' : checked ? (boxes.length - checked) + ' items left on your sample plan.' : 'Start checking off your essentials.';
    };
    const reset = () => {
        const items = examples[scenario.value] || examples.weekend;
        list.replaceChildren(...items.map(item => {
            const label = document.createElement('label'), input = document.createElement('input'), text = document.createElement('span');
            label.className = 'ready-demo-item'; input.type = 'checkbox'; text.textContent = item;
            label.append(input, text); return label;
        }));
        update();
    };
    scenario.addEventListener('change', reset); list.addEventListener('change', update);
    root.querySelector('.ready-demo-reset').addEventListener('click', reset);
    reset();
})();
