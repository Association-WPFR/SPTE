import { describe, expect, it } from 'vitest';
import {
	rgxBadWords,
	rgxSingleQuotes,
	rgxReversedQuote,
	rgxDoubleQuotes,
	rgxSlash,
	rgxOpenHook,
	rgxOpenParenthesis,
	rgxOpenBrace,
	rgxEllipsis,
	rgxAsciiEllipsis,
	rgxPeriod,
	rgxComma,
	rgxCloseHook,
	rgxCloseParenthesis,
	rgxCloseBrace,
	rgxExclamationPoint,
	rgxExclamationPointStrict,
	rgxPlusSign,
	rgxQuestionMark,
	rgxQuestionMarkStrict,
	rgxColon,
	rgxSemiColon,
	rgxSemiColonStrict,
	rgxClosingFrQuote,
	rgxOpenFrQuote,
	rgxEpicenePunctuation,
	rgxInversionApostrophe,
	rgxInversionMissingHyphen,
	rgxInversionExtraT,
	rgxRepeatedNbsp,
	rgxRepeatedSpaces,
	rules,
} from './rules';

/**
 * @param {RegExp} regex
 * @param {string} text
 * @returns {string[]}
 */
function matches(regex, text) {
	return [...text.matchAll(new RegExp(regex.source, regex.flags))].map((m) => m[0]);
}

describe('rgxBadWords', () => {
	it('détecte un mot déconseillé isolé', () => {
		expect(matches(rgxBadWords, 'Le fichier est un plug-in.')).toEqual(['plug-in']);
	});
	it('ne détecte rien dans un mot qui ne fait pas partie de la liste', () => {
		expect(matches(rgxBadWords, 'Ceci est une extension WordPress.')).toEqual([]);
	});
	it('ignore un mot précédé de « guillemet + espace » (citation)', () => {
		expect(matches(rgxBadWords, 'On dit « responsif » par erreur.')).toEqual([]);
	});
	// Anglicismes sans ambiguïté en français standard (cf. utils/rules.js).
	it.each([
		'plugin', 'greffon', 'uploader', 'downloader', 'customiser', 'updater', 'mr',
		'sidebar', 'shortcode', 'tooltip', 'breadcrumb', 'changelog', 'thumbnail',
		'addon', 'add-on', 'back-end', 'front-end', 'capabilities',
		'en-tête', 'et/ou', 'customizer', 'template', 'templates', 'add-ons', 'événement',
	])('détecte l’anglicisme "%s"', (word) => {
		expect(matches(rgxBadWords, `Un mot ici : ${word} et la suite.`)).toEqual([word]);
	});
	// Issue #42 : "évènement" (accent grave) est la forme prescrite par le glossaire officiel
	// WordPress depuis la réforme de 1990 — ne doit jamais être signalé, contrairement à
	// "événement" (accent aigu, forme désormais déconseillée).
	it('ignore la forme correcte "évènement" (accent grave)', () => {
		expect(matches(rgxBadWords, 'Un évènement important arrive.')).toEqual([]);
	});

	// Issue #93 : "entête" (sans trait d'union) est la forme validée par le glossaire officiel
	// WordPress FR ("header") — ne doit jamais être signalée, contrairement à "en-tête" (avec
	// trait d'union), désormais la forme déconseillée.
	it('ignore la forme correcte "entête" (sans trait d\'union)', () => {
		expect(matches(rgxBadWords, 'Cliquez sur l\'entête du tableau.')).toEqual([]);
	});

	// Tests transposés depuis le wiki (rgxBadWords.md) : le mot doit être détecté quand il est
	// précédé/suivi par un espace, une virgule, un point, deux points, un point-virgule, un
	// guillemet double ou une apostrophe droite, ou en tout début/fin de chaîne.
	it('détecte un mot précédé et suivi d’une virgule', () => {
		expect(matches(rgxBadWords, 'test,plugin,fin')).toEqual(['plugin']);
	});
	// ÉCART DOCUMENTÉ : le wiki liste le point `.` parmi les caractères valides précédant le mot
	// détecté (classe `[\s,.:;"']` dans la regex documentée), mais la classe de lookbehind du
	// code actuel a perdu le point (`[\s,:;"']`, sans le `.`) — seule la classe de lookahead l’a
	// gardé. Un mot collé après un point (ex: "Fin.plugin arrive") n’est donc plus détecté.
	it.skip('détecte un mot précédé d’un point (perdu dans le lookbehind actuel)', () => {
		expect(matches(rgxBadWords, 'Fin.plugin arrive')).toEqual(['plugin']);
	});
	it('détecte un mot précédé et suivi de deux points', () => {
		expect(matches(rgxBadWords, 'Titre:plugin suite')).toEqual(['plugin']);
		expect(matches(rgxBadWords, 'suite plugin:info')).toEqual(['plugin']);
	});
	it('détecte un mot précédé et suivi d’un point-virgule', () => {
		expect(matches(rgxBadWords, 'a;plugin;b')).toEqual(['plugin']);
	});
	it('détecte un mot précédé et suivi d’un guillemet double', () => {
		expect(matches(rgxBadWords, '"plugin"')).toEqual(['plugin']);
	});
	it('détecte un mot précédé et suivi d’une apostrophe droite', () => {
		expect(matches(rgxBadWords, '\'plugin\'')).toEqual(['plugin']);
	});
	it('détecte un mot en tout début de chaîne', () => {
		expect(matches(rgxBadWords, 'plugin est utile')).toEqual(['plugin']);
	});
	it('détecte un mot en toute fin de chaîne', () => {
		expect(matches(rgxBadWords, 'Voici un plugin')).toEqual(['plugin']);
	});
});

describe('rgxSingleQuotes', () => {
	it('détecte une apostrophe droite', () => {
		expect(matches(rgxSingleQuotes, 'l\'extension')).toEqual(['\'']);
	});
	it('ignore l\'apostrophe dans un attribut href=', () => {
		expect(matches(rgxSingleQuotes, '<a href=\'example.com\'>lien</a>')).toEqual([]);
	});
	it('ignore l\'apostrophe dans un placeholder printf (%s)', () => {
		expect(matches(rgxSingleQuotes, '%s\'appelle')).toEqual([]);
	});
	it('ne détecte pas l\'apostrophe courbe inversée (U+2018), traitée par rgxReversedQuote', () => {
		expect(matches(rgxSingleQuotes, 'l‘extension')).toEqual([]);
	});
	it('ne détecte jamais la bonne apostrophe courbe (U+2019)', () => {
		expect(matches(rgxSingleQuotes, 'l’extension')).toEqual([]);
	});
	// Issue #6 : l'apostrophe précédée de "%lettre" était déjà exclue, mais pas celle suivie
	// immédiatement de "%lettre" (ex: l'apostrophe ouvrante de '%s').
	it('ignore une apostrophe droite suivie du signe % (issue #6)', () => {
		expect(matches(rgxSingleQuotes, '\'%s')).toEqual([]);
	});
});

// Issue #32 : l'apostrophe courbe inversée (U+2018) est une variante incorrecte à détecter,
// signalée à part de l'apostrophe droite pour que l'infobulle et le compteur la nomment correctement.
describe('rgxReversedQuote', () => {
	it('détecte une apostrophe courbe inversée (U+2018)', () => {
		expect(matches(rgxReversedQuote, 'l‘extension')).toEqual(['‘']);
	});
	it('ne détecte jamais la bonne apostrophe courbe (U+2019)', () => {
		expect(matches(rgxReversedQuote, 'l’extension')).toEqual([]);
	});
	it('ne détecte pas l\'apostrophe droite, traitée par rgxSingleQuotes', () => {
		expect(matches(rgxReversedQuote, 'l\'extension')).toEqual([]);
	});
	it('ignore l\'apostrophe dans un placeholder printf (%s)', () => {
		expect(matches(rgxReversedQuote, '%s‘appelle')).toEqual([]);
		expect(matches(rgxReversedQuote, '‘%s')).toEqual([]);
	});
});

describe('rgxDoubleQuotes', () => {
	// Issue #51 : aucune regex ne ciblait le guillemet double droit alors que les guillemets
	// français « » sont la norme.
	it('détecte des guillemets doubles droits', () => {
		expect(matches(rgxDoubleQuotes, 'Il a dit "bonjour"')).toHaveLength(2);
	});
	it('ignore les guillemets d\'un attribut href=', () => {
		expect(matches(rgxDoubleQuotes, '<a href="https://example.com">lien</a>')).toEqual([]);
	});
	it('ignore les guillemets d\'un attribut title=', () => {
		expect(matches(rgxDoubleQuotes, '<a href="https://example.com" title="Mon titre">lien</a>')).toEqual([]);
	});
});

describe('rgxSlash', () => {
	it('détecte une espace avant une barre oblique', () => {
		expect(matches(rgxSlash, 'oui / non')).toHaveLength(1);
	});
	it('ignore une double barre oblique (URL)', () => {
		expect(matches(rgxSlash, 'https://example.com')).toEqual([]);
	});
	it('ignore une barre oblique de commentaire (//)', () => {
		expect(matches(rgxSlash, ' // Commentaire...')).toEqual([]);
	});
	it('ignore une barre oblique suivie de la balise auto-fermante &gt;', () => {
		expect(matches(rgxSlash, '&lt;br /&gt;')).toEqual([]);
	});
	it('ignore une barre oblique suivie de }} (passage de paramètre)', () => {
		expect(matches(rgxSlash, '{{rule /}}')).toEqual([]);
	});
	it('ignore une barre oblique suivie de ]] (passage de paramètre)', () => {
		expect(matches(rgxSlash, '[[filter /]]')).toEqual([]);
	});
	it('détecte une barre oblique non précédée d’une autre et suivie d’une espace', () => {
		expect(matches(rgxSlash, 'https:/ ')).toHaveLength(1);
	});
});

describe('rgxOpenHook', () => {
	it('détecte un crochet ouvrant collé au mot suivant sans espace avant', () => {
		expect(matches(rgxOpenHook, 'texte[note]')).toHaveLength(1);
	});
	it('ignore un double crochet ouvrant', () => {
		expect(matches(rgxOpenHook, '[[note]]')).toEqual([]);
	});
	it('ignore le second crochet d’un double crochet ouvrant (exemple du wiki)', () => {
		expect(matches(rgxOpenHook, '[[valeur')).toEqual([]);
	});
	it('ignore un crochet ouvrant qui débute la chaîne', () => {
		expect(matches(rgxOpenHook, '[valeur')).toEqual([]);
	});
	it('détecte un crochet ouvrant précédé d’un espace mais suivi d’une espace en trop', () => {
		expect(matches(rgxOpenHook, 'un mot [ contenu]')).toHaveLength(1);
	});
});

describe('rgxOpenBrace', () => {
	it('détecte une accolade ouvrante collée au mot précédent sans espace avant', () => {
		expect(matches(rgxOpenBrace, 'texte{note}')).toHaveLength(1);
	});
	it('ignore une double accolade ouvrante', () => {
		expect(matches(rgxOpenBrace, '{{note}}')).toEqual([]);
	});
	// Issue #50 : « { name} » (espace juste après l'accolade, accolade fermante collée) est un
	// style d'interpolation de variable légitime, à ne pas signaler.
	it('ignore une accolade ouvrante suivie d\'un espace puis d\'un seul mot collé à la fermante', () => {
		expect(matches(rgxOpenBrace, '{ name}')).toEqual([]);
	});
	it('détecte toujours une accolade avec un espace des deux côtés', () => {
		expect(matches(rgxOpenBrace, '{ name }')).toHaveLength(1);
	});
	it('détecte toujours une accolade suivie d\'un double espace', () => {
		expect(matches(rgxOpenBrace, '{  name}')).toHaveLength(1);
	});
	it('ignore une accolade ouvrante qui débute la chaîne', () => {
		expect(matches(rgxOpenBrace, '{valeur')).toEqual([]);
	});
	it('détecte une accolade ouvrante suivie d’une espace (contenu à plusieurs mots)', () => {
		expect(matches(rgxOpenBrace, 'texte { deux mots }')).toHaveLength(1);
	});
});

describe('rgxOpenParenthesis', () => {
	it('détecte une parenthèse ouvrante collée sans espace avant', () => {
		expect(matches(rgxOpenParenthesis, 'texte(suite)')).toHaveLength(1);
	});
	it('ignore les suffixes grammaticaux tolérés, ex: mot(s)', () => {
		expect(matches(rgxOpenParenthesis, 'un ou plusieurs mot(s)')).toEqual([]);
	});
	it('ignore une parenthèse ouvrante qui débute la chaîne', () => {
		expect(matches(rgxOpenParenthesis, '(valeur')).toEqual([]);
	});
	it('ignore une parenthèse ouvrante suivie d’un pourcentage', () => {
		expect(matches(rgxOpenParenthesis, '<span class="count">(%s')).toEqual([]);
	});
	it('ignore une parenthèse ouvrante suivie d’une parenthèse fermante', () => {
		expect(matches(rgxOpenParenthesis, '<code>get_flexible()')).toEqual([]);
	});
	it.each([
		['validé(e)'],
		['soldé(es)'],
		['réside(nt)'],
		['écrit(vent)'],
	])('ignore le suffixe grammatical toléré de "%s"', (text) => {
		expect(matches(rgxOpenParenthesis, text)).toEqual([]);
	});
	it('détecte une parenthèse ouvrante qui ne débute pas la chaîne et est suivie d’un espace', () => {
		expect(matches(rgxOpenParenthesis, 'texte ( suite')).toHaveLength(1);
	});
	// ÉCART DOCUMENTÉ : le wiki ne liste que %, ), s), e), es), nt), vent) comme suffixes
	// tolérés après une parenthèse ouvrante collée — "x)" n’en fait pas partie et devrait donc
	// être détecté. Le code actuel ajoute pourtant `x\)` à la liste des exceptions, ce qui
	// empêche la détection.
	it.skip('détecte une parenthèse ouvrante suivie de "x)" (exception non documentée)', () => {
		expect(matches(rgxOpenParenthesis, 'affiché(x)')).toHaveLength(1);
	});
	// Issue #20 : <br> est la seule balise HTML auto-fermante pouvant s'écrire sans "/>", donc
	// non couverte par l'exclusion générique des balises HTML.
	it('ignore une parenthèse ouvrante précédée de <br>', () => {
		expect(matches(rgxOpenParenthesis, 'Vincent Van Gogh<br>(Néerlandais, 1853-1890)')).toEqual([]);
	});
	it('détecte toujours une parenthèse ouvrante collée à un mot ordinaire (pas de <br>)', () => {
		expect(matches(rgxOpenParenthesis, 'Van Gogh(Néerlandais, 1853-1890)')).toHaveLength(1);
	});
	// Issue #8 : un appel de fonction façon WPCS a des espaces à l'intérieur des parenthèses,
	// reconnu à sa parenthèse fermante suivie d'un point-virgule.
	it('ignore un appel de fonction façon WPCS (registerBlockType( name, settings );)', () => {
		expect(matches(rgxOpenParenthesis, 'registerBlockType( name, settings );')).toEqual([]);
	});
});

describe('rgxEllipsis', () => {
	it('détecte des points de suspension suivis directement d\'une lettre', () => {
		expect(matches(rgxEllipsis, 'et…puis')).toHaveLength(1);
	});
	it('ignore des points de suspension suivis d\'une espace', () => {
		expect(matches(rgxEllipsis, 'et… puis')).toEqual([]);
	});
	it('ne détecte pas trois points ASCII, traités par rgxAsciiEllipsis', () => {
		expect(matches(rgxEllipsis, 'et...puis')).toEqual([]);
	});
	it('détecte des points de suspension précédés d’une espace', () => {
		expect(matches(rgxEllipsis, 'mot …!')).toHaveLength(1);
	});
	it('détecte des points de suspension suivis d’une espace finale', () => {
		expect(matches(rgxEllipsis, 'et… ')).toEqual(['…']);
	});
	it('détecte des points de suspension suivis d’une espace insécable finale', () => {
		expect(matches(rgxEllipsis, 'et…' + '\u00a0')).toEqual(['…']);
	});
	// Même cas que pour rgxComma ci-dessus : comportement figé, pas un bug.
	it('détecte aussi des points de suspension collés à × ou ÷ (comportement actuel, pas un bug)', () => {
		expect(matches(rgxEllipsis, 'et…×trois')).toHaveLength(1);
		expect(matches(rgxEllipsis, 'et…÷trois')).toHaveLength(1);
	});
});

// Issue #29 : trois points ASCII successifs doivent être remplacés par le caractère unique « … ».
describe('rgxAsciiEllipsis', () => {
	it('détecte trois points ASCII successifs', () => {
		expect(matches(rgxAsciiEllipsis, 'et...puis')).toEqual(['...']);
	});
	it('détecte trois points ASCII en fin de chaîne', () => {
		expect(matches(rgxAsciiEllipsis, 'Chargement...')).toEqual(['...']);
	});
	it('ne détecte pas le caractère points de suspension', () => {
		expect(matches(rgxAsciiEllipsis, 'Chargement…')).toEqual([]);
	});
	it('ne détecte pas les deux points d\'un chemin relatif', () => {
		expect(matches(rgxAsciiEllipsis, 'Copiez le fichier dans ../wp-content/')).toEqual([]);
	});
});

describe('rgxPeriod', () => {
	// La branche censée détecter "mot.mot" (point collé entre deux minuscules) ne se déclenche
	// jamais en pratique — son lookbehind négatif matche toujours une chaîne vide. Comportement
	// figé tel quel ; ne pas "corriger" sans test dédié (cf. utils/rules.js).
	it('ne détecte PAS un point collé entre deux mots minuscules (branche morte connue)', () => {
		expect(matches(rgxPeriod, 'phrase.suite')).toEqual([]);
	});
	it('détecte un point précédé d\'une espace et non suivi d\'une extension connue', () => {
		expect(matches(rgxPeriod, 'Voir ceci .vraiment')).toHaveLength(1);
	});
	it('ignore un point suivi d\'une extension de fichier connue', () => {
		expect(matches(rgxPeriod, 'lire le fichier readme.txt')).toEqual([]);
	});
	it('ignore un point suivi d\'une extension de police (.ttf, .otf, .woff, .woff2)', () => {
		expect(matches(rgxPeriod, 'Formats pris en charge : .ttf, .otf, .woff et .woff2.')).toEqual([]);
	});
	it('ignore un point suivi de l\'extension d\'une vidéo WebM (.webm)', () => {
		expect(matches(rgxPeriod, 'Téléverser le fichier .webm')).toEqual([]);
	});
	it('ignore un point suivi de l\'extension d\'une feuille de style XSL (.xsl)', () => {
		expect(matches(rgxPeriod, 'Excluez les fichiers .xml et .xsl du cache.')).toEqual([]);
	});
	it('détecte un point suivi d’une espace finale', () => {
		expect(matches(rgxPeriod, 'Fin de phrase. ')).toEqual(['. ']);
	});
	it('détecte un point suivi d’une espace insécable finale', () => {
		expect(matches(rgxPeriod, 'Fin de phrase.' + '\u00a0')).toEqual(['.' + '\u00a0']);
	});
	it.each(['heic', 'json', 'tsv', 'webp', 'wpress'])(
		'ignore un point suivi de l\'extension de fichier .%s',
		(extension) => {
			expect(matches(rgxPeriod, `Permet de téléverser des fichiers .${extension} dans la médiathèque.`)).toEqual([]);
		},
	);
});

describe('rgxComma', () => {
	it('détecte une virgule collée à la lettre suivante', () => {
		expect(matches(rgxComma, 'un,deux')).toHaveLength(1);
	});
	it('ignore une virgule suivie d\'une espace', () => {
		expect(matches(rgxComma, 'un, deux')).toEqual([]);
	});
	it('détecte toujours une virgule dans un simple crochet [ ]', () => {
		expect(matches(rgxComma, '[a,b]')).toHaveLength(1);
	});
	it('ignore une virgule entre des chiffres (Ex: liste CSS de tailles/poids)', () => {
		expect(matches(rgxComma, 'Noto Serif:400,400i,700,700i')).toEqual([]);
	});
	it('ignore une virgule entre des chiffres (Ex: nombre décimal)', () => {
		expect(matches(rgxComma, '3,5 grammes')).toEqual([]);
	});
	// La plage [a-zÀ-ú] utilisée pour "collé à un mot" inclut par erreur × et ÷ (mêmes octets
	// Unicode que des lettres) — mais le verdict reste correct dans ce contexte, donc pas un bug.
	it('détecte aussi une virgule collée à × ou ÷ (comportement actuel, pas un bug)', () => {
		expect(matches(rgxComma, 'un,×deux')).toHaveLength(1);
		expect(matches(rgxComma, 'un,÷deux')).toHaveLength(1);
	});
});

describe('rgxCloseHook', () => {
	it('détecte un crochet fermant collé à la lettre suivante', () => {
		expect(matches(rgxCloseHook, '[note]suite')).toHaveLength(1);
	});
	it('ignore un crochet fermant suivi d\'une espace', () => {
		expect(matches(rgxCloseHook, '[note] suite')).toEqual([]);
	});
	it('ignore le second crochet fermant d’un double crochet (Ex: [[valeur]]texte)', () => {
		expect(matches(rgxCloseHook, '[[valeur]]texte')).toEqual([]);
	});
});

describe('rgxCloseParenthesis', () => {
	it('détecte une parenthèse fermante suivie d\'une lettre sans espace', () => {
		expect(matches(rgxCloseParenthesis, 'texte (a) suite')).toHaveLength(1);
	});
	it('ignore une parenthèse fermante précédée de "(e" (accord grammatical)', () => {
		expect(matches(rgxCloseParenthesis, 'affiché(e)')).toEqual([]);
	});
	it('ignore une parenthèse fermante suivie de la lettre s (Ex: animé(e)s)', () => {
		expect(matches(rgxCloseParenthesis, 'animé(e)s')).toEqual([]);
	});
	it('détecte une parenthèse fermante précédée d’une espace', () => {
		expect(matches(rgxCloseParenthesis, 'texte )')).toHaveLength(1);
	});
	// ÉCART DOCUMENTÉ : le wiki dit qu'une parenthèse fermante suivie directement par une lettre
	// ou un chiffre (sans espace) doit être détectée, sauf si elle est suivie de "s". Le lookahead
	// du code actuel (regex avec deux \u00a0 dans le lookahead) est bien plus restrictif que
	// celui documenté (simple lookahead lettre/chiffre/\u00a0) : il exige la présence d'une espace insécable
	// dans un motif précis, ce qu'une simple lettre collée comme dans "(reste)ici" ne satisfait
	// jamais. Cette parenthèse fermante n'est donc plus détectée du tout.
	it.skip('détecte une parenthèse fermante suivie d’une lettre sans espace ni nbsp (lookahead trop restrictif)', () => {
		expect(matches(rgxCloseParenthesis, '(reste)ici')).toHaveLength(1);
	});
	it.skip('détecte une parenthèse fermante suivie d’un chiffre sans espace ni nbsp (lookahead trop restrictif)', () => {
		expect(matches(rgxCloseParenthesis, '(reste)9ici')).toHaveLength(1);
	});
	// ÉCART DOCUMENTÉ : le wiki n'exclut que les lettres "e" et "s" de la détection "précédée par
	// une parenthèse ouvrante suivie d'une lettre" (classes [a-d]|[f-r]|[t-z], qui couvrent tout
	// l'alphabet sauf e et s). Le code actuel scinde différemment cette plage
	// (`[a-d]|[f-r]|[t-w]|[y-z]`), ce qui exclut aussi la lettre "x" sans que le wiki ne la liste
	// comme exception. "affiché(x)" n'est donc plus détecté alors qu'il devrait l'être.
	it.skip('détecte une parenthèse fermante précédée de "(x" (lettre non exceptée par le wiki)', () => {
		expect(matches(rgxCloseParenthesis, 'affiché(x)')).toHaveLength(1);
	});
	// Issue #8 : un appel de fonction façon WPCS a des espaces à l'intérieur des parenthèses,
	// reconnu à sa parenthèse fermante suivie d'un point-virgule.
	it('ignore un appel de fonction façon WPCS (registerBlockType( name, settings );)', () => {
		expect(matches(rgxCloseParenthesis, 'registerBlockType( name, settings );')).toEqual([]);
	});
	it('détecte toujours une parenthèse fermante précédée d’une espace sans point-virgule après', () => {
		expect(matches(rgxCloseParenthesis, 'texte ) suite')).toHaveLength(1);
	});
});

describe('rgxCloseBrace', () => {
	it('détecte une accolade fermante collée à la lettre suivante', () => {
		expect(matches(rgxCloseBrace, '{note}suite')).toHaveLength(1);
	});
	it('ignore une accolade fermante suivie d\'une espace', () => {
		expect(matches(rgxCloseBrace, '{note} suite')).toEqual([]);
	});
	it('ignore le second accolade fermante d’une double accolade (Ex: {{valeur}})', () => {
		expect(matches(rgxCloseBrace, '{{valeur}}')).toEqual([]);
	});
});

describe('rgxExclamationPoint', () => {
	it('détecte un point d\'exclamation non précédé d\'une espace insécable', () => {
		expect(matches(rgxExclamationPoint, 'Bravo!')).toHaveLength(1);
	});
	it('ignore un point d\'exclamation précédé d\'une espace insécable', () => {
		expect(matches(rgxExclamationPoint, 'Bravo !')).toEqual([]);
	});
	// Issue #34 : le point d'exclamation de "!important" (syntaxe CSS standard) n'est pas
	// une ponctuation française et ne doit pas être signalé.
	it('ignore le "!" de "!important" en CSS', () => {
		expect(matches(rgxExclamationPoint, 'width: 100px !important;')).toEqual([]);
	});
	it('ignore un point d’exclamation qui débute la chaîne et est suivi d’une espace', () => {
		expect(matches(rgxExclamationPoint, '! Bravo')).toEqual([]);
	});
	it('ignore un point d’exclamation en toute fin de chaîne (précédé d’une espace insécable)', () => {
		expect(matches(rgxExclamationPoint, 'Bravo' + '\u00a0' + '!')).toEqual([]);
	});
	// Faux positif confirmé en conditions réelles le 2026-09-15 : "!)" est la typographie
	// correcte (rien entre "!" et la parenthèse fermante), pas une espace manquante.
	it('ignore un point d’exclamation suivi d’une parenthèse fermante', () => {
		expect(matches(rgxExclamationPoint, 'Bravo' + '\u00a0' + '!)')).toEqual([]);
	});
	// Le guide du traducteur recommande l'espace fine insécable (U+202F) devant "!", que
	// SPTE doit reconnaître comme une insécable valide au même titre que U+00A0.
	it('ignore un point d’exclamation précédé d’une espace fine insécable (U+202F)', () => {
		expect(matches(rgxExclamationPoint, 'Bravo' + '\u202f' + '!')).toEqual([]);
	});
});

describe('rgxExclamationPointStrict', () => {
	it('accepte l’espace fine insécable (U+202F)', () => {
		expect(matches(rgxExclamationPointStrict, 'Bravo' + '\u202f' + '!')).toEqual([]);
	});
	it('signale l’espace insécable normale (U+00A0), non recommandée devant "!"', () => {
		expect(matches(rgxExclamationPointStrict, 'Bravo' + '\u00a0' + '!')).toHaveLength(1);
	});
});

describe('rgxPlusSign', () => {
	it('détecte un signe plus non précédé d\'une espace insécable', () => {
		expect(matches(rgxPlusSign, '2+2')).toHaveLength(1);
	});
	it('ignore "google+"', () => {
		expect(matches(rgxPlusSign, 'google+')).toEqual([]);
	});
	it('ignore un signe plus qui débute la chaîne et est suivi d’une espace', () => {
		expect(matches(rgxPlusSign, '+ 2')).toEqual([]);
	});
	it('ignore un signe plus en toute fin de chaîne (précédé d’une espace insécable)', () => {
		expect(matches(rgxPlusSign, '2' + '\u00a0' + '+')).toEqual([]);
	});
});

describe('rgxQuestionMark', () => {
	it('détecte un point d\'interrogation non précédé d\'une espace insécable', () => {
		expect(matches(rgxQuestionMark, 'Pourquoi?')).toHaveLength(1);
	});
	it('ignore un point d\'interrogation dans un chemin de fichier .php', () => {
		expect(matches(rgxQuestionMark, 'fichier.php?param=1')).toEqual([]);
	});
	it('ignore un point d’interrogation précédé d’une barre oblique (Ex: /?var)', () => {
		expect(matches(rgxQuestionMark, '/?var')).toEqual([]);
	});
	it('ignore un point d’interrogation précédé d’une barre oblique suivie de lettres (Ex: /page?name)', () => {
		expect(matches(rgxQuestionMark, '/page?name')).toEqual([]);
	});
	it('ignore un point d’interrogation qui débute la chaîne et est suivi d’une espace', () => {
		expect(matches(rgxQuestionMark, '? texte')).toEqual([]);
	});
	it('ignore un point d’interrogation en toute fin de chaîne (précédé d’une espace insécable)', () => {
		expect(matches(rgxQuestionMark, 'Pourquoi' + '\u00a0' + '?')).toEqual([]);
	});
	// Faux positif confirmé en conditions réelles le 2026-09-15 (younitedpay-payment-gateway,
	// "les identifiants ont-ils été modifiés ?)") : "?)" est la typographie correcte.
	it('ignore un point d’interrogation suivi d’une parenthèse fermante', () => {
		expect(matches(rgxQuestionMark, 'Pourquoi' + '\u00a0' + '?)')).toEqual([]);
	});
	it('ignore un point d’interrogation précédé d’une espace fine insécable (U+202F)', () => {
		expect(matches(rgxQuestionMark, 'Pourquoi' + '\u202f' + '?')).toEqual([]);
	});
});

describe('rgxQuestionMarkStrict', () => {
	it('accepte l’espace fine insécable (U+202F)', () => {
		expect(matches(rgxQuestionMarkStrict, 'Pourquoi' + '\u202f' + '?')).toEqual([]);
	});
	it('signale l’espace insécable normale (U+00A0), non recommandée devant "?"', () => {
		expect(matches(rgxQuestionMarkStrict, 'Pourquoi' + '\u00a0' + '?')).toHaveLength(1);
	});
});

describe('rgxColon', () => {
	it('détecte un deux-points non précédé d\'une espace insécable', () => {
		expect(matches(rgxColon, 'Titre: texte')).toHaveLength(1);
	});
	it('ignore le deux-points d\'une URL http:', () => {
		expect(matches(rgxColon, 'http://example.com')).toEqual([]);
	});
	it('ignore un format d\'heure hh:mm', () => {
		expect(matches(rgxColon, ' hh:mm')).toEqual([]);
	});
	// Issue #49 : un format de date PHP (lettres de format séparées par des ":") ne doit pas
	// déclencher la règle, au même titre que hh/mm/aaaa déjà exclus.
	it('ignore les deux-points d\'un format de date PHP (Y/m/d g:s:i A)', () => {
		expect(matches(rgxColon, 'Y/m/d g:s:i A')).toEqual([]);
	});
	it('détecte toujours un deux-points dans une simple accolade { }', () => {
		expect(matches(rgxColon, '{foo:bar}')).toHaveLength(1);
	});

	// Cas particulier (cf. consigne) : la page rgxColon.md du wiki indique elle-même qu'elle
	// n'est plus à jour (« La regex vient d'être revue... »), et le code a depuis évolué sans
	// que la page ne soit corrigée (ajout des lettres de format de date PHP g/s/i/a/h/y/m/d,
	// issue #49 — cf. tests ci-dessus). On ne teste donc ici que les exemples de la page qui
	// restent plausibles, contre le code ACTUEL, sans présumer que l'ancienne regex documentée
	// est la référence.
	it('ignore le deux-points d’une URL https:// (avec le "s")', () => {
		expect(matches(rgxColon, 'https://')).toEqual([]);
	});
	// ÉCART DOCUMENTÉ : le wiki dit qu'un deux-points précédé d'un seul chiffre est excepté
	// (Ex: "4:00"), mais le code actuel n'excepte plus que "espace/nbsp + exactement 2 chiffres"
	// (espace ou \u00a0 suivi de exactement 2 chiffres) — l'ancienne exception à un chiffre isolé a disparu. "4:00" en
	// tout début de chaîne est donc désormais signalé à tort.
	it.skip('ignore le deux-points précédé d’un chiffre (Ex: 4:00) — exception disparue', () => {
		expect(matches(rgxColon, '4:00')).toEqual([]);
	});
	// ÉCART DOCUMENTÉ : le wiki dit qu'un deux-points précédé de 2 chiffres est excepté
	// (Ex: "14:30"), mais le code actuel exige en plus un espace/nbsp immédiatement avant ces 2
	// chiffres. "14:30" en tout début de chaîne (sans espace avant) n'a donc plus cette espace et
	// est désormais signalé à tort.
	it.skip('ignore le deux-points précédé de 2 chiffres (Ex: 14:30) — espace désormais exigée', () => {
		expect(matches(rgxColon, '14:30')).toEqual([]);
	});
	// ÉCART DOCUMENTÉ : le wiki exceptait un deux-points suivi d'une parenthèse fermante (avec ou
	// sans tiret), pour ne pas signaler les émoticônes ":)"/":-)" . Cette exception a disparu du
	// code actuel, qui signale désormais ces émoticônes.
	it.skip('ignore le smiley ":)" — exception disparue', () => {
		expect(matches(rgxColon, ':)')).toEqual([]);
	});
	it.skip('ignore le smiley ":-)" — exception disparue', () => {
		expect(matches(rgxColon, ':-)')).toEqual([]);
	});
	it('ignore un deux-points précédé d’une espace fine insécable (U+202F)', () => {
		expect(matches(rgxColon, 'Titre' + '\u202f' + ': texte')).toEqual([]);
	});
});

describe('rgxSemiColon', () => {
	it('détecte un point-virgule non précédé d\'une espace insécable', () => {
		expect(matches(rgxSemiColon, 'un;deux')).toHaveLength(1);
	});
	it('ignore le point-virgule d\'une entité HTML', () => {
		expect(matches(rgxSemiColon, '&nbsp;texte')).toEqual([]);
	});
	// Issue #23 : un point-virgule en toute fin de chaîne (ex: liste à puces où chaque item se
	// termine par ";") ne doit pas être signalé, au même titre que d'autres règles de
	// ponctuation qui ont déjà une exception fin-de-chaîne.
	it('ignore un point-virgule en toute fin de chaîne', () => {
		expect(matches(rgxSemiColon, 'item de liste;')).toEqual([]);
	});
	it('ignore un point-virgule précédé d’une espace fine insécable (U+202F)', () => {
		expect(matches(rgxSemiColon, 'un' + '\u202f' + '; deux')).toEqual([]);
	});
});

describe('rgxSemiColonStrict', () => {
	it('accepte l’espace fine insécable (U+202F)', () => {
		expect(matches(rgxSemiColonStrict, 'un' + '\u202f' + '; deux')).toEqual([]);
	});
	it('signale l’espace insécable normale (U+00A0), non recommandée devant ";"', () => {
		expect(matches(rgxSemiColonStrict, 'un' + '\u00a0' + '; deux')).toHaveLength(1);
	});
});

describe('rgxClosingFrQuote', () => {
	it('détecte un guillemet français fermant non précédé d\'une espace insécable', () => {
		expect(matches(rgxClosingFrQuote, 'texte»')).toHaveLength(1);
	});
	it('ignore un guillemet fermant précédé d\'une espace insécable', () => {
		expect(matches(rgxClosingFrQuote, 'texte »')).toEqual([]);
	});
	it.each([
		['un point', 'mot\u00a0».'],
		['une virgule', 'mot\u00a0»,'],
		['une espace insécable puis un point d’interrogation', 'mot\u00a0»\u00a0?'],
		['une espace insécable puis un point d’exclamation', 'mot\u00a0»\u00a0!'],
		['une espace insécable puis un deux-points', 'mot\u00a0»\u00a0:'],
		['une espace insécable puis un point-virgule', 'mot\u00a0»\u00a0;'],
	])('ignore un guillemet fermant non suivi d’une espace, s’il est suivi de %s', (_label, text) => {
		expect(matches(rgxClosingFrQuote, text)).toEqual([]);
	});
	// Issue #19 : cas type "(texte) »" (espace insécable) — vérifié non reproductible avec l'exemple exact de
	// l'issue (aucune des 2 règles ne signale ce cas aujourd'hui).
	it('ignore une parenthèse fermante suivie d’une espace insécable puis d’un guillemet fermant', () => {
		const text = '« La Berceuse (femme balançant un berceau) » par Vincent Van Gogh (1889)';
		expect(matches(rgxClosingFrQuote, text)).toEqual([]);
		expect(matches(rgxCloseParenthesis, text)).toEqual([]);
	});
	// Cas réel remonté (translate.wordpress.org, mediapapa) : un guillemet fermant collé à une
	// balise HTML échappée (ex: »&lt;/strong&gt;) n'est pas un vrai texte collé, la balise
	// doit être traitée comme invisible.
	it('ignore un guillemet fermant suivi d’une balise HTML échappée (ex: </strong>)', () => {
		expect(matches(rgxClosingFrQuote, 'Pro »&lt;/strong&gt; suite')).toEqual([]);
	});
	it('ignore un guillemet fermant précédé d’une espace fine insécable (U+202F)', () => {
		expect(matches(rgxClosingFrQuote, 'texte' + '\u202f' + '»')).toEqual([]);
	});
	it('ignore un guillemet fermant suivi d’une espace fine insécable puis d’un point d’exclamation', () => {
		expect(matches(rgxClosingFrQuote, 'mot' + '\u202f' + '»' + '\u202f' + '!')).toEqual([]);
	});
});

describe('rgxOpenFrQuote', () => {
	it('détecte un guillemet français ouvrant non suivi d\'une espace insécable', () => {
		expect(matches(rgxOpenFrQuote, '«texte')).toHaveLength(1);
	});
	it('ignore un guillemet ouvrant suivi d\'une espace insécable', () => {
		expect(matches(rgxOpenFrQuote, '« texte')).toEqual([]);
	});
	it('ignore un guillemet ouvrant qui débute la chaîne et est suivi d’une espace insécable', () => {
		expect(matches(rgxOpenFrQuote, '«\u00a0texte')).toEqual([]);
	});
	// Cas réel remonté (translate.wordpress.org, mediapapa) : un guillemet ouvrant collé à une
	// balise HTML échappée (ex: &lt;strong&gt;«) n'est pas un vrai texte collé, la balise
	// doit être traitée comme invisible.
	it('ignore un guillemet ouvrant précédé d’une balise HTML échappée (ex: <strong>)', () => {
		expect(matches(rgxOpenFrQuote, 'texte &lt;strong&gt;« texte')).toEqual([]);
	});
});

describe('rgxEpicenePunctuation', () => {
	it('détecte un point utilisé au lieu du point médian', () => {
		expect(matches(rgxEpicenePunctuation, 'Les administrateur.rice sont invités.')).toEqual(['.rice']);
	});
	it('détecte un tiret utilisé au lieu du point médian', () => {
		expect(matches(rgxEpicenePunctuation, 'Les utilisateur-rice peuvent se connecter.')).toEqual(['-rice']);
	});
	it('détecte un astérisque utilisé au lieu du point médian, avec le pluriel', () => {
		expect(matches(rgxEpicenePunctuation, 'Bienvenue aux abonné*e*s du site.')).toEqual(['*e*s']);
	});
	it('ne signale jamais le point médian correct (U+00B7)', () => {
		expect(matches(rgxEpicenePunctuation, 'Les administrateur·rice sont invités.')).toEqual([]);
	});
	it('ignore un ordinal français ("2e", pas de séparateur)', () => {
		expect(matches(rgxEpicenePunctuation, 'La 2e édition est disponible.')).toEqual([]);
	});
	it('ignore "e-mail" (le e précède le tiret, pas l’inverse)', () => {
		expect(matches(rgxEpicenePunctuation, 'Envoyer un e-mail de confirmation.')).toEqual([]);
	});

	// Issue #102 : chaînes réelles de translate.wordpress.org où « -elle » est une inversion
	// verbale (verbe en t, d ou c, ou -t- euphonique), pas de l'écriture inclusive.
	it.each([
		['est-elle', 'La bibliothèque Imagick est-elle disponible ?'],
		['peut-elle', 'La barre des filtres peut-elle être réduite ?'],
		['doit-elle', 'L’image mise en avant doit-elle être liée au produit ?'],
		['met-elle', 'L’extension met-elle en file d’attente JavaScript ?'],
		['n’est-elle', 'Pourquoi l’extension n’est-elle plus nécessaire ?'],
		['vend-elle', 'Quel type de biens ou de services votre entreprise vend-elle ?'],
		['prend-elle', 'Breeze prend-elle en charge WooCommerce ?'],
		['vainc-elle', 'Cette option vainc-elle les autres ?'],
		['a-t-elle', 'L’intégration a-t-elle été terminée ou ignorée ?'],
		['va-t-elle', 'Quelle correction va-t-elle être apportée ?'],
		['sera-t-elle', 'Comment la connexion au serveur de messagerie sera-t-elle établie ?'],
		['fonctionne-t-elle', 'Breeze fonctionne-t-elle avec CloudFlare ?'],
		['nécessite-t-elle', 'Custom Post Type UI Extended nécessite-t-elle une installation multisite ?'],
	])('ne signale pas l’inversion verbale « %s »', (_, text) => {
		expect(matches(rgxEpicenePunctuation, text)).toEqual([]);
	});
	it('ne signale pas l’inversion verbale au pluriel (« sont-elles »)', () => {
		expect(matches(rgxEpicenePunctuation, 'Mes données sont-elles en sécurité ?')).toEqual([]);
	});
	it('détecte toujours « -elle » en écriture inclusive après une autre lettre', () => {
		expect(matches(rgxEpicenePunctuation, 'Bienvenue au nouveau-elle membre.')).toEqual(['-elle']);
	});
	it('détecte toujours « .elle » et « *elle » après t, d ou c (une inversion n’utilise que le tiret)', () => {
		expect(matches(rgxEpicenePunctuation, 'Cette fonction est.elle activée ?')).toEqual(['.elle']);
		expect(matches(rgxEpicenePunctuation, 'Cette fonction est*elle activée ?')).toEqual(['*elle']);
	});
});

// Chaînes réelles relevées sur translate.wordpress.org (traductions validées, sous-projets stable et stable-readme).
const correctInversions = 'Y a-t-il une démo ? Fonctionne-t-elle hors ligne ? Que peut-on faire ? Est-il compatible ? Prend-elle en charge le multisite ?';

describe('rgxInversionApostrophe', () => {
	it('détecte une apostrophe courbe à la place du tiret (Imagify)', () => {
		expect(matches(rgxInversionApostrophe, 'Que se passe-t’il lorsque l’extension est désactivée ?')).toEqual(['-t’il']);
	});
	it('détecte une apostrophe droite à la place du tiret (NextGEN Gallery)', () => {
		expect(matches(rgxInversionApostrophe, 'Existe-t\'il une pagination pour les galeries ?')).toEqual(['-t\'il']);
	});
	it('détecte une apostrophe sans tiret avant le t (GiveWP)', () => {
		expect(matches(rgxInversionApostrophe, 'Existe t’il une démo ?')).toEqual([' t’il']);
	});
	it('détecte une apostrophe avec elle (Two-Factor)', () => {
		expect(matches(rgxInversionApostrophe, 'Quelles versions de PHP l’extension prend-t’elle en charge ?')).toEqual(['-t’elle']);
	});
	it('ne signale pas « t’ont » (pronom élidé suivi du verbe avoir)', () => {
		expect(matches(rgxInversionApostrophe, 'Ils t’ont envoyé un message.')).toEqual([]);
	});
	it('ne signale pas les inversions correctes', () => {
		expect(matches(rgxInversionApostrophe, correctInversions)).toEqual([]);
	});
});

describe('rgxInversionMissingHyphen', () => {
	it('détecte le tiret manquant avant le t euphonique (Ultimate Member)', () => {
		expect(matches(rgxInversionMissingHyphen, 'L’extension fonctionne t-elle avec tous les thèmes WordPress ?')).toEqual([' t-elle']);
	});
	it('détecte le tiret manquant avant le t euphonique (WooCommerce)', () => {
		expect(matches(rgxInversionMissingHyphen, 'L’outil a t-il été exécuté avec succès ?')).toEqual([' t-il']);
	});
	it('détecte le tiret manquant avec on', () => {
		expect(matches(rgxInversionMissingHyphen, 'Comment modifie t-on ce réglage ?')).toEqual([' t-on']);
	});
	it('ne signale pas un mot qui commence par « on » ou « il » après le t', () => {
		expect(matches(rgxInversionMissingHyphen, 'Le compte t-online et le format t-ilot.')).toEqual([]);
	});
	it('ne signale pas les inversions correctes', () => {
		expect(matches(rgxInversionMissingHyphen, correctInversions)).toEqual([]);
	});
});

describe('rgxInversionExtraT', () => {
	it('détecte un t euphonique en trop après un verbe en t (Burst Statistics)', () => {
		expect(matches(rgxInversionExtraT, 'Est-t-il possible d’installer Burst Statistics ?')).toEqual(['-t-il']);
	});
	it('détecte un t euphonique en trop après un verbe en d', () => {
		expect(matches(rgxInversionExtraT, 'Prend-t-elle en charge le multisite ?')).toEqual(['-t-elle']);
	});
	it('ne signale pas les inversions correctes', () => {
		expect(matches(rgxInversionExtraT, correctInversions)).toEqual([]);
	});
});

describe('rgxRepeatedNbsp', () => {
	it('détecte deux espaces insécables avant un point d’interrogation', () => {
		expect(matches(rgxRepeatedNbsp, 'Prêt\u00a0\u00a0?')).toEqual(['\u00a0\u00a0']);
	});
	it('détecte chaque groupe à l’intérieur de guillemets français', () => {
		expect(matches(rgxRepeatedNbsp, '«\u00a0\u00a0Suziwan\u00a0\u00a0»')).toHaveLength(2);
	});
	it('détecte les espaces fines insécables et le mélange des deux insécables', () => {
		expect(matches(rgxRepeatedNbsp, 'Prêt\u202f\u202f?')).toHaveLength(1);
		expect(matches(rgxRepeatedNbsp, 'Prêt\u00a0\u202f?')).toHaveLength(1);
	});
	it('détecte une espace normale à côté d’une insécable, dans les deux ordres', () => {
		expect(matches(rgxRepeatedNbsp, 'Prêt \u00a0?')).toEqual([' \u00a0']);
		expect(matches(rgxRepeatedNbsp, 'Prêt\u00a0 ?')).toEqual(['\u00a0 ']);
	});
	it('détecte plus de deux espaces en un seul groupe', () => {
		expect(matches(rgxRepeatedNbsp, 'Prêt\u00a0\u00a0\u00a0?')).toEqual(['\u00a0\u00a0\u00a0']);
		expect(matches(rgxRepeatedNbsp, 'Prêt  \u00a0?')).toEqual(['  \u00a0']);
	});
	it('ignore une espace insécable seule', () => {
		expect(matches(rgxRepeatedNbsp, '«\u00a0Prêt\u202f?\u00a0»')).toEqual([]);
	});
	it('reconnaît le contexte même si le caractère voisin est déjà surligné', () => {
		expect(matches(rgxRepeatedNbsp, 'Prêt\u00a0\u00a0<span class="sp-warning--char">?</span>')).toHaveLength(1);
		expect(matches(rgxRepeatedNbsp, '<span class="sp-warning--char">«</span>\u00a0\u00a0Prêt')).toHaveLength(1);
	});
	it('laisse à rgxRepeatedSpaces les groupes où une espace normale est attendue', () => {
		expect(matches(rgxRepeatedNbsp, 'pour le pays:\u00a0 «\u00a0%s\u00a0»')).toEqual([]);
		expect(matches(rgxRepeatedNbsp, 'Form Builder. \u00a0 Cette')).toEqual([]);
		expect(matches(rgxRepeatedNbsp, 'des publications\u00a0 %s')).toEqual([]);
	});
	it('ignore les espaces normales, seules ou répétées', () => {
		expect(matches(rgxRepeatedNbsp, 'mot mot  mot   mot')).toEqual([]);
	});
});

// Issue #26 : double espace au milieu d'une phrase.
describe('rgxRepeatedSpaces', () => {
	it('détecte deux espaces au milieu d’une phrase', () => {
		expect(matches(rgxRepeatedSpaces, 'Le service d’e-mail  n’est pas disponible')).toEqual(['  ']);
	});
	it('détecte plus de deux espaces en un seul groupe', () => {
		expect(matches(rgxRepeatedSpaces, 'mot    mot')).toEqual(['    ']);
	});
	it('ignore les espaces en bord de ligne (indentation)', () => {
		expect(matches(rgxRepeatedSpaces, '  début\n    indenté  \n\t  fin  ')).toEqual([]);
	});
	it('ignore une espace simple entre deux mots', () => {
		expect(matches(rgxRepeatedSpaces, 'mot mot')).toEqual([]);
	});
	it('détecte un groupe avec une insécable là où une espace normale est attendue', () => {
		expect(matches(rgxRepeatedSpaces, 'pour le pays:\u00a0 «\u00a0%s\u00a0»')).toEqual(['\u00a0 ']);
		expect(matches(rgxRepeatedSpaces, 'Form Builder. \u00a0 Cette')).toEqual([' \u00a0 ']);
		expect(matches(rgxRepeatedSpaces, 'des publications\u00a0 %s')).toEqual(['\u00a0 ']);
	});
	it('détecte un groupe avec une insécable même en bord de ligne', () => {
		expect(matches(rgxRepeatedSpaces, 'améliorer le SEO.\u00a0 ')).toEqual(['\u00a0 ']);
		expect(matches(rgxRepeatedSpaces, '\u00a0\u00a0Début')).toEqual(['\u00a0\u00a0']);
	});
	it('laisse à rgxRepeatedNbsp les groupes où une insécable est attendue, déjà surlignés ou non', () => {
		expect(matches(rgxRepeatedSpaces, 'Prêt  \u00a0? Prêt\u00a0\u00a0\u00a0? «\u00a0 Prêt \u00a0»')).toEqual([]);
		expect(matches(rgxRepeatedSpaces, 'Prêt<span class="sp-warning--char">\u00a0\u00a0</span><span class="sp-warning--char">?</span>')).toEqual([]);
	});
});

describe('règle Space (bords de ligne)', () => {
	const spaceRegex = rules.find((rule) => rule.id === 'Space').regex;

	it('détecte en un seul groupe plusieurs espaces en début ou en fin de chaîne', () => {
		expect(matches(spaceRegex, '  Combien de lignes   ')).toEqual(['  ', '   ']);
	});
	it('détecte toute l\'indentation d\'une ligne', () => {
		expect(matches(spaceRegex, 'if (a) {\n      b;\n  }')).toEqual(['      ', '  ']);
	});
	it('laisse un double espace interne à rgxRepeatedSpaces', () => {
		expect(matches(spaceRegex, 'mot  mot')).toEqual([]);
	});
	it('détecte toujours une espace en début de chaîne', () => {
		expect(matches(spaceRegex, ' début')).toHaveLength(1);
	});
	it('détecte toujours une espace en fin de chaîne', () => {
		expect(matches(spaceRegex, 'fin ')).toHaveLength(1);
	});
	it('ignore une espace simple entre deux mots', () => {
		expect(matches(spaceRegex, 'mot mot')).toEqual([]);
	});
});

describe('règle nbkSpaces (visualisation)', () => {
	// La visualisation doit surligner les 2 variantes d'espace insécable utilisées en
	// français : U+00A0 (normale) et U+202F (fine), cf. rgxExclamationPoint/rgxSemiColon/etc.
	const nbkSpacesRegex = rules.find((rule) => rule.id === 'nbkSpaces').regex;

	it('détecte l’espace insécable normale (U+00A0)', () => {
		expect(matches(nbkSpacesRegex, 'mot' + ' ' + 'mot')).toEqual([' ']);
	});
	it('détecte l’espace fine insécable (U+202F)', () => {
		expect(matches(nbkSpacesRegex, 'mot' + ' ' + 'mot')).toEqual([' ']);
	});
});
