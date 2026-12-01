/**
 * questionnaires.js — the online questionnaires on the home page (section #questionnaires).
 *
 * The forms are defined in backend/data/questionnaires.json and come with the catalog (catalog.questionnaires,
 * already translated by the server). js/main.js loads the catalog and hands it over with the "vis:catalog" event.
 *
 * Flow:
 *   1. #q-list: one card per questionnaire, grouped (selection, datasheets, calibration).
 *   2. A card (or a link to #q-<id>, e.g. from the Applicator page) opens the form in #q-panel instead of the list.
 *   3. Fields with a "when" condition are only shown (and sent) when another answer matches.
 *   4. Answers are kept as a draft in localStorage while typing (contact details are shared by all questionnaires).
 *   5. "Send" → POST /api/questionnaire { form, answers, lang } → stored with the inquiries; the visitor gets a
 *      reference number. "Print / PDF" prints only the form.
 *
 * Field types: text, email, number, textarea, choice (radio chips), multi (checkbox chips),
 * mnm (min / nom. / max numbers), minmax (min / max numbers); "units": true adds a unit input to a range.
 */
(() => {
    // ---------- Basics ----------
    const $ = (sel, root = document) => root.querySelector(sel);
    const $$ = (sel, root = document) => [...root.querySelectorAll(sel)];
    const HTML_ESCAPES = { '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' };
    const esc = (value) => String(value ?? '').replace(/[&<>"']/g, (c) => HTML_ESCAPES[c]);
    const { t: T, lang: LANG } = window.I18N;

    const list = $('#q-list');
    const panel = $('#q-panel');
    if (!list || !panel) return; // not the home page

    /** The questionnaires block of the catalog, and the form that is open (null: the list is shown). */
    let q = null;
    let current = null;

    /** Draft answers per questionnaire, and the contact details shared by all of them. */
    const draftKey = (id) => `vis-q-${id}`;
    const CONTACT_KEY = 'vis-q-contact';
    const SAVE_DELAY_MS = 400;

    const load = (key) => {
        try { return JSON.parse(localStorage.getItem(key)) || {}; } catch { return {}; }
    };
    const store = (key, value) => {
        try { localStorage.setItem(key, JSON.stringify(value)); } catch { /* private mode */ }
    };
    const forget = (key) => {
        try { localStorage.removeItem(key); } catch { /* private mode */ }
    };

    // ---------- Form structure ----------
    /** The sections of a form, incl. the shared contact, measuring point and comment sections: [{ title, fields }]. */
    function sectionsOf(form) {
        const closing = q.closing.filter((field) => !field.groups || field.groups.includes(form.group));
        return [
            { title: q.contactTitle, fields: q.contact },
            ...(form.positions === false ? [] : [{ title: q.positionsTitle, fields: q.positions }]),
            ...form.sections,
            { title: q.closingTitle, fields: closing },
        ];
    }
    const fieldsOf = (form) => sectionsOf(form).flatMap((section) => section.fields);
    const RANGE_PARTS = { mnm: ['min', 'nom', 'max'], minmax: ['min', 'max'] };
    const partLabel = (part) => ({ min: T('min.'), nom: T('nom.'), max: T('max.') }[part]);

    // ---------- List of questionnaires ----------
    function renderList() {
        $('#q-intro').textContent = q.intro;
        list.innerHTML = q.groups.map((group) => {
            const forms = q.forms.filter((form) => form.group === group.id);
            const cards = forms.map((form) => `
                <a href="#q-${esc(form.id)}" class="q-card" data-q="${esc(form.id)}">
                    <img src="${esc(form.image)}" alt="" loading="lazy">
                    <span class="q-card-body"><strong>${esc(form.title)}</strong><small>${esc(form.text)}</small>
                        <em>${T('Fill in online →')}</em></span>
                </a>`).join('');
            return `<div id="q-group-${esc(group.id)}" class="q-group">
                <h3 class="q-group-title">${esc(group.name)} <span>${forms.length}</span></h3>
                <div class="grid sm:grid-cols-2 lg:grid-cols-3 xl:grid-cols-4 gap-4">${cards}</div></div>`;
        }).join('');
    }

    // ---------- One form ----------
    /** The input(s) of one field; name = field id (ranges: id.min / id.nom / id.max / id.unit). */
    function inputHtml(field) {
        const id = `q-${field.id}`;
        const required = field.required ? ' required' : '';
        const placeholder = field.placeholder ? ` placeholder="${esc(field.placeholder)}"` : '';
        switch (field.type) {
            case 'textarea':
                return `<textarea id="${id}" name="${field.id}" rows="3" maxlength="3000" class="field"${placeholder}${required}></textarea>`;
            case 'number': {
                const limits = `${field.min !== undefined ? ` min="${field.min}"` : ''}${field.max !== undefined ? ` max="${field.max}"` : ''}`;
                return `<input id="${id}" name="${field.id}" type="number" step="any" inputmode="decimal"${limits} class="field"${placeholder}${required}>`;
            }
            case 'choice':
            case 'multi': {
                const type = field.type === 'choice' ? 'radio' : 'checkbox';
                const max = field.max ? ` data-max="${field.max}"` : '';
                return `<div class="q-opts" role="${type === 'radio' ? 'radiogroup' : 'group'}" aria-labelledby="${id}-label"${max}>`
                    + field.options.map(([value, label]) => `<label><input type="${type}" name="${field.id}" value="${esc(value)}">`
                        + `<span>${esc(label)}</span></label>`).join('')
                    + '</div>';
            }
            case 'mnm':
            case 'minmax': {
                const parts = RANGE_PARTS[field.type].map((part) => `<label><span>${partLabel(part)}</span>`
                    + `<input name="${field.id}.${part}" type="number" step="any" inputmode="decimal" class="field"></label>`);
                if (field.units) {
                    parts.push(`<label><span>${T('unit')}</span>`
                        + `<input name="${field.id}.unit" type="text" maxlength="30" class="field" placeholder="${T('e.g. bar')}"></label>`);
                }
                return `<div class="q-range" role="group" aria-labelledby="${id}-label">${parts.join('')}</div>`;
            }
            default: {
                const type = field.type === 'email' ? 'email' : 'text';
                const auto = { company: 'organization', contact: 'name', phone: 'tel', email: 'email' }[field.id];
                return `<input id="${id}" name="${field.id}" type="${type}" maxlength="300" class="field"`
                    + `${auto ? ` autocomplete="${auto}"` : ''}${placeholder}${required}>`;
            }
        }
    }

    /** Wide fields (texts, option lists, ranges) take the whole row of the two-column grid. */
    const isWide = (field) => ['textarea', 'multi', 'mnm', 'minmax'].includes(field.type)
        || (field.type === 'choice' && field.options.length > 3);

    function fieldHtml(field) {
        const id = `q-${field.id}`;
        const grouped = ['choice', 'multi', 'mnm', 'minmax'].includes(field.type);
        const star = field.required ? ' <b class="q-req" aria-hidden="true">*</b>' : '';
        const labelTag = grouped
            ? `<p id="${id}-label" class="filter-label">${esc(field.label)}${star}</p>`
            : `<label for="${id}" class="filter-label">${esc(field.label)}${star}</label>`;
        const when = field.when ? ` data-when="${esc(JSON.stringify(field.when))}"` : '';
        const help = field.help ? `<p class="q-help">${esc(field.help)}</p>` : '';
        return `<div class="q-field${isWide(field) ? ' q-wide' : ''}" data-field="${esc(field.id)}"${when}>`
            + `${labelTag}${inputHtml(field)}${help}</div>`;
    }

    function renderForm(form) {
        const sections = sectionsOf(form).filter((section) => section.fields.length).map((section, i) => `
            <fieldset class="q-section">
                <legend><span class="q-step">${i + 1}</span>${esc(section.title)}</legend>
                <div class="q-grid">${section.fields.map(fieldHtml).join('')}</div>
            </fieldset>`).join('');
        panel.innerHTML = `
            <div class="q-head">
                <button type="button" class="q-back no-print" data-q-back>${T('← All questionnaires')}</button>
                <div class="flex flex-col md:flex-row md:items-start md:justify-between gap-4">
                    <div class="flex gap-4 items-start">
                        <img src="${esc(form.image)}" alt="" class="q-head-img">
                        <div><p class="eyebrow !mb-1">${esc(q.groups.find((g) => g.id === form.group).name)}</p>
                            <h3 class="text-2xl font-bold text-brand-ink">${esc(form.title)}</h3>
                            <p class="text-sm mt-1 max-w-2xl">${esc(form.text)}</p></div>
                    </div>
                    <div class="flex gap-2 shrink-0 no-print">
                        <button type="button" class="btn-small" data-q-print>${T('Print / PDF')}</button>
                        <button type="button" class="btn-small" data-q-clear>${T('Clear form')}</button>
                    </div>
                </div>
                <p class="text-xs mt-3 no-print">${T('Fields marked * are required. Your answers are saved in this browser until you send them.')}</p>
            </div>
            <form id="q-form" class="q-form" novalidate>
                ${sections}
                <input type="text" name="website" tabindex="-1" autocomplete="off" class="hidden" aria-hidden="true">
                <div class="q-submit no-print">
                    <p id="q-status" class="text-sm hidden" role="status"></p>
                    <div class="flex flex-wrap items-center gap-3">
                        <button type="submit" class="btn-primary">${T('Send questionnaire')}</button>
                        <p class="text-xs">${T('Installation sketches or drawings: send them to info@vis.az with the reference number you get after sending.')}</p>
                    </div>
                </div>
            </form>`;
        fillForm(form, { ...load(CONTACT_KEY), ...load(draftKey(form.id)) });
        applyConditions(form);
    }

    // ---------- Reading and filling answers ----------
    /** The answers in the form: { fieldId: string | string[] | { min, nom, max, unit } }. Empty fields are left out. */
    function readAnswers(form, onlyVisible = true) {
        const el = $('#q-form');
        const answers = {};
        if (!el) return answers; // already sent
        fieldsOf(form).forEach((field) => {
            if (onlyVisible && $(`[data-field="${field.id}"]`, el)?.classList.contains('hidden')) return;
            if (field.type === 'multi') {
                const values = $$(`input[name="${field.id}"]:checked`, el).map((box) => box.value);
                if (values.length) answers[field.id] = values;
            } else if (field.type === 'choice') {
                const picked = $(`input[name="${field.id}"]:checked`, el);
                if (picked) answers[field.id] = picked.value;
            } else if (RANGE_PARTS[field.type]) {
                const range = {};
                [...RANGE_PARTS[field.type], 'unit'].forEach((part) => {
                    const value = el.elements[`${field.id}.${part}`]?.value.trim();
                    if (value) range[part] = value;
                });
                if (Object.keys(range).length) answers[field.id] = range;
            } else {
                const value = el.elements[field.id]?.value.trim();
                if (value) answers[field.id] = value;
            }
        });
        return answers;
    }

    /** Puts saved answers back into the form. */
    function fillForm(form, answers) {
        const el = $('#q-form');
        fieldsOf(form).forEach((field) => {
            const value = answers[field.id];
            if (value === undefined) return;
            if (field.type === 'multi' || field.type === 'choice') {
                const values = Array.isArray(value) ? value : [value];
                $$(`input[name="${field.id}"]`, el).forEach((box) => { box.checked = values.includes(box.value); });
            } else if (RANGE_PARTS[field.type]) {
                Object.entries(value || {}).forEach(([part, v]) => {
                    const input = el.elements[`${field.id}.${part}`];
                    if (input) input.value = v;
                });
            } else if (el.elements[field.id]) {
                el.elements[field.id].value = value;
            }
        });
    }

    /** Shows / hides the fields with a "when" condition; hidden ones are disabled, so they are not checked or sent. */
    function applyConditions(form) {
        const answers = readAnswers(form, false);
        $$('[data-when]', panel).forEach((wrap) => {
            const { field, in: allowed } = JSON.parse(wrap.dataset.when);
            const value = answers[field];
            const values = Array.isArray(value) ? value : [value];
            const visible = allowed.some((option) => values.includes(option));
            wrap.classList.toggle('hidden', !visible);
            $$('input, textarea, select', wrap).forEach((input) => { input.disabled = !visible; });
        });
    }

    /** The contact details are remembered for the other questionnaires. */
    function saveContact(answers) {
        store(CONTACT_KEY, Object.fromEntries(q.contact.map((field) => [field.id, answers[field.id]]).filter(([, v]) => v)));
    }

    /** Saves the draft (and the contact details) shortly after the last change. */
    function saveDraft(form) {
        clearTimeout(saveDraft.timer);
        saveDraft.timer = setTimeout(() => {
            const answers = readAnswers(form, false);
            saveContact(answers);
            store(draftKey(form.id), answers);
        }, SAVE_DELAY_MS);
    }

    // ---------- Sending ----------
    function showStatus(message, ok) {
        const status = $('#q-status');
        status.textContent = message;
        status.classList.remove('hidden', 'text-red-600', 'text-green-700');
        status.classList.add(ok ? 'text-green-700' : 'text-red-600');
    }

    /** The first required visible field without an answer (or null). */
    function firstMissing(form, answers) {
        return fieldsOf(form).find((field) => field.required
            && !$(`[data-field="${field.id}"]`, panel).classList.contains('hidden')
            && answers[field.id] === undefined) || null;
    }

    async function submit(form) {
        const el = $('#q-form');
        const answers = readAnswers(form);
        const missing = firstMissing(form, answers);
        if (missing) {
            showStatus(T('Please fill in “{field}”.', { field: missing.label }), false);
            const wrap = $(`[data-field="${missing.id}"]`, panel);
            wrap.classList.add('q-missing');
            wrap.scrollIntoView({ behavior: 'smooth', block: 'center' });
            setTimeout(() => $('input, textarea', wrap)?.focus({ preventScroll: true }), 400);
            return;
        }
        const email = answers.email || '';
        if (!/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(email)) {
            showStatus(T('Please enter a valid email address.'), false);
            el.elements.email.focus();
            return;
        }
        const button = $('button[type="submit"]', el);
        button.disabled = true;
        try {
            const res = await fetch('/api/questionnaire', {
                method: 'POST',
                headers: { 'Content-Type': 'application/json' },
                body: JSON.stringify({ form: form.id, answers, lang: LANG, website: el.elements.website.value }),
            });
            const data = await res.json().catch(() => ({}));
            if (!res.ok) throw new Error(data.error || T('Request failed'));
            clearTimeout(saveDraft.timer);
            saveContact(answers);
            forget(draftKey(form.id));
            panel.querySelector('.q-form').outerHTML = `<div class="q-success">
                <p class="text-lg font-bold text-brand-ink mb-1">${T('Thank you, your questionnaire has been sent.')}</p>
                <p>${T('Reference number: {id}. An engineer will contact you shortly.', { id: `<strong>${esc(data.id || '')}</strong>` })}</p>
                <p class="text-sm mt-1">${T('Installation sketches or drawings: send them to info@vis.az with this reference number.')}</p>
                <button type="button" class="btn-small mt-4" data-q-back>${T('← All questionnaires')}</button></div>`;
            panel.scrollIntoView({ behavior: 'smooth' });
        } catch (err) {
            showStatus(err.message === 'Failed to fetch' ? T('Could not reach the server. Please try again later.') : err.message, false);
        } finally {
            button.disabled = false;
        }
    }

    // ---------- Opening and closing ----------
    const formById = (id) => q.forms.find((form) => form.id === id);

    function open(id) {
        const form = formById(id);
        if (!form) return;
        current = form;
        renderForm(form);
        list.classList.add('hidden');
        panel.classList.remove('hidden');
        history.replaceState(null, '', `#q-${id}`);
        $('#questionnaires').scrollIntoView({ behavior: 'smooth' });
    }

    function close(target = '#questionnaires') {
        current = null;
        panel.classList.add('hidden');
        panel.innerHTML = '';
        list.classList.remove('hidden');
        history.replaceState(null, '', target);
        $(target).scrollIntoView({ behavior: 'smooth' });
    }

    /** #q-<id> opens a questionnaire, #q-group-<id> scrolls to a group of the list. */
    function followHash() {
        const hash = decodeURIComponent(location.hash);
        if (hash.startsWith('#q-group-')) {
            if (current) close(hash);
            else $(hash)?.scrollIntoView({ behavior: 'smooth' });
        } else if (hash.startsWith('#q-') && formById(hash.slice(3))) {
            open(hash.slice(3));
        }
    }

    function bind() {
        list.addEventListener('click', (e) => {
            const card = e.target.closest('[data-q]');
            if (!card) return;
            e.preventDefault();
            open(card.dataset.q);
        });
        panel.addEventListener('click', (e) => {
            if (e.target.closest('[data-q-back]')) {
                close();
            } else if (e.target.closest('[data-q-print]')) {
                document.documentElement.classList.add('q-printing');
                window.print();
            } else if (e.target.closest('[data-q-clear]')) {
                clearTimeout(saveDraft.timer);
                forget(draftKey(current.id));
                renderForm(current);
            }
        });
        // Optional radio chips can be unchosen again by clicking the chosen one.
        panel.addEventListener('pointerdown', (e) => {
            const radio = e.target.closest('label')?.querySelector('input[type="radio"]');
            if (radio) radio.dataset.wasChecked = String(radio.checked);
        });
        panel.addEventListener('click', (e) => {
            const radio = e.target.matches('input[type="radio"]') ? e.target : null;
            if (radio && radio.dataset.wasChecked === 'true') {
                radio.checked = false;
                radio.dispatchEvent(new Event('change', { bubbles: true }));
            }
            if (radio) delete radio.dataset.wasChecked;
        });
        const onChange = (e) => {
            if (!current || !e.target.closest('#q-form')) return;
            e.target.closest('.q-field')?.classList.remove('q-missing');
            // Multi choice with a limit (e.g. "one or two parameters"): untick the box that goes over it.
            const limited = e.target.closest('[data-max]');
            if (limited && $$('input:checked', limited).length > Number(limited.dataset.max)) e.target.checked = false;
            applyConditions(current);
            saveDraft(current);
        };
        panel.addEventListener('input', onChange);
        panel.addEventListener('change', onChange);
        panel.addEventListener('submit', (e) => {
            e.preventDefault();
            submit(current);
        });
        window.addEventListener('afterprint', () => document.documentElement.classList.remove('q-printing'));
        window.addEventListener('hashchange', followHash);
    }

    // ---------- Start ----------
    function start(catalog) {
        if (q || !catalog.questionnaires) return;
        q = catalog.questionnaires;
        renderList();
        bind();
        followHash();
    }
    if (window.VIS_CATALOG) start(window.VIS_CATALOG);
    else document.addEventListener('vis:catalog', (e) => start(e.detail));
})();
