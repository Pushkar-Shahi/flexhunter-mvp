// Questions the helper leaves to the person, judged by the field's wording and choices.
const PASSWORD = /\b(password|passcode|otp|one[\s-]?time (code|password)|verification code)\b|\bpin\b(?!\s*code)/i;
const PAYMENT = /\b(card\s?(number|holder|no\b)|credit card|debit card|cvv|cvc|card expiry|bank (account|details|name|branch)|banking details|account\s?(number|no\b)|ifsc|iban|swift\s?(code|\/\s?bic)|bic code|upi|routing number|payment details)\b/i;
const IDENTITY = /\b(aadhaa?r|passport|ssn|social security|national (id|insurance|identification)|voter id|driv(ing|er'?s?) licen[cs]e|tax (id|identification)|government id|id number)\b|\bpan\b(?![\s-]*(india|asia|europe))/i;
const PERSONAL = /\b(gender|sex|pronouns?|sexual orientation|lgbt\w*|transgender|caste|religio\w*|ethnic\w*|race\b(?!\s+condition)|racial|hispanic|latino|veteran|disabilit\w*|disabled|differently abled|pregnan\w*|criminal|convict\w*|felony|your health|health (condition|issue|status|problem|history)s?|medical (condition|history|issue)s?|chronic illness)\b/i;
const PERSONAL_CHOICE = /\b(disabilit\w*|veteran|black or african|hispanic or latino|native american|american indian|pacific islander|transgender|non-?binary)\b/i;
const CAPTCHA = /captcha|not a robot|are you (a )?human/i;
const CONSENT = /\b(i (agree|accept|consent|declare|certify|acknowledge|confirm|understand|authori[sz]e)|terms|privacy policy|consent|subscribe|newsletter|marketing (emails?|communications?)|send me|keep me (updated|informed|posted))\b/i;

// 'cardNumber' and 'aadhaar_no' read as words.
const words = (value) => String(value ?? '').replace(/([a-z])([A-Z])/g, '$1 $2').replace(/[_\-.[\]]+/g, ' ');

function personalChoices(options) {
  const castes = new Set(options.map((o) => /^\s*(sc|st|obc|ews)\b/i.exec(o)?.[1].toUpperCase()).filter(Boolean));
  const some = (pattern) => options.some((o) => pattern.test(o.trim()));
  return castes.size >= 2 || (some(/^(male|man)\b/i) && some(/^(female|woman)\b/i)) || some(PERSONAL_CHOICE);
}

export function screenField({ type = '', autocomplete = '', name = '', id = '', label = '', options = [] }) {
  const text = [label, words(name), words(id)].join(' | ');
  if (type === 'password' || /password|one-time-code/i.test(autocomplete ?? '') || PASSWORD.test(text)) return 'password';
  if (/\b(cc|transaction)-/i.test(autocomplete ?? '')) return 'payment';
  // Before payment wording: a "PAN card number" is an ID, not a payment card.
  if (IDENTITY.test(text)) return 'id';
  if (PAYMENT.test(text)) return 'payment';
  if (PERSONAL.test(text) || personalChoices(options)) return 'personal';
  if (CAPTCHA.test(text)) return 'captcha';
  if ((type === 'checkbox' || type === 'radio') && [text, ...options].some((part) => CONSENT.test(part))) return 'consent';
  return null;
}
