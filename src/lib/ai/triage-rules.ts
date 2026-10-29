import type { Category, Priority } from '../domain';
import type { Triage } from './triage';

// ---------- Keyword fallback: used when the model is down, rate-limited or not configured ----------

// First match wins, so the most specific patterns come first.
const CATEGORY_RULES: [Category, RegExp][] = [
  ['general_inquiry', /\b(update|change|edit) (my |the )?(author )?(bio|photo|profile|description)\b/i],
  ['isbn_metadata', /\b(isbn|imprint|metadata|wrong (title|author|book)|barcode)/i],
  ['printing_quality', /\b(print(ing|ed)? quality|misprint|blurr?y|binding|pages? (are )?(missing|torn|misaligned)|misaligned|defect|damaged|smudg|faded)/i],
  ['royalty_payments', /\b(royalt|payout|payment|paid|bank|money|earning|sales report)/i],
  ['distribution_availability', /\b(unavailable|not available|out of stock|not (listed|showing)|listing|amazon|flipkart|re-?sync)/i],
  ['book_status_production', /\b(status|typesett|proof|cover design|editing|production|when will|delay|stage|timeline)/i],
];

const CRITICAL = /\b(legal|lawyer|court|fraud|scam|police|consumer forum)\b|(no|not|never|haven'?t|have not) (received|got|been paid).{0,40}\b([6-9]|1\d|six|seven|eight|nine|ten|twelve) months?\b/i;
const HIGH = /\b(urgent|asap|immediately|wrong|duplicate|mismatch|defect|damaged|misprint|unavailable|overdue|not (received|paid)|haven'?t (received|been paid)|months)\b/i;
const LOW = /\b(update|change|edit) (my )?(bio|author bio|photo|profile|description)\b|\b(how (do|can) i|can i|is it possible|just wondering|general question)\b/i;

export function triageByRules(subject: string, description: string): Triage {
  const text = `${subject}\n${description}`;
  const category = CATEGORY_RULES.find(([, re]) => re.test(text))?.[0] ?? 'general_inquiry';

  let priority: Priority = 'medium';
  if (CRITICAL.test(text)) priority = 'critical';
  else if (HIGH.test(text) || category === 'isbn_metadata') priority = 'high';
  else if (LOW.test(text)) priority = 'low';

  return { category, priority, reason: 'Classified by keyword rules (model unavailable).', source: 'rules' };
}
