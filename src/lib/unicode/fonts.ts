/**
 * The site's font setting for a Unicode script code. Unicode's codes are ISO 15924 codes, as the
 * site uses, except for a few cover-all ones: Han is drawn with the Chinese font, kana with the
 * Japanese and Hangul with the Korean. Common and inherited characters take the page's own font.
 */
export function siteScript(unicodeScript: string | undefined): string | undefined {
  switch (unicodeScript) {
    case undefined:
    case "Zyyy":
    case "Zinh":
    case "Zzzz":
      return undefined;
    case "Hani":
      return "Hans";
    case "Hira":
    case "Kana":
    case "Hrkt":
      return "Jpan";
    case "Hang":
      return "Kore";
    default:
      return unicodeScript;
  }
}
