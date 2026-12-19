import { aiClassificationSchema } from '../../validators/schemas.js';

const CATEGORY_RULES = [
  {
    category: 'Payment Issue',
    weight: 1,
    phrases: [
      { term: 'charged twice', score: 5 },
      { term: 'double charge', score: 5 },
      { term: 'duplicate charge', score: 5 },
      { term: 'money deducted', score: 5 },
      { term: 'payment failed', score: 4 },
      { term: 'unauthorized charge', score: 5 },
      { term: 'card declined', score: 3 },
      { term: 'wrong amount', score: 4 },
      { term: 'billing error', score: 4 },
      { term: 'invoice error', score: 4 },
      { term: 'refund', score: 3 },
      { term: 'overcharged', score: 5 },
      { term: 'subscription', score: 2 },
      { term: 'transaction', score: 2 },
      { term: 'checkout', score: 2 },
      { term: 'payment', score: 3 },
      { term: 'charged', score: 3 },
      { term: 'charge', score: 2 },
      { term: 'billing', score: 3 },
      { term: 'invoice', score: 2 },
      { term: 'receipt', score: 2 },
      { term: 'credit card', score: 3 },
      { term: 'debit', score: 2 },
      { term: 'upi', score: 3 },
      { term: 'paypal', score: 2 },
      { term: 'stripe', score: 2 },
      { term: 'deducted', score: 3 },
      { term: 'money', score: 2 },
      { term: 'fee', score: 2 },
    ],
  },
  {
    category: 'Product Issue',
    weight: 1,
    phrases: [
      { term: 'app crashes', score: 5 },
      { term: 'crash on launch', score: 5 },
      { term: 'security vulnerability', score: 5 },
      { term: 'data loss', score: 5 },
      { term: 'safety hazard', score: 5 },
      { term: 'overheating', score: 5 },
      { term: 'smoke', score: 5 },
      { term: 'broken on arrival', score: 4 },
      { term: 'stopped working', score: 4 },
      { term: 'not working', score: 4 },
      { term: 'won\'t load', score: 3 },
      { term: 'login failed', score: 4 },
      { term: 'cannot log in', score: 4 },
      { term: 'can\'t log in', score: 4 },
      { term: 'freeze', score: 3 },
      { term: 'freezes', score: 3 },
      { term: 'bug', score: 3 },
      { term: 'defect', score: 4 },
      { term: 'defective', score: 4 },
      { term: 'damaged', score: 4 },
      { term: 'broken', score: 4 },
      { term: 'error', score: 2 },
      { term: 'crash', score: 4 },
      { term: 'crashing', score: 4 },
      { term: 'outage', score: 4 },
      { term: 'glitch', score: 3 },
      { term: 'slow performance', score: 3 },
      { term: 'quality', score: 2 },
      { term: 'missing feature', score: 1 },
      { term: 'battery', score: 3 },
      { term: 'hardware', score: 3 },
      { term: 'screen', score: 2 },
      { term: 'sync', score: 2 },
      { term: 'export', score: 2 },
      { term: 'upload', score: 2 },
      { term: 'password reset', score: 3 },
    ],
  },
  {
    category: 'Service Issue',
    weight: 1,
    phrases: [
      { term: 'no response', score: 4 },
      { term: 'delayed delivery', score: 4 },
      { term: 'late delivery', score: 4 },
      { term: 'never arrived', score: 5 },
      { term: 'lost package', score: 5 },
      { term: 'wrong item', score: 4 },
      { term: 'rude agent', score: 4 },
      { term: 'unhelpful support', score: 4 },
      { term: 'customer support', score: 3 },
      { term: 'customer service', score: 3 },
      { term: 'slow support', score: 4 },
      { term: 'long wait', score: 3 },
      { term: 'waiting days', score: 4 },
      { term: 'delivery', score: 3 },
      { term: 'shipping', score: 3 },
      { term: 'courier', score: 3 },
      { term: 'shipment', score: 3 },
      { term: 'support', score: 3 },
      { term: 'ticket', score: 2 },
      { term: 'agent', score: 2 },
      { term: 'representative', score: 2 },
      { term: 'delay', score: 3 },
      { term: 'delayed', score: 3 },
      { term: 'onboarding', score: 2 },
      { term: 'installation', score: 2 },
      { term: 'service', score: 2 },
      { term: 'staff', score: 2 },
      { term: 'response time', score: 3 },
      { term: 'missed appointment', score: 4 },
      { term: 'canceled order', score: 3 },
    ],
  },
  {
    category: 'General Feedback',
    weight: 1,
    phrases: [
      { term: 'feature request', score: 4 },
      { term: 'would love to see', score: 4 },
      { term: 'suggestion', score: 4 },
      { term: 'recommend', score: 3 },
      { term: 'great experience', score: 4 },
      { term: 'love the app', score: 4 },
      { term: 'thank you', score: 3 },
      { term: 'nice update', score: 3 },
      { term: 'easy to use', score: 3 },
      { term: 'intuitive', score: 3 },
      { term: 'idea', score: 2 },
      { term: 'wish', score: 2 },
      { term: 'dark mode', score: 2 },
      { term: 'feedback', score: 1 },
      { term: 'overall', score: 1 },
      { term: 'awesome', score: 2 },
      { term: 'helpful', score: 2 },
      { term: 'clean', score: 2 },
      { term: 'good job', score: 3 },
    ],
  },
];

const HIGH_SEVERITY_SIGNALS = [
  'charged twice',
  'double charge',
  'duplicate charge',
  'money deducted',
  'unauthorized',
  'fraud',
  'stolen',
  'overcharged',
  'refund',
  'payment failed',
  'cannot pay',
  'data loss',
  'data leak',
  'security',
  'breach',
  'safety',
  'hazard',
  'fire',
  'shock',
  'smoke',
  'burn',
  'overheating',
  'injury',
  'broken on arrival',
  'completely broken',
  'critical',
  'urgent',
  'emergency',
  'immediately',
  'outage',
  'downtime',
  'crash',
  'crashes',
  'crashing',
  'unusable',
  'locked out',
  'cannot log in',
  'can\'t log in',
  'lost package',
  'never arrived',
  'major failure',
  'severe',
  'serious',
  'legal',
  'escalate',
  'no money back',
];

const MEDIUM_SEVERITY_SIGNALS = [
  'delayed',
  'delay',
  'late',
  'slow',
  'waiting',
  'minor',
  'glitch',
  'freeze',
  'inconsistent',
  'confusing',
  'disappointed',
  'issue',
  'problem',
  'defect',
  'wrong item',
  'rude',
  'unhelpful',
  'no response',
  'follow up',
  'pending',
  'incomplete',
  'not great',
  'frustrating',
  'needs improvement',
  'error',
  'bug',
  'failed',
  'timeout',
  'broken',
  'damaged',
];

const POSITIVE_WORDS = [
  'great',
  'excellent',
  'amazing',
  'awesome',
  'love',
  'fantastic',
  'wonderful',
  'smooth',
  'fast',
  'helpful',
  'friendly',
  'reliable',
  'intuitive',
  'clean',
  'best',
  'thank',
  'thanks',
  'impressed',
  'satisfied',
  'perfect',
  'happy',
  'recommend',
  'outstanding',
  'seamless',
  'easy',
];

const NEGATIVE_WORDS = [
  'bad',
  'terrible',
  'awful',
  'worst',
  'horrible',
  'frustrating',
  'frustrated',
  'angry',
  'disappointed',
  'poor',
  'broken',
  'failed',
  'failure',
  'crash',
  'crashes',
  'crashing',
  'charged twice',
  'double charge',
  'deducted',
  'overcharged',
  'unauthorized',
  'delayed',
  'late',
  'slow',
  'rude',
  'unhelpful',
  'missing',
  'lost',
  'damaged',
  'bug',
  'error',
  'refund',
  'problem',
  'issue',
  'unusable',
  'cannot',
  'can\'t',
  'never',
  'worse',
  'stuck',
  'freeze',
];

const STOP_WORDS = new Set([
  'the', 'and', 'for', 'that', 'with', 'this', 'from', 'have', 'was', 'were',
  'are', 'but', 'not', 'you', 'your', 'has', 'had', 'been', 'into', 'our',
  'they', 'their', 'when', 'what', 'which', 'would', 'could', 'should', 'will',
  'just', 'very', 'about', 'after', 'before', 'also', 'please', 'still', 'even',
  'there', 'here', 'then', 'than', 'some', 'more', 'most', 'only', 'because',
  'while', 'trying', 'tried', 'made', 'make', 'gets', 'getting', 'got',
]);

function countPhraseMatches(text, phraseList) {
  const matched = [];
  for (const phrase of phraseList) {
    if (phrase.includes(' ')) {
      if (text.includes(phrase)) {
        matched.push(phrase);
      }
    } else {
      const regex = new RegExp(`\\b${phrase.replace(/[.*+?^${}()|[\]\\]/g, '\\$&')}\\b`, 'i');
      if (regex.test(text)) {
        matched.push(phrase);
      }
    }
  }
  return matched;
}

function buildSummary(title, description, category) {
  const cleanDesc = String(description || '').replace(/\s+/g, ' ').trim();
  const firstSentence = cleanDesc.split(/(?<=[.!?])\s+/)[0] || cleanDesc;
  const base = firstSentence.length >= 24 && firstSentence.length <= 180
    ? firstSentence
    : `${title.trim()}. ${cleanDesc}`.slice(0, 175);
  if (base.length <= 180) {
    return base.endsWith('.') || base.endsWith('!') || base.endsWith('?') ? base : `${base}.`;
  }
  const truncated = base.slice(0, 172).replace(/\s+\S*$/, '');
  return `${truncated}... (${category})`;
}

function extractKeywords(text, matchedCategoryTerms, matchedSeverityTerms) {
  const result = [];
  const seen = new Set();

  const add = (kw) => {
    const clean = String(kw || '').trim().toLowerCase();
    if (clean.length < 3 || seen.has(clean)) return;
    seen.add(clean);
    result.push(clean);
  };

  matchedSeverityTerms.slice(0, 3).forEach(add);
  matchedCategoryTerms.slice(0, 3).forEach(add);

  const tokens = text
    .toLowerCase()
    .replace(/[^a-z0-9\s-]/g, ' ')
    .split(/\s+/)
    .filter((w) => w.length >= 4 && !STOP_WORDS.has(w));

  for (const tok of tokens) {
    if (result.length >= 5) break;
    add(tok);
  }

  if (result.length === 0) {
    add('customer feedback');
  }
  return result.slice(0, 5);
}

function buildSuggestedAction(category, priority, sentiment) {
  if (category === 'Payment Issue') {
    if (priority === 'High') {
      return 'Verify the transaction ledger immediately, prevent further charges, and initiate a refund or reconciliation with the customer.';
    }
    return 'Review the customer billing history and provide clear invoice or payment resolution details within one business day.';
  }
  if (category === 'Product Issue') {
    if (priority === 'High') {
      return 'Escalate to the engineering or product safety team immediately, reproduce the failure, and send the customer a status update.';
    }
    return 'Log the defect in the product tracker, confirm reproduction steps, and share a workaround or release timeline.';
  }
  if (category === 'Service Issue') {
    if (priority === 'High') {
      return 'Assign a senior support lead to investigate the service failure or shipment loss and contact the customer directly.';
    }
    return 'Follow up with the support or fulfillment team to resolve the delay and send a revised completion estimate.';
  }
  if (sentiment === 'Positive') {
    return 'Acknowledge the customer for their positive feedback and share the note with the relevant product or service team.';
  }
  return 'Log the suggestion for the product roadmap review and send a polite confirmation to the customer.';
}

export async function classifyWithMock({ title, description, rating }) {
  const combinedText = `${title || ''} ${description || ''}`.toLowerCase();

  // 1. Score categories dynamically
  const categoryScores = CATEGORY_RULES.map((rule) => {
    let score = 0;
    const matchedTerms = [];
    for (const p of rule.phrases) {
      const hit = p.term.includes(' ')
        ? combinedText.includes(p.term)
        : new RegExp(`\\b${p.term.replace(/[.*+?^${}()|[\]\\]/g, '\\$&')}\\b`, 'i').test(combinedText);
      if (hit) {
        score += p.score * rule.weight;
        matchedTerms.push(p.term);
      }
    }
    return { category: rule.category, score, matchedTerms };
  });

  categoryScores.sort((a, b) => b.score - a.score);
  const topCategory = categoryScores[0].score > 0 ? categoryScores[0].category : 'General Feedback';
  const matchedCategoryTerms = categoryScores[0].score > 0 ? categoryScores[0].matchedTerms : [];

  // 2. Sentiment detection (meaning-first, rating as weak tiebreaker)
  const positiveHits = countPhraseMatches(combinedText, POSITIVE_WORDS);
  const negativeHits = countPhraseMatches(combinedText, NEGATIVE_WORDS);

  let sentimentScore = positiveHits.length * 1.4 - negativeHits.length * 1.5;
  if (positiveHits.length === 0 && negativeHits.length === 0) {
    if (Number(rating) >= 4) sentimentScore += 1;
    else if (Number(rating) <= 2) sentimentScore -= 1;
  } else {
    if (Number(rating) === 5 && negativeHits.length === 0) sentimentScore += 0.5;
    if (Number(rating) === 1 && positiveHits.length === 0) sentimentScore -= 0.5;
  }

  let sentiment = 'Neutral';
  if (sentimentScore >= 0.8) sentiment = 'Positive';
  else if (sentimentScore <= -0.8) sentiment = 'Negative';

  // Pure positive praise without complaint/defect/billing failure keywords belongs in General Feedback
  const highHits = countPhraseMatches(combinedText, HIGH_SEVERITY_SIGNALS);
  const mediumHits = countPhraseMatches(combinedText, MEDIUM_SEVERITY_SIGNALS);
  const isPurePraise =
    sentiment === 'Positive' &&
    negativeHits.length === 0 &&
    highHits.length === 0 &&
    mediumHits.length === 0;
  const resolvedCategory = isPurePraise ? 'General Feedback' : topCategory;

  // 3. Priority based on semantic severity (not just star rating)
  let priority = 'Low';
  let reason = '';

  const hasCriticalFinancial =
    resolvedCategory === 'Payment Issue' &&
    highHits.some((t) =>
      ['charged twice', 'double charge', 'duplicate charge', 'money deducted', 'unauthorized', 'fraud', 'overcharged', 'payment failed', 'refund', 'no money back'].includes(t)
    );

  if (highHits.length > 0 && (hasCriticalFinancial || sentiment !== 'Positive' || highHits.some((t) => ['safety', 'hazard', 'fire', 'overheating', 'smoke', 'data leak', 'security', 'breach', 'injury'].includes(t)))) {
    priority = 'High';
    reason = `Detected urgent severity indicators (${highHits.slice(0, 3).join(', ')}) requiring prompt ${resolvedCategory.toLowerCase()} handling.`;
  } else if (mediumHits.length > 0 && sentiment !== 'Positive') {
    priority = 'Medium';
    reason = `Identified operational or quality impact terms (${mediumHits.slice(0, 3).join(', ')}) without critical outage or financial loss signals.`;
  } else if (resolvedCategory === 'Payment Issue' && sentiment === 'Negative') {
    priority = 'High';
    reason = 'Negative payment feedback is elevated to high priority due to potential billing impact.';
  } else if (sentiment === 'Negative' && Number(rating) <= 2) {
    priority = 'Medium';
    reason = 'Customer expresses dissatisfaction requiring follow-up to prevent further churn.';
  } else {
    priority = 'Low';
    reason =
      sentiment === 'Positive'
        ? 'Positive customer feedback or praise with no urgent remediation required.'
        : 'General suggestion or non-urgent inquiry with minimal operational risk.';
  }

  const keywords = extractKeywords(combinedText, matchedCategoryTerms, highHits.length ? highHits : mediumHits);
  const summary = buildSummary(title, description, resolvedCategory);
  const suggested_action = buildSuggestedAction(resolvedCategory, priority, sentiment);

  const output = {
    category: resolvedCategory,
    priority,
    sentiment,
    summary,
    suggested_action,
    keywords,
    reason,
  };

  return {
    data: aiClassificationSchema.parse(output),
    provider: 'mock',
  };
}
