'use strict';

// Product options as customers chose them on the website ("Would you like us to crack and tie your
// roast? … — Yes", "Dry-Aged Options — NO THANKS", "Special Requests — …"), turned into short,
// readable labels for tickets: { label, value, kind } where kind is
//   size   – package size / weight ("6 lb")
//   yes    – a yes-type answer to a question (highlighted)
//   no     – a no / "no thanks" answer (shown quietly)
//   choice – any other choice ("1.5\" thick")
//   note   – free text (special requests), shown as a note

const KNOWN = [
  [/crack(ed)?\s*(and|&)\s*tie/i, 'Crack & tie'],
  [/dry[\s-]?ag/i, 'Dry-aged'],
  [/special\s*request|instruction|notes?\b|comments?/i, 'Special requests'],
  [/amount per package|package size|^size$|^weight$|how much/i, 'Size'],
  [/thick/i, 'Thickness'],
  [/bone[\s-]?in|boneless/i, 'Bone'],
  [/trim/i, 'Trim'],
  [/grind|ground/i, 'Grind'],
  [/vacuum|seal|packag|packing|wrap/i, 'Packaging'],
  [/frozen|fresh/i, 'Fresh / frozen'],
  [/marinade|season|rub/i, 'Seasoning'],
  [/slice|cut/i, 'Cut'],
];

/** A short label for a long option question. */
function shortLabel(name) {
  const n = String(name || '').trim();
  for (const [re, label] of KNOWN) if (re.test(n)) return label;
  // Otherwise: the first sentence or question, trimmed.
  const first = n.split(/(?<=[?.!:])\s/)[0].replace(/[?.!:]+$/, '');
  return first.length > 32 ? `${first.slice(0, 30).trim()}…` : first || 'Option';
}

const NO = /^(no|none|no thanks?|nope|not needed|n\/a|skip|don'?t|do not)\b/i;
const YES = /^(yes|yes please|y|sure|please do|ok)\b/i;

/** One option → { label, value, kind }. */
function classifyOption(name, rawValue, type) {
  const value = String(rawValue ?? '').trim();
  const label = shortLabel(name);
  if (label === 'Size') {
    // A plain weight ("6lbs") is tidied to "6 lb"; a range or words keep their meaning ("18-20 lb", "Half 10-12 lb",
    // "Small 2 lb"): the turkey size, Whole / Half and Small / Large matter to the prep list and the holiday summary.
    const plain = value.match(/^(\d+(?:\.\d+)?)\s*(lb|lbs|pound|pounds|#|oz)\b/i);   // "2lb average per pack" → "2 lb"
    const tidy = plain ? `${Number(plain[1])} ${plain[2].toLowerCase() === 'oz' ? 'oz' : 'lb'}`
      : value.replace(/\s*-\s*(?=\d)/g, '-').replace(/(\d)\s*(lbs|lb|pounds|pound)\b/gi, '$1 lb').replace(/\s+/g, ' ');
    return { label, value: tidy, kind: 'size' };
  }
  if (label === 'Special requests' || type === 'TEXT' || type === 'TEXTAREA' || value.length > 40) {
    return { label, value, kind: 'note' };
  }
  if (NO.test(value)) return { label, value, kind: 'no' };
  if (YES.test(value)) return { label, value, kind: 'yes' };
  return { label, value, kind: 'choice' };
}

/** The short "cut instructions" text used for searching and the prep list: what actually needs doing. */
function cutSummary(options) {
  return options
    .filter((o) => o.kind !== 'no' && o.kind !== 'size' && o.value)
    .map((o) => (o.kind === 'yes' ? o.label : o.kind === 'note' ? o.value : `${o.label}: ${o.value}`))
    .join('; ');
}

module.exports = { classifyOption, shortLabel, cutSummary };
