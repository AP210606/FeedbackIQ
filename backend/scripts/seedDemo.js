import crypto from 'node:crypto';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import { connectDatabase, disconnectDatabase } from '../src/config/database.js';
import { getEnvConfig } from '../src/config/env.js';
import { Feedback } from '../src/models/Feedback.js';
import { computeRequestHash } from '../src/utils/security.js';

function daysAgo(days, hourOffset = 10) {
  const d = new Date();
  d.setUTCDate(d.getUTCDate() - days);
  d.setUTCHours(hourOffset, (days * 17) % 60, 0, 0);
  return d;
}

const DEMO_RECORDS = [
  {
    reference_id: 'FIQ-DEMO-1001',
    customer_name: 'Neha Sharma',
    email: 'neha.sharma@example.com',
    title: 'Charged twice for annual Pro renewal',
    description:
      'My card was charged twice within two minutes when renewing our team plan. One invoice appears paid and the second charge is still pending with money deducted from my bank.',
    rating: 1,
    category: 'Payment Issue',
    priority: 'High',
    sentiment: 'Negative',
    status: 'Pending',
    ai_summary: 'Customer was double-charged during annual Pro renewal and requests reconciliation.',
    ai_suggested_action: 'Verify the payment ledger immediately and refund the duplicate charge.',
    ai_keywords: ['charged twice', 'money deducted', 'annual plan', 'invoice'],
    ai_reason: 'Duplicate financial charge directly impacts customer billing.',
    days: 1,
  },
  {
    reference_id: 'FIQ-DEMO-1002',
    customer_name: 'Daniel Brooks',
    email: 'daniel.brooks@example.com',
    title: 'Payment failed yet funds were deducted',
    description:
      'Checkout displayed a gateway timeout error and did not activate my subscription, but my bank account shows the full amount was already deducted.',
    rating: 1,
    category: 'Payment Issue',
    priority: 'High',
    sentiment: 'Negative',
    status: 'In Progress',
    ai_summary: 'Checkout timed out and deducted payment without activating the subscription.',
    ai_suggested_action: 'Match the gateway transaction reference and either activate the plan or issue a refund.',
    ai_keywords: ['payment failed', 'deducted', 'timeout', 'subscription'],
    ai_reason: 'Unconfirmed payment deduction requires urgent resolution.',
    days: 2,
  },
  {
    reference_id: 'FIQ-DEMO-1003',
    customer_name: 'Priya Menon',
    email: 'priya.menon@example.com',
    title: 'Hardware hub overheating after firmware update',
    description:
      'Our desk controller became extremely hot to the touch ten minutes after installing the latest update and emitted a faint burning odor. We unplugged it immediately as a safety hazard.',
    rating: 1,
    category: 'Product Issue',
    priority: 'High',
    sentiment: 'Negative',
    status: 'In Progress',
    ai_summary: 'Device overheated and emitted a burning smell following the latest firmware update.',
    ai_suggested_action: 'Escalate to product safety immediately and arrange a safe replacement unit.',
    ai_keywords: ['overheating', 'safety hazard', 'firmware', 'replacement'],
    ai_reason: 'Safety-related hardware defect is critical priority.',
    days: 3,
  },
  {
    reference_id: 'FIQ-DEMO-1004',
    customer_name: 'Marcus Reed',
    email: 'marcus.reed@example.com',
    title: 'Desktop app crashes on launch since v4.2',
    description:
      'After updating on Windows 11, the desktop application crashes immediately on startup before showing the workspace. Our whole team is blocked from exporting reports.',
    rating: 1,
    category: 'Product Issue',
    priority: 'High',
    sentiment: 'Negative',
    status: 'Pending',
    ai_summary: 'Updated desktop client crashes immediately on launch across Windows 11.',
    ai_suggested_action: 'Collect crash logs, publish a hotfix or rollback instructions, and notify affected users.',
    ai_keywords: ['crashes', 'launch', 'blocked', 'windows'],
    ai_reason: 'Critical crash renders the product unusable for the team.',
    days: 4,
  },
  {
    reference_id: 'FIQ-DEMO-1005',
    customer_name: 'Sofia Alvarez',
    email: 'sofia.alvarez@example.com',
    title: 'Package marked delivered but never arrived',
    description:
      'The courier tracking says our enterprise hardware kit was left at the front desk, but building security confirmed no delivery arrived all week.',
    rating: 1,
    category: 'Service Issue',
    priority: 'High',
    sentiment: 'Negative',
    status: 'Pending',
    ai_summary: 'Courier marked an enterprise shipment delivered though it never arrived.',
    ai_suggested_action: 'Open a lost-package claim with the carrier and arrange an expedited reshipment.',
    ai_keywords: ['never arrived', 'delivery', 'courier', 'shipment'],
    ai_reason: 'Lost high-value shipment requires immediate support action.',
    days: 5,
  },
  {
    reference_id: 'FIQ-DEMO-1006',
    customer_name: 'Liam OConnor',
    email: 'liam.oconnor@example.com',
    title: 'Unauthorized recurring fee on closed account',
    description:
      'I cancelled my subscription last month and received the confirmation email, yet another monthly fee appeared on my credit card statement today.',
    rating: 1,
    category: 'Payment Issue',
    priority: 'High',
    sentiment: 'Negative',
    status: 'Resolved',
    ai_summary: 'Customer was billed a recurring fee after receiving cancellation confirmation.',
    ai_suggested_action: 'Refund the unexpected charge and confirm the subscription webhook is terminated.',
    ai_keywords: ['unauthorized', 'recurring fee', 'cancelled', 'refund'],
    ai_reason: 'Billing after confirmed cancellation requires urgent refund.',
    days: 12,
  },
  {
    reference_id: 'FIQ-DEMO-1007',
    customer_name: 'Ananya Verma',
    email: 'ananya.verma@example.com',
    title: 'Order delivery delayed by four business days',
    description:
      'Standard shipping was estimated for Tuesday, but the order still sits in transit with no updated arrival date on the tracking page.',
    rating: 3,
    category: 'Service Issue',
    priority: 'Medium',
    sentiment: 'Negative',
    status: 'In Progress',
    ai_summary: 'Shipment is four business days behind schedule without revised tracking details.',
    ai_suggested_action: 'Contact the fulfillment partner and share a confirmed delivery window.',
    ai_keywords: ['delayed', 'delivery', 'shipping', 'transit'],
    ai_reason: 'Delivery delay causes frustration without indicating complete loss.',
    days: 6,
  },
  {
    reference_id: 'FIQ-DEMO-1008',
    customer_name: 'Ethan Kim',
    email: 'ethan.kim@example.com',
    title: 'Slow customer support response on ticket',
    description:
      'I opened a support ticket about SSO configuration three days ago and only received an automated reply so far.',
    rating: 2,
    category: 'Service Issue',
    priority: 'Medium',
    sentiment: 'Negative',
    status: 'Pending',
    ai_summary: 'Customer waited three days on an SSO ticket with only an automated reply.',
    ai_suggested_action: 'Assign a technical support specialist to respond within two hours.',
    ai_keywords: ['slow', 'support', 'ticket', 'response'],
    ai_reason: 'Delayed support turnaround requires prompt follow-up.',
    days: 7,
  },
  {
    reference_id: 'FIQ-DEMO-1009',
    customer_name: 'Hannah Lindqvist',
    email: 'hannah.lindqvist@example.com',
    title: 'CSV export freezes on large date ranges',
    description:
      'When exporting more than a quarter of analytics records, the browser tab freezes briefly and occasionally drops column formatting.',
    rating: 3,
    category: 'Product Issue',
    priority: 'Medium',
    sentiment: 'Negative',
    status: 'Pending',
    ai_summary: 'Large CSV exports cause brief browser freezes and formatting inconsistencies.',
    ai_suggested_action: 'Investigate streaming CSV generation and verify character escaping rules.',
    ai_keywords: ['export', 'freezes', 'formatting', 'analytics'],
    ai_reason: 'Minor product performance issue with a workable smaller-range workaround.',
    days: 9,
  },
  {
    reference_id: 'FIQ-DEMO-1010',
    customer_name: 'Omar Hassan',
    email: 'omar.hassan@example.com',
    title: 'Invoice missing company tax ID field',
    description:
      'Our accounting team requires the VAT number printed on monthly receipts, and right now there is no field on the billing PDF to display it.',
    rating: 3,
    category: 'Payment Issue',
    priority: 'Medium',
    sentiment: 'Neutral',
    status: 'In Progress',
    ai_summary: 'Monthly billing PDFs do not display the customer tax ID required for accounting.',
    ai_suggested_action: 'Enable custom tax ID fields on the invoice template and regenerate the receipt.',
    ai_keywords: ['invoice', 'tax', 'billing', 'receipt'],
    ai_reason: 'Billing formatting request creates administrative friction.',
    days: 11,
  },
  {
    reference_id: 'FIQ-DEMO-1011',
    customer_name: 'Grace Chen',
    email: 'grace.chen@example.com',
    title: 'Password reset emails arrive after 20 minutes',
    description:
      'Two team members tried resetting passwords this morning and the links took over twenty minutes to arrive, making them expire too quickly.',
    rating: 2,
    category: 'Product Issue',
    priority: 'Medium',
    sentiment: 'Negative',
    status: 'Resolved',
    ai_summary: 'Delayed password reset emails caused links to expire before users opened them.',
    ai_suggested_action: 'Check transactional email queue latency and extend link expiration slightly.',
    ai_keywords: ['password reset', 'delayed', 'email', 'expire'],
    ai_reason: 'Intermittent auth email latency impacts onboarding and access.',
    days: 14,
  },
  {
    reference_id: 'FIQ-DEMO-1012',
    customer_name: 'Lucas Meyer',
    email: 'lucas.meyer@example.com',
    title: 'Onboarding session lacked API webhook walkthrough',
    description:
      'The onboarding specialist was polite, but we still needed more practical guidance on setting up webhook signatures and retry rules.',
    rating: 3,
    category: 'Service Issue',
    priority: 'Medium',
    sentiment: 'Neutral',
    status: 'Resolved',
    ai_summary: 'Customer appreciated polite staff but needed deeper webhook setup guidance.',
    ai_suggested_action: 'Send the webhook quickstart documentation and offer a short follow-up call.',
    ai_keywords: ['onboarding', 'webhook', 'guidance', 'service'],
    ai_reason: 'Moderate service quality gap without urgent risk.',
    days: 16,
  },
  {
    reference_id: 'FIQ-DEMO-1013',
    customer_name: 'Riya Kulkarni',
    email: 'riya.kulkarni@example.com',
    title: 'Smooth analytics setup and intuitive layout',
    description:
      'We migrated from spreadsheets in under an hour. The dashboard layout is clean, charts are easy to read, and our leadership loves the weekly summaries.',
    rating: 5,
    category: 'General Feedback',
    priority: 'Low',
    sentiment: 'Positive',
    status: 'Resolved',
    ai_summary: 'Customer praised quick setup, clean dashboard design, and readable charts.',
    ai_suggested_action: 'Thank the customer and share positive feedback with the product design team.',
    ai_keywords: ['smooth', 'intuitive', 'clean', 'dashboard'],
    ai_reason: 'Positive review with no remediation required.',
    days: 3,
  },
  {
    reference_id: 'FIQ-DEMO-1014',
    customer_name: 'Noah Bennett',
    email: 'noah.bennett@example.com',
    title: 'Feature request: Slack alerts for urgent tickets',
    description:
      'It would be helpful to route high-priority complaints directly to a dedicated Slack channel so our on-call team sees them immediately.',
    rating: 4,
    category: 'General Feedback',
    priority: 'Low',
    sentiment: 'Positive',
    status: 'Pending',
    ai_summary: 'Customer requested Slack notifications for incoming high-priority complaints.',
    ai_suggested_action: 'Log the suggestion for the integrations roadmap and confirm receipt.',
    ai_keywords: ['feature request', 'slack', 'alerts', 'urgent'],
    ai_reason: 'Constructive enhancement request with positive sentiment.',
    days: 8,
  },
  {
    reference_id: 'FIQ-DEMO-1015',
    customer_name: 'Maya Kapoor',
    email: 'maya.kapoor@example.com',
    title: 'Outstanding help from support agent Elena',
    description:
      'Elena resolved our workspace migration question in less than ten minutes and even shared a checklist for our internal rollout. Truly great service.',
    rating: 5,
    category: 'Service Issue',
    priority: 'Low',
    sentiment: 'Positive',
    status: 'Resolved',
    ai_summary: 'Customer commended fast, thorough support during workspace migration.',
    ai_suggested_action: 'Share recognition with the support team and close with thanks.',
    ai_keywords: ['outstanding', 'support', 'fast', 'migration'],
    ai_reason: 'Strong positive commendation requiring no corrective action.',
    days: 10,
  },
  {
    reference_id: 'FIQ-DEMO-1016',
    customer_name: 'Victor Alvarez',
    email: 'victor.alvarez@example.com',
    title: 'Add keyboard shortcuts for table navigation',
    description:
      'Suggestion for power users: pressing J/K to move through feedback rows and R to open the quick status panel would save time during daily triage.',
    rating: 4,
    category: 'General Feedback',
    priority: 'Low',
    sentiment: 'Neutral',
    status: 'Pending',
    ai_summary: 'Customer suggested keyboard shortcuts to speed up daily table triage.',
    ai_suggested_action: 'Record the UX suggestion in the product backlog.',
    ai_keywords: ['suggestion', 'keyboard', 'shortcuts', 'navigation'],
    ai_reason: 'Non-urgent usability suggestion.',
    days: 15,
  },
  {
    reference_id: 'FIQ-DEMO-1017',
    customer_name: 'Chloe Martin',
    email: 'chloe.martin@example.com',
    title: 'Minor alignment glitch on tablet landscape view',
    description:
      'On an iPad in landscape mode, the date range dropdown slightly overlaps the chart legend. Everything still works well, just a visual polish item.',
    rating: 4,
    category: 'Product Issue',
    priority: 'Low',
    sentiment: 'Positive',
    status: 'Resolved',
    ai_summary: 'Minor cosmetic overlap noticed on tablet landscape charts while overall experience is positive.',
    ai_suggested_action: 'Add responsive toolbar breakpoint fix to the next UI polish sprint.',
    ai_keywords: ['minor', 'glitch', 'tablet', 'alignment'],
    ai_reason: 'Cosmetic low-impact issue without functional blocking.',
    days: 18,
  },
  {
    reference_id: 'FIQ-DEMO-1018',
    customer_name: 'Arjun Nair',
    email: 'arjun.nair@example.com',
    title: 'Clear billing transparency during upgrade',
    description:
      'Prorated pricing was explained clearly before confirming our seat upgrade, and the receipt arrived right away. Very reliable payment experience.',
    rating: 5,
    category: 'Payment Issue',
    priority: 'Low',
    sentiment: 'Positive',
    status: 'Resolved',
    ai_summary: 'Customer appreciated transparent prorated billing and instant receipt delivery.',
    ai_suggested_action: 'Acknowledge the positive billing feedback.',
    ai_keywords: ['billing', 'receipt', 'upgrade', 'reliable'],
    ai_reason: 'Positive billing review with no issue to fix.',
    days: 20,
  },
  {
    reference_id: 'FIQ-DEMO-1019',
    customer_name: 'Zoe Gallagher',
    email: 'zoe.gallagher@example.com',
    title: 'Received wrong adapter model in shipment',
    description:
      'The box contained a EU plug adapter instead of the US version listed on our confirmation slip. Please advise on exchanging it.',
    rating: 2,
    category: 'Service Issue',
    priority: 'Medium',
    sentiment: 'Negative',
    status: 'In Progress',
    ai_summary: 'Customer received an EU adapter instead of the ordered US model.',
    ai_suggested_action: 'Send a prepaid return label and dispatch the correct US adapter.',
    ai_keywords: ['wrong item', 'shipment', 'exchange', 'adapter'],
    ai_reason: 'Fulfillment error requires replacement coordination.',
    days: 22,
  },
  {
    reference_id: 'FIQ-DEMO-1020',
    customer_name: 'Samuel Boateng',
    email: 'samuel.boateng@example.com',
    title: 'Mobile search bar loses focus while typing',
    description:
      'On Android Chrome, tapping the feedback search box occasionally blurs the keyboard after the first character, forcing me to tap it again.',
    rating: 3,
    category: 'Product Issue',
    priority: 'Medium',
    sentiment: 'Negative',
    status: 'Pending',
    ai_summary: 'Search input intermittently loses focus on Android Chrome while typing.',
    ai_suggested_action: 'Reproduce on mobile Chrome and stabilize input re-rendering during debounced search.',
    ai_keywords: ['search', 'android', 'focus', 'bug'],
    ai_reason: 'Moderate usability defect on mobile web.',
    days: 25,
  },
  {
    reference_id: 'FIQ-DEMO-1021',
    customer_name: 'Isabella Rossi',
    email: 'isabella.rossi@example.com',
    title: 'Would love multilingual feedback classification',
    description:
      'Our European support desk receives notes in Italian, French, and German. Automatic detection across those languages would save hours every week.',
    rating: 4,
    category: 'General Feedback',
    priority: 'Low',
    sentiment: 'Positive',
    status: 'Pending',
    ai_summary: 'Customer asked for multilingual classification across European languages.',
    ai_suggested_action: 'Capture demand for multilingual support in roadmap planning.',
    ai_keywords: ['multilingual', 'classification', 'suggestion', 'languages'],
    ai_reason: 'Positive feature idea for future expansion.',
    days: 27,
  },
  {
    reference_id: 'FIQ-DEMO-1022',
    customer_name: 'Kabir Mehta',
    email: 'kabir.mehta@example.com',
    title: 'Data export request keeps returning 502',
    description:
      'Automated nightly sync failed three nights in a row with a gateway error. We rely on those snapshots for morning standups.',
    rating: 2,
    category: 'Product Issue',
    priority: 'High',
    sentiment: 'Negative',
    status: 'Resolved',
    ai_summary: 'Nightly automated data exports failed repeatedly with gateway errors.',
    ai_suggested_action: 'Inspect backend timeout thresholds and verify nightly job reliability.',
    ai_keywords: ['export', 'failed', 'error', 'sync'],
    ai_reason: 'Repeated pipeline failures affect daily operations.',
    days: 34,
  },
  {
    reference_id: 'FIQ-DEMO-1023',
    customer_name: 'Laura Kim',
    email: 'laura.kim@example.com',
    title: 'Easy tracking experience for customers',
    description:
      'I submitted a question earlier this month and loved being able to check status with my reference ID instead of creating another account.',
    rating: 5,
    category: 'General Feedback',
    priority: 'Low',
    sentiment: 'Positive',
    status: 'Resolved',
    ai_summary: 'Customer praised account-free tracking using the reference ID.',
    ai_suggested_action: 'Acknowledge the positive UX feedback.',
    ai_keywords: ['tracking', 'reference id', 'easy', 'feedback'],
    ai_reason: 'Positive experience confirmation.',
    days: 42,
  },
  {
    reference_id: 'FIQ-DEMO-1024',
    customer_name: 'Benjamin Clark',
    email: 'benjamin.clark@example.com',
    title: 'Spam submission test entry',
    description:
      'Sending an unrelated promotional link asking for backlink exchanges and directory listings rather than product feedback.',
    rating: 3,
    category: 'General Feedback',
    priority: 'Low',
    sentiment: 'Neutral',
    status: 'Rejected',
    ai_summary: 'Unrelated promotional solicitation rather than genuine customer feedback.',
    ai_suggested_action: 'Reject and close without customer follow-up.',
    ai_keywords: ['promotional', 'unrelated', 'general'],
    ai_reason: 'Non-actionable solicitation marked for closure.',
    days: 49,
  },
  {
    reference_id: 'FIQ-DEMO-1025',
    customer_name: 'Meera Iyer',
    email: 'meera.iyer@example.com',
    title: 'Delayed refund after approved return',
    description:
      'Return confirmation arrived ten business days ago, yet the refund still has not appeared on my statement and no tracking number was provided.',
    rating: 2,
    category: 'Payment Issue',
    priority: 'High',
    sentiment: 'Negative',
    status: 'Pending',
    ai_summary: 'Approved refund has not reached the customer bank statement after ten business days.',
    ai_suggested_action: 'Verify the refund processor status and share the acquirer reference number.',
    ai_keywords: ['refund', 'delayed', 'statement', 'payment'],
    ai_reason: 'Unsettled financial refund requires urgent payment verification.',
    days: 2,
  },
  {
    reference_id: 'FIQ-DEMO-1026',
    customer_name: 'Owen Wright',
    email: 'owen.wright@example.com',
    title: 'Checkout coupon code applied inconsistent discount',
    description:
      'The quarterly promo banner promised 15 percent off, yet the cart summary deducted a different amount until I refreshed the browser.',
    rating: 3,
    category: null,
    priority: null,
    sentiment: null,
    status: 'Pending Analysis',
    analysis_status: 'Failed',
    analysis_attempts: 2,
    analysis_error: 'Simulated transient AI timeout during ingestion (retry available).',
    days: 1,
  },
  {
    reference_id: 'FIQ-DEMO-1027',
    customer_name: 'Elena Petrov',
    email: 'elena.petrov@example.com',
    title: 'Unable to invite new viewer role to workspace',
    description:
      'Whenever I enter a teammate email address and click send invite, the confirmation toast never shows and the member list stays empty.',
    rating: 2,
    category: null,
    priority: null,
    sentiment: null,
    status: 'Pending Analysis',
    analysis_status: 'Failed',
    analysis_attempts: 1,
    analysis_error: 'AI provider was temporarily unavailable (retry available).',
    days: 3,
  },
  {
    reference_id: 'FIQ-DEMO-1028',
    customer_name: 'David Kimani',
    email: 'david.kimani@example.com',
    title: 'Great onboarding docs and predictable pricing',
    description:
      'Everything matched the published pricing page and our engineering team wired the API client cleanly on day one. Really appreciate the clear documentation.',
    rating: 5,
    category: 'General Feedback',
    priority: 'Low',
    sentiment: 'Positive',
    status: 'Resolved',
    ai_summary: 'Customer praised transparent pricing and straightforward API documentation.',
    ai_suggested_action: 'Share praise with developer relations and documentation team.',
    ai_keywords: ['documentation', 'pricing', 'onboarding', 'great'],
    ai_reason: 'Positive feedback with no issue reported.',
    days: 63,
  },
];

export async function seedDemoFeedback({ force = false } = {}) {
  const existingDemo = await Feedback.countDocuments({ is_demo: true });
  if (existingDemo > 0 && !force) {
    return { inserted: 0, skipped: existingDemo };
  }

  let inserted = 0;
  for (const item of DEMO_RECORDS) {
    const createdAt = daysAgo(item.days, 9 + (inserted % 9));
    const updatedAt =
      item.status === 'Resolved' || item.status === 'In Progress'
        ? new Date(createdAt.getTime() + 1000 * 60 * 60 * 14)
        : createdAt;

    const exists = await Feedback.findOne({ reference_id: item.reference_id });
    if (exists) continue;

    const isAnalyzed = item.status !== 'Pending Analysis';
    const history = [
      {
        previous_status: null,
        new_status: 'Pending Analysis',
        updated_by: 'System',
        updated_at: createdAt,
        note: 'Demo feedback received.',
      },
    ];

    if (isAnalyzed) {
      history.push({
        previous_status: 'Pending Analysis',
        new_status: 'Pending',
        updated_by: 'AI Engine',
        updated_at: new Date(createdAt.getTime() + 2500),
        note: 'Classification completed.',
      });
    }
    if (item.status === 'In Progress' || item.status === 'Resolved') {
      history.push({
        previous_status: 'Pending',
        new_status: 'In Progress',
        updated_by: 'admin@demo.local',
        updated_at: new Date(createdAt.getTime() + 1000 * 60 * 60 * 4),
        note: 'Assigned for investigation.',
      });
    }
    if (item.status === 'Resolved') {
      history.push({
        previous_status: 'In Progress',
        new_status: 'Resolved',
        updated_by: 'admin@demo.local',
        updated_at: updatedAt,
        note: 'Resolution confirmed.',
      });
    }
    if (item.status === 'Rejected') {
      history.push({
        previous_status: 'Pending',
        new_status: 'Rejected',
        updated_by: 'admin@demo.local',
        updated_at: updatedAt,
        note: 'Closed as non-feedback solicitation.',
      });
    }

    await Feedback.create({
      reference_id: item.reference_id,
      customer_name: item.customer_name,
      email: item.email,
      title: item.title,
      description: item.description,
      rating: item.rating,
      category: item.category,
      priority: item.priority,
      sentiment: item.sentiment,
      status: item.status,
      ai_summary: item.ai_summary || null,
      ai_suggested_action: item.ai_suggested_action || null,
      ai_keywords: item.ai_keywords || [],
      ai_reason: item.ai_reason || null,
      ai_provider: isAnalyzed ? 'mock' : 'mock',
      analysis_status: item.analysis_status || (isAnalyzed ? 'Completed' : 'Failed'),
      analysis_attempts: item.analysis_attempts || (isAnalyzed ? 1 : 0),
      analysis_error: item.analysis_error || null,
      analyzed_at: isAnalyzed ? new Date(createdAt.getTime() + 2500) : null,
      idempotency_key: `demo-${item.reference_id}-${crypto.randomBytes(2).toString('hex')}`,
      request_hash: computeRequestHash(item),
      status_history: history,
      admin_notes:
        item.priority === 'High' && item.status === 'In Progress'
          ? [
              {
                content: 'Demo note: escalated to on-call lead for verification.',
                created_by: 'admin@demo.local',
                created_at: new Date(createdAt.getTime() + 1000 * 60 * 60 * 5),
              },
            ]
          : [],
      resolved_at: item.status === 'Resolved' ? updatedAt : null,
      is_demo: true,
      created_at: createdAt,
      updated_at: updatedAt,
    });
    inserted += 1;
  }

  return { inserted, total: DEMO_RECORDS.length };
}

const isDirectRun =
  process.argv[1] && path.resolve(process.argv[1]) === fileURLToPath(import.meta.url);

if (isDirectRun) {
  (async () => {
    const config = getEnvConfig();
    if (process.env.NODE_ENV === 'production' && process.env.ALLOW_DEMO_SEED !== 'true') {
      throw new Error('Refusing to seed demo data in production without ALLOW_DEMO_SEED=true.');
    }
    await connectDatabase({
      mongodbUri: config.mongodbUri,
      allowInMemoryMongo: config.allowInMemoryMongo,
    });
    const result = await seedDemoFeedback({ force: process.argv.includes('--force') });
    console.log('Demo seed result:', result);
    await disconnectDatabase();
  })().catch((err) => {
    console.error('Demo seed failed:', err.message);
    process.exit(1);
  });
}
