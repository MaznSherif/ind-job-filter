// Assess language conditions in one posting. The language of the ad itself is never a signal.
export const labels = {
  required: [
    'Dutch required',
    'The posting asks for Dutch proficiency. Check the quoted wording for the level.',
  ],
  english: [
    'English OK',
    'The posting accepts English alone or describes Dutch as optional alongside English. Check for other qualifications.',
  ],
  optional: [
    'Dutch optional',
    'Dutch looks optional. The posting does not clearly confirm that English alone is enough.',
  ],
  mentioned: [
    'English mentioned',
    'The posting mentions English but does not establish whether Dutch is required.',
  ],
  review: [
    'Check wording',
    'The language conditions are ambiguous, conditional or conflicting. Review the wording before deciding.',
  ],
  silent: [
    'Not stated',
    'No clear language requirement was found in the loaded description. Check the full posting.',
  ],
  unchecked: [
    'Not checked',
    'Select this job on LinkedIn to load its description. Expand the text if needed.',
  ],
} as const;
export type Language = {
  kind: keyof typeof labels;
  evidence: string[];
  partial?: boolean;
};
export const unchecked: Language = { kind: 'unchecked', evidence: [] };

const dutch = /\b(?:dutch|nederlands(?:e|talig[e]?)?)\b/;
const english = /\b(?:english|engels[e]?)\b/;
const optional =
  /\b(?:optional|preferred|preferably|desirable|nice to have|would be nice|advantage(?:ous)?|bonus|asset|plus|helpful|beneficial|appreciated|ideally|prefer|a preference|not (?:strictly |a |an |necessarily )?(?:needed|necessary|required|essential|mandatory|must|requirement|prerequisite|obligatory)|no (?:hard )?requirement|without (?:speaking )?dutch|no (?:prior |knowledge of |need (?:to speak |for ))?dutch|(?:don't|do not|doesn't|does not|won't|will not) (?:need|have|require)|niet (?:strikt )?(?:nodig|vereist|verplicht|noodzakelijk)|geen (?:harde )?(?:eis|vereiste|must|kennis van)|hoeft geen|pre|meerwaarde|pluspunt|voorkeur|wenselijk|mooi meegenomen|optioneel)\b/;
const required =
  /\b(?:mandatory|must|need(?:ed)?|necessary|require(?:d|ment|s)?|essential|obligatory|prerequisite|non negotiable|fluen(?:cy|t|tly)|native|proficien(?:t|cy)|command of|basic understanding of|knowledge of|excellent|good|strong|speak(?:ing)?|conversational|communicate in|verplicht|vereist[e]?|noodzakelijk|eis|moet|nodig|beheers(?:ing|t)|spreekt|spreken|communiceren in het|communiceert in het|vloeiend|uitstekend[e]?|moedertaal|nederlandstalig[e]?|[abc][12])\b/;
const englishAlone =
  /\b(?:english (?:alone |only )?(?:(?:is|will be) )?(?:enough|sufficient|suffices|is all you need)|english only (?:speakers |candidates |applicants )?(?:are )?(?:welcome|accepted|ok|fine|role|position)|english (?:alone )?will do|only english (?:is )?(?:needed|required)|(?:only need to|only have to) speak english|engels (?:alleen )?(?:is voldoende|volstaat)|alleen engels (?:is )?(?:nodig|vereist))\b/;
const englishRole =
  /\b(?:working language|company language|business language|office language|voertaal|werktaal|communicatietaal|communicat(?:e|ion)|communiceert|communiceren|written and spoken|communicator|working in english|work in english|english speaking)\b/;
const alternative =
  /\b(?:english or dutch|dutch or english|engels of nederlands|nederlands of engels)\b/;
const uncertain =
  /\b(?:willing(?:ness)? to learn|learn dutch|bereid .{0,30}leren|leren van|if|unless|except|depending|tenzij|mits|afhankelijk|not enough|not sufficient|onvoldoende|and\/or|en\/of)\b/;
const otherLanguage =
  /\b(?:german|french|spanish|italian|portuguese|mandarin|polish|arabic|duits|frans|spaans|italiaans)\b/;
function quote(text: string) {
  if (text.length <= 240) return text;
  const start = Math.max(0, text.search(/\b(?:dutch|english|nederlands\w*|engels\w*|nl)\b/i) - 90);
  return (start ? '…' : '') + text.slice(start, start + 240) + (start + 240 < text.length ? '…' : '');
}
export function assess(text: string, full = true): Language {
  const hits = new Map<string, string>();
  // Separate clauses so "English required, Dutch a plus" does not become a Dutch requirement.
  for (const raw of text.slice(0, 90000).split(/[\n;•]+|(?<=[.!?])\s+/)) {
    const line = raw.trim().replace(/\s+/g, ' ');
    if (!line) continue;
    const normalized = line
      .toLowerCase()
      .normalize('NFD')
      .replace(/\p{M}/gu, '')
      .replace(/[’‘]/g, "'")
      .replace(/[-–—]/g, ' ')
      .replace(/\bnl(?=\s+(?:is (?:een|a)|vereist|verplicht|required|mandatory|[abc][12])\b)/g, 'dutch')
      .replace(/\s+/g, ' ');
    if (otherLanguage.test(normalized) && required.test(normalized) && !optional.test(normalized)) {
      hits.set('other', quote(line));
    }
    if (!dutch.test(normalized) && !english.test(normalized)) continue;
    const note = (key: string) => {
      if (!hits.has(key)) hits.set(key, quote(line));
    };

    for (const part of normalized.split(
      /(?:,\s*|\s+(?:but|maar|while|whereas)\s+|\s*\(\s*|\s+(?:and|en)\s+(?=(?:dutch|nederlands)\s+(?:is|would|preferred|optional|a |een )))(?=(?:the |speaking |knowledge of )?(?:dutch|english|nederlands|engels)\b)/
    )) {
      const en = english.test(part);
      const nl =
        dutch.test(part) &&
        !/\bdutch (?:market|office|company|companies|team|law|contract|culture|residen\w*|citizen\w*|nationality|passport|work permit|customers|clients|employer|bank|railways|startup|start up|courses|lessons|classes|headquarters|industry)\b|\bnederlandse (?:markt|bedrijf|nationaliteit|klanten|wet|organisatie)\b/.test(
          part
        );
      if (!en && !nl) continue;
      if (/\b(?:not optional|not negotiable|niet optioneel)\b/.test(part) && nl) {
        note('required');
        continue;
      }
      if (
        /\b(?:not just|not only|not a plus|not preferred|no english|geen engels|english (?:is )?not|english only (?:candidates |speakers )?(?:are )?not|do not (?:accept|apply)|cannot|can't|zonder (?:kennis van )?nederlands)\b/.test(
          part
        ) ||
        /\b(?:cv|resume|cover letter|application)\b.{0,40}\b(?:english or dutch|dutch or english)\b/.test(
          part
        ) ||
        uncertain.test(part) ||
        (nl && /\b(?:or|of)\s+(?:german|french|duits|frans)\b/.test(part))
      ) {
        note('caution');
        continue;
      }
      if (en && (englishAlone.test(part) || (alternative.test(part) && !otherLanguage.test(part)))) {
        note('alone');
        if (!nl || alternative.test(part)) continue;
      }
      if (
        en &&
        !/\b(?:cv|resume|cover letter|application|apply|motivation letter)\b/.test(part) &&
        (required.test(part) || englishRole.test(part)) &&
        !optional.test(part) &&
        !/\b(?:not|niet|no)\b/.test(part)
      )
        note('working');
      else if (en) note('mention');
      if (!nl) continue;
      if (
        /\b(?:not required|optional|nice to have|plus)\b.+\b(?:but|however|maar)\b.+\b(?:must|mandatory|required|vereist|verplicht)\b/.test(
          part
        )
      ) {
        note('caution');
        continue;
      }
      if (optional.test(part) || (hits.has('working') && /^dutch is not[.!]?$/.test(part)))
        note('optional');
      else if (
        /\b(?:not|no|geen|niet|unlikely|may|sometimes|possibly|might)\b/.test(part) ||
        /\bdutch\s*\/\s*english|\benglish\s*\/\s*dutch/.test(part)
      )
        note('caution');
      else if (
        required.test(part) ||
        /^(?:languages?|taal|talen)\s*:\s*(?:dutch|nederlands)\b/.test(part)
      )
        note('required');
      else note('vague');
    }
  }
  const has = (key: string) => hits.has(key);
  let kind: Language['kind'];
  if (has('required')) kind = has('optional') || has('alone') ? 'review' : 'required';
  else if (has('caution') || (has('other') && (has('alone') || has('working') || has('optional'))))
    kind = 'review';
  else if (has('alone') || (has('working') && has('optional'))) kind = 'english';
  else if (has('optional')) kind = 'optional';
  else if (has('vague')) kind = 'review';
  else if (has('mention') || has('working')) kind = 'mentioned';
  else if (!full) return unchecked;
  else kind = 'silent';
  const keys = ['required', 'alone', 'optional', 'caution', 'working', 'other', 'vague', 'mention'];
  if (kind !== 'review') hits.delete('other');
  const evidence = [...new Set(keys.flatMap((k) => (hits.has(k) ? [hits.get(k)!] : [])))].slice(0, 3);
  return { kind, evidence, partial: !full };
}
