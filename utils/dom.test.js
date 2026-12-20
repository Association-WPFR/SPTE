import { readFileSync } from 'node:fs';
import { join } from 'node:path';
import { describe, expect, it, beforeEach, vi } from 'vitest';
import {
	addForeignToolTip,
	addEditorHighlighter,
	addPermalinkButton,
	matchTextWrapping,
	hideNonWarningRows,
	showAllRows,
	moveFrenchRowToFirst,
	moveFrenchLocaleCardToFirst,
	sortWordPressVersionCards,
	sortWordPressVersionCardsAcrossPages,
	setRowCheckboxSafely,
	setErrorRowsSelection,
	FRENCH_TRANSLATION_SET_LINK,
	getProjectName,
} from './dom';

// Fixtures réelles, cf. utils/fixtures/*.html pour leur provenance.
const translationsTableHTML = readFileSync(join(__dirname, 'fixtures/translations-table.html'), 'utf-8');
const statsTableHTML = readFileSync(join(__dirname, 'fixtures/stats-table.html'), 'utf-8');
const translationSetsHTML = readFileSync(join(__dirname, 'fixtures/translation-sets.html'), 'utf-8');
const localesListHTML = readFileSync(join(__dirname, 'fixtures/locales-list.html'), 'utf-8');
const wpVersionsListHTML = readFileSync(join(__dirname, 'fixtures/wp-versions-list.html'), 'utf-8');
const wpVersionsListPage2HTML = readFileSync(join(__dirname, 'fixtures/wp-versions-list-page-2.html'), 'utf-8');

describe('addForeignToolTip', () => {
	beforeEach(() => {
		document.body.innerHTML = translationsTableHTML;
	});

	it('ajoute la tooltip sur une ligne normale (td.actions présent)', () => {
		const translated = document.querySelector('#preview-1-1 .translation-text');
		addForeignToolTip(translated);
		const hook = document.querySelector('#preview-1-1 td.actions');
		expect(hook.querySelector('.sp-foreign-tooltip')).not.toBeNull();
	});

	it('ne plante pas sur la ligne d’historique (pas de td.actions) — bug confirmé le 2026-09-14', () => {
		const historyRow = document.querySelector('#preview-3-3');
		// La ligne d'historique n'a pas de .translation-text ; on simule l'appel tel qu'il
		// arriverait réellement (translation = un élément quelconque de cette ligne).
		expect(() => addForeignToolTip(historyRow)).not.toThrow();
	});
});

describe('addPermalinkButton', () => {
	beforeEach(() => {
		document.body.innerHTML = translationsTableHTML;
		Object.assign(navigator, { clipboard: { writeText: vi.fn() } });
	});

	it('ajoute le bouton entre "Next" et le menu contextuel', () => {
		const brother = document.querySelector('#editor-1-1');
		addPermalinkButton(brother);
		const button = brother.querySelector('.sp-copy-permalink');
		expect(button).not.toBeNull();
		expect(brother.querySelector('.panel-header-actions__next').nextElementSibling).toBe(button);
		// SVG inline plutôt qu'un dashicon (police que WordPress remplace progressivement) ou un
		// emoji (toujours en couleur, tranche avec les autres boutons du panneau).
		expect(button.querySelector('svg')).not.toBeNull();
	});

	it('copie l’URL absolue du permalien au clic', () => {
		const brother = document.querySelector('#editor-1-1');
		addPermalinkButton(brother);
		/** @type {HTMLElement} */ (brother.querySelector('.sp-copy-permalink')).click();
		expect(navigator.clipboard.writeText).toHaveBeenCalledWith(
			expect.stringContaining('/projects/wp-plugins/example/stable/fr/default/'),
		);
	});

	it('ne l’ajoute qu’une seule fois si appelé plusieurs fois', () => {
		const brother = document.querySelector('#editor-1-1');
		addPermalinkButton(brother);
		addPermalinkButton(brother);
		expect(brother.querySelectorAll('.sp-copy-permalink')).toHaveLength(1);
	});

	it('ne plante pas si le bouton "Next" est absent', () => {
		const brother = document.createElement('div');
		expect(() => addPermalinkButton(brother)).not.toThrow();
	});
});

describe('addEditorHighlighter', () => {
	beforeEach(() => {
		document.body.innerHTML = translationsTableHTML;
	});

	it('clone la traduction dans le panneau d’édition suivant', () => {
		const translated = document.querySelector('#preview-1-1 .translation-text');
		addEditorHighlighter(translated);
		const sourceDetails = document.querySelector('#editor-1-1 .source-details');
		expect(sourceDetails.querySelector('.sp-editor-highlighter')).not.toBeNull();
		expect(sourceDetails.querySelector('.sp-editor-highlighter')?.textContent).toBe('Fichier');
	});

	it('ne plante pas sur la toute dernière ligne du tableau (pas de ligne suivante) — bug confirmé le 2026-09-14', () => {
		// La ligne 4-4 (dernière du tbody) est immédiatement suivie de rien : on la place
		// artificiellement en dernière position pour isoler le cas.
		const lastRow = document.querySelector('#preview-4-4');
		lastRow.parentElement.appendChild(lastRow);
		const translated = lastRow.querySelector('.original-text'); // pas de .translation-text ici, peu importe pour ce test
		expect(() => addEditorHighlighter(translated)).not.toThrow();
	});
});

// Idée d'amélioration remontée par Jason (2026-09-15, captures d'écran) : le highlighter et le
// textarea de traduction n'avaient pas la même largeur de texte utile, décalant le retour à la
// ligne des chaînes multi-lignes et gênant la comparaison visuelle.
describe('matchTextWrapping', () => {
	it('copie la largeur, le padding, les bordures et la police du textarea', () => {
		const textarea = document.createElement('textarea');
		textarea.setAttribute('style', 'box-sizing: border-box; width: 480px; padding-left: 8px; padding-right: 8px; border-left-style: solid; border-left-width: 1px; border-right-style: solid; border-right-width: 1px; font-family: Arial; font-size: 14px; letter-spacing: 0.5px; word-spacing: 1px;');
		document.body.append(textarea);

		const el = document.createElement('div');
		matchTextWrapping(el, textarea);

		expect(el.style.boxSizing).toBe('border-box');
		expect(el.style.width).toBe('480px');
		expect(el.style.paddingLeft).toBe('8px');
		expect(el.style.paddingRight).toBe('8px');
		expect(el.style.borderLeftWidth).toBe('1px');
		expect(el.style.borderRightWidth).toBe('1px');
		expect(el.style.fontFamily).toBe('Arial');
		expect(el.style.fontSize).toBe('14px');
		expect(el.style.letterSpacing).toBe('0.5px');
		expect(el.style.wordSpacing).toBe('1px');
	});
});

describe('hideNonWarningRows / showAllRows', () => {
	beforeEach(() => {
		document.body.innerHTML = translationsTableHTML;
	});

	it('masque toutes les lignes sans avertissement, y compris la ligne d’historique sans case à cocher — bug confirmé le 2026-09-14', () => {
		const rows = document.querySelectorAll('tr.preview:not(.sp-has-spte-warning)');
		expect(rows.length).toBeGreaterThan(1);
		expect(() => hideNonWarningRows(rows, true)).not.toThrow();
		rows.forEach((row) => {
			expect(/** @type {HTMLElement} */ (row).style.display).toBe('none');
		});
	});

	it('décoche la case des lignes qui en ont une, ignore silencieusement celles qui n’en ont pas', () => {
		const checkbox = /** @type {HTMLInputElement} */ (document.querySelector('#preview-1-1 input[type=checkbox]'));
		checkbox.checked = true;
		const rows = document.querySelectorAll('tr.preview:not(.sp-has-spte-warning)');
		hideNonWarningRows(rows, true);
		expect(checkbox.checked).toBe(false);
	});

	it('réaffiche toutes les lignes avec "Tout"', () => {
		const rows = document.querySelectorAll('tr.preview:not(.sp-has-spte-warning)');
		hideNonWarningRows(rows, false);
		showAllRows(rows);
		rows.forEach((row) => {
			expect(/** @type {HTMLElement} */ (row).style.display).toBe('table-row');
		});
	});
});

describe('setRowCheckboxSafely', () => {
	beforeEach(() => {
		document.body.innerHTML = translationsTableHTML;
	});

	it('coche/décoche la case quand elle existe', () => {
		const row = document.querySelector('#preview-1-1');
		expect(setRowCheckboxSafely(row, true)).toBe(true);
		expect(/** @type {HTMLInputElement} */ (row.querySelector('input[type=checkbox]')).checked).toBe(true);
		expect(setRowCheckboxSafely(row, false)).toBe(true);
		expect(/** @type {HTMLInputElement} */ (row.querySelector('input[type=checkbox]')).checked).toBe(false);
	});

	it('ne plante pas sur la ligne d’historique sans case à cocher — bug confirmé le 2026-09-14', () => {
		const historyRow = document.querySelector('#preview-3-3');
		expect(() => setRowCheckboxSafely(historyRow, true)).not.toThrow();
		expect(setRowCheckboxSafely(historyRow, true)).toBe(false);
	});
});

describe('setErrorRowsSelection', () => {
	beforeEach(() => {
		document.body.innerHTML = translationsTableHTML;
	});

	it('coche toutes les lignes en erreur "certain" et retourne le compte', () => {
		const errorRows = document.querySelectorAll('tr.preview.sp-has-spte-error');
		expect(errorRows.length).toBeGreaterThan(0);
		const count = setErrorRowsSelection(errorRows, true);
		expect(count).toBe(errorRows.length);
		errorRows.forEach((row) => {
			expect(/** @type {HTMLInputElement} */ (row.querySelector('input[type=checkbox]')).checked).toBe(true);
		});
	});

	it('décoche toutes les lignes en erreur et retourne 0', () => {
		const errorRows = document.querySelectorAll('tr.preview.sp-has-spte-error');
		setErrorRowsSelection(errorRows, true);
		const count = setErrorRowsSelection(errorRows, false);
		expect(count).toBe(0);
		errorRows.forEach((row) => {
			expect(/** @type {HTMLInputElement} */ (row.querySelector('input[type=checkbox]')).checked).toBe(false);
		});
	});
});

describe('moveFrenchRowToFirst', () => {
	beforeEach(() => {
		document.body.innerHTML = statsTableHTML;
	});

	it('remonte la ligne française en première position (structure #stats-table actuelle)', () => {
		const frenchLink = document.querySelector('a[href*="/locale/fr/"]');
		const tbody = document.querySelector('#stats-table tbody');
		expect(tbody.querySelector('tr:first-child th')?.getAttribute('title')).toBe('af');

		const moved = moveFrenchRowToFirst(frenchLink, false);

		expect(moved).toBe(true);
		expect(tbody.querySelector('tr:first-child th')?.getAttribute('title')).toBe('fr_FR');
	});

	it('ne fait rien si GlotDict est présent (évite le conflit avec son propre réordonnancement)', () => {
		const frenchLink = document.querySelector('a[href*="/locale/fr/"]');
		const tbody = document.querySelector('#stats-table tbody');

		const moved = moveFrenchRowToFirst(frenchLink, true);

		expect(moved).toBe(false);
		expect(tbody.querySelector('tr:first-child th')?.getAttribute('title')).toBe('af');
	});

	it('ne plante pas si le lien français est absent (sélecteur mort, ex: #locales disparu)', () => {
		expect(() => moveFrenchRowToFirst(null, false)).not.toThrow();
		expect(moveFrenchRowToFirst(null, false)).toBe(false);
	});

	it('remonte la ligne française du tableau des locales d’une page de projet (#translation-sets)', () => {
		document.body.innerHTML = translationSetsHTML;
		const frenchLink = document.querySelector(FRENCH_TRANSLATION_SET_LINK);
		const tbody = document.querySelector('#translation-sets tbody');
		expect(frenchLink.getAttribute('href')).toBe('/projects/wp/dev/admin/fr/default/');

		const moved = moveFrenchRowToFirst(frenchLink, false);

		expect(moved).toBe(true);
		expect(tbody.querySelector('tr:first-child a')?.textContent).toBe('French (France)');
		expect(tbody.querySelectorAll('tr')).toHaveLength(4);
	});

	it('trouve la ligne française même si le slug du projet contient « fr » (sélecteur sur la fin d’URL)', () => {
		document.body.innerHTML = translationSetsHTML.replaceAll('/projects/wp/dev/admin/', '/projects/wp-plugins/fr/stable/');
		const frenchLink = document.querySelector(FRENCH_TRANSLATION_SET_LINK);

		expect(frenchLink?.textContent).toBe('French (France)');
		// L'ancien sélecteur (« contient /fr/ ») tombait sur la première ligne.
		expect(document.querySelector('#translation-sets tr a[href*="/fr/"]')?.textContent).toBe('Bulgarian');
	});
});

describe('moveFrenchLocaleCardToFirst', () => {
	beforeEach(() => {
		document.body.innerHTML = localesListHTML;
	});

	it('remonte la carte française en première position (annuaire #locales de la page d’accueil)', () => {
		const frenchLink = document.querySelector('a[href="/locale/fr/"]');
		const localesList = document.querySelector('#locales');
		expect(localesList.firstElementChild.querySelector('.code a')?.textContent).toBe('af');

		const moved = moveFrenchLocaleCardToFirst(frenchLink, false);

		expect(moved).toBe(true);
		expect(localesList.firstElementChild.querySelector('.code a')?.textContent).toBe('fr_FR');
	});

	it('ne fait rien si GlotDict est présent (évite le conflit avec son propre réordonnancement)', () => {
		const frenchLink = document.querySelector('a[href="/locale/fr/"]');
		const localesList = document.querySelector('#locales');

		const moved = moveFrenchLocaleCardToFirst(frenchLink, true);

		expect(moved).toBe(false);
		expect(localesList.firstElementChild.querySelector('.code a')?.textContent).toBe('af');
	});

	it('ne plante pas si le lien français est absent (sélecteur mort)', () => {
		expect(() => moveFrenchLocaleCardToFirst(null, false)).not.toThrow();
		expect(moveFrenchLocaleCardToFirst(null, false)).toBe(false);
	});
});

describe('sortWordPressVersionCards', () => {
	beforeEach(() => {
		document.body.innerHTML = wpVersionsListHTML;
	});

	const names = () => Array.from(document.querySelectorAll('#projects .project-name a'), (a) => a.textContent);

	it('place la version en développement en premier puis trie les versions de la plus récente à la plus ancienne', () => {
		const sorted = sortWordPressVersionCards(document.querySelector('#projects'));

		expect(sorted).toBe(true);
		expect(names()).toEqual(['7.1.x - Development', '7.0.x', '6.10.x', '6.9.x', '6.2.x', '4.8.x']);
	});

	it('ne fait rien si les cartes ne sont pas des versions (ex: liste de plugins)', () => {
		document.querySelector('#projects .project-name a').textContent = 'Akismet';

		expect(sortWordPressVersionCards(document.querySelector('#projects'))).toBe(false);
		expect(names()[0]).toBe('Akismet');
	});

	it('ne fait rien si la liste est déjà triée', () => {
		const list = document.querySelector('#projects');
		sortWordPressVersionCards(list);

		expect(sortWordPressVersionCards(list)).toBe(false);
	});

	it('laisse l’ordre du serveur quand un filtre de la barre de tri est appliqué', () => {
		const before = names();

		expect(sortWordPressVersionCards(document.querySelector('#projects'), '?s=&page=1&filter=strings-remaining')).toBe(false);
		expect(names()).toEqual(before);
	});

	it('trie quand la query string ne contient pas de filtre (ex: pagination seule)', () => {
		expect(sortWordPressVersionCards(document.querySelector('#projects'), '?page=2')).toBe(true);
	});

	it('ne plante pas sans liste', () => {
		expect(sortWordPressVersionCards(null)).toBe(false);
	});
});

describe('sortWordPressVersionCardsAcrossPages', () => {
	beforeEach(() => {
		document.body.innerHTML = wpVersionsListHTML;
	});

	const names = () => Array.from(document.querySelectorAll('#projects .project-name a'), (a) => a.textContent);
	const list = () => document.querySelector('#projects');

	it('ajoute les cartes des autres pages (sans doublon), trie le tout et masque la pagination', async () => {
		const fetchPage = vi.fn().mockResolvedValue(wpVersionsListPage2HTML);

		const added = await sortWordPressVersionCardsAcrossPages(list(), '', fetchPage);

		expect(added).toBe(true);
		expect(fetchPage).toHaveBeenCalledTimes(1);
		expect(fetchPage).toHaveBeenCalledWith('http://localhost:3000/locale/fr/default/wp/?page=2');
		expect(names()).toEqual(['7.2.x - Development', '7.1.x - Development', '7.0.x', '6.10.x', '6.9.x', '6.2.x', '4.8.x']);
		expect(/** @type {HTMLElement} */ (document.querySelector('.paging')).style.display).toBe('none');
	});

	it('conserve le tri de la page courante si la récupération des autres pages échoue', async () => {
		const fetchPage = vi.fn().mockRejectedValue(new Error('réseau'));

		const added = await sortWordPressVersionCardsAcrossPages(list(), '', fetchPage);

		expect(added).toBe(false);
		expect(names()).toEqual(['7.1.x - Development', '7.0.x', '6.10.x', '6.9.x', '6.2.x', '4.8.x']);
		expect(/** @type {HTMLElement} */ (document.querySelector('.paging')).style.display).toBe('');
	});

	it('ne fait rien quand un filtre de la barre de tri est appliqué', async () => {
		const fetchPage = vi.fn();
		const before = names();

		const added = await sortWordPressVersionCardsAcrossPages(list(), '?filter=strings-remaining', fetchPage);

		expect(added).toBe(false);
		expect(fetchPage).not.toHaveBeenCalled();
		expect(names()).toEqual(before);
	});

	it('ne fait rien si les cartes ne sont pas des versions (ex: liste de plugins)', async () => {
		document.querySelector('#projects .project-name a').textContent = 'Akismet';
		const fetchPage = vi.fn();

		expect(await sortWordPressVersionCardsAcrossPages(list(), '', fetchPage)).toBe(false);
		expect(fetchPage).not.toHaveBeenCalled();
	});

	it('ne récupère rien s\'il n\'y a pas de pagination', async () => {
		document.querySelector('.paging').remove();
		const fetchPage = vi.fn();

		expect(await sortWordPressVersionCardsAcrossPages(list(), '', fetchPage)).toBe(false);
		expect(fetchPage).not.toHaveBeenCalled();
		expect(names()[0]).toBe('7.1.x - Development');
	});
});

// Fils d'Ariane relevés sur translate.wordpress.org le 2026-12-20.
describe('getProjectName', () => {
	const projects = '<li><a href="/projects/">Projects</a></li>';
	const locale = '<li>French (France)</li>';

	it.each([
		['une extension (stable)', 'WooCommerce', '<li>Plugins: <a href="/projects/wp-plugins/woocommerce/">WooCommerce</a></li><li><a href="/projects/wp-plugins/woocommerce/stable/">Stable (latest release)</a></li>'],
		['une extension (readme)', 'Suziwan Referrer Log', '<li>Plugins: <a href="/projects/wp-plugins/suziwan-referrer-log/">Suziwan Referrer Log</a></li><li><a href="/projects/wp-plugins/suziwan-referrer-log/stable-readme/">Stable Readme (latest release)</a></li>'],
		['un thème', 'Astra', '<li>Themes: <a href="/projects/wp-themes/astra/">Astra</a></li>'],
		['un projet Meta', 'Rosetta', '<li><a href="/projects/meta/">Meta</a></li><li><a href="/projects/meta/rosetta/">Rosetta</a></li>'],
		['une application', 'WordPress for Android', '<li><a href="/projects/apps/">Apps</a></li><li><a href="/projects/apps/android/">WordPress for Android</a></li><li><a href="/projects/apps/android/dev/">Development</a></li>'],
	])('lit le nom pour %s', (_, expected, items) => {
		document.body.innerHTML = `<ul class="breadcrumb">${projects}${items}${locale}</ul>`;
		expect(getProjectName(document)).toBe(expected);
	});

	it('ignore un élément intermédiaire « Plugins » (ancien fil d’Ariane)', () => {
		document.body.innerHTML = `<ul class="breadcrumb">${projects}<li><a href="/projects/wp-plugins/">Plugins</a></li><li><a href="/projects/wp-plugins/woocommerce/">WooCommerce</a></li><li><a href="/projects/wp-plugins/woocommerce/stable/">Stable (latest release)</a></li>${locale}</ul>`;
		expect(getProjectName(document)).toBe('WooCommerce');
	});

	it('retourne une chaîne vide sur la page de cohérence ou sans fil d’Ariane', () => {
		document.body.innerHTML = '<ul class="breadcrumb"><li><a href="/">Locales</a></li><li>Translation Consistency</li></ul>';
		expect(getProjectName(document)).toBe('');
		document.body.innerHTML = '';
		expect(getProjectName(document)).toBe('');
	});
});
