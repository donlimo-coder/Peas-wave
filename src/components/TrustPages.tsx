import { useState } from 'react';
import { ArrowLeft, ChevronDown, Loader2 } from 'lucide-react';
import type { PlatformSettings, TrustPageSlug } from '../types/pesawave';
import { FAQ_ITEMS } from '../data/demoData';
import { DEFAULT_POCHI_NUMBER, DEFAULT_WHATSAPP_NUMBER, buildWhatsAppUrl } from '../utils/fintech';
import { WhatsAppLogo } from './WhatsAppSupportButton';

interface TrustPagesProps {
  activeSlug: TrustPageSlug;
  platformSettings: PlatformSettings;
  onChangeSlug: (slug: TrustPageSlug) => void;
  onBack: () => void;
  onOpenAuth: (mode: 'login' | 'register') => void;
}

const TRUST_NAV: Array<{ slug: TrustPageSlug; label: string }> = [
  { slug: 'about', label: 'About PESAWAVE' },
  { slug: 'how-it-works', label: 'How It Works' },
  { slug: 'payments', label: 'Payment Policy' },
  { slug: 'withdrawals', label: 'Withdrawal Policy' },
  { slug: 'terms', label: 'Terms & Conditions' },
  { slug: 'privacy', label: 'Privacy Policy' },
  { slug: 'faq', label: 'FAQ' },
  { slug: 'support', label: 'Support Centre' },
];

export function TrustPages({
  activeSlug,
  platformSettings,
  onChangeSlug,
  onBack,
  onOpenAuth,
}: TrustPagesProps) {
  const [openFaq, setOpenFaq] = useState<number | null>(0);

  // Support form
  const [supName, setSupName] = useState('');
  const [supEmail, setSupEmail] = useState('');
  const [supPhone, setSupPhone] = useState('');
  const [supTopic, setSupTopic] = useState('Account Assistance');
  const [supMessage, setSupMessage] = useState('');
  const [supError, setSupError] = useState<string | null>(null);
  const [supSuccess, setSupSuccess] = useState<string | null>(null);
  const [supLoading, setSupLoading] = useState(false);

  const handleSupportSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    setSupError(null);
    setSupSuccess(null);
    setSupLoading(true);
    try {
      const res = await fetch('/api/support', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          name: supName,
          email: supEmail,
          phone: supPhone,
          topic: supTopic,
          message: supMessage,
        }),
      });
      const body = (await res.json().catch(() => ({}))) as {
        message?: string;
        ticketId?: string;
        error?: string;
      };
      if (!res.ok) {
        setSupError(body.error || 'Could not submit inquiry.');
        return;
      }
      setSupSuccess(`${body.message} Reference: ${body.ticketId}`);
      setSupName('');
      setSupEmail('');
      setSupPhone('');
      setSupMessage('');
    } catch {
      setSupError('Network error. Please try again.');
    } finally {
      setSupLoading(false);
    }
  };

  return (
    <div className="min-h-screen bg-[#050B18] text-slate-100">
      <div className="border-b border-white/10 bg-[#0A1428]/90">
        <div className="mx-auto max-w-6xl px-4 py-6 sm:px-6 lg:px-8">
          <button
            type="button"
            onClick={onBack}
            className="inline-flex items-center gap-1.5 text-xs font-medium text-[#38BDF8] hover:text-white"
          >
            <ArrowLeft className="h-3.5 w-3.5" aria-hidden="true" />
            Back to Homepage
          </button>
          <h1 className="mt-3 font-display text-2xl sm:text-3xl font-bold tracking-tight text-white">
            Trust, Transparency &amp; Support
          </h1>
          <p className="mt-1 text-sm text-slate-400">
            Clear documentation on how tasks are funded, how approvals work, withdrawal limits, fees, and privacy protection.
          </p>

          <nav aria-label="Trust and policy sections" className="mt-5 flex flex-wrap gap-1.5">
            {TRUST_NAV.map((item) => (
              <button
                key={item.slug}
                type="button"
                onClick={() => onChangeSlug(item.slug)}
                className={`rounded-lg px-3 py-1.5 text-xs font-medium transition-colors whitespace-nowrap ${
                  activeSlug === item.slug
                    ? 'bg-[#2563EB] text-white'
                    : 'bg-white/[0.04] text-slate-300 hover:bg-white/[0.08] hover:text-white'
                }`}
              >
                {item.label}
              </button>
            ))}
          </nav>
        </div>
      </div>

      <main className="mx-auto max-w-4xl px-4 py-10 sm:px-6 lg:px-8 space-y-8">
        {activeSlug === 'about' && (
          <section className="pw-glass rounded-2xl p-7 space-y-4 text-sm leading-relaxed text-slate-300">
            <h2 className="font-display text-2xl font-bold text-white">About PESAWAVE</h2>
            <p>
              PESAWAVE is an African micro-task marketplace built initially for Kenya, designed to connect verified digital workers with legitimate AI training, data annotation, mapping, usability testing, research and survey assignments.
            </p>
            <p>
              Our brand promise — <em>&ldquo;Your Digital Work. Your Money. Your Wave.&rdquo;</em> — commits to transparent task instructions, clear KES payout terms stated upfront, and zero disguised withdrawal fees.
            </p>
            <p className="text-xs text-slate-400 border-t border-white/10 pt-4">
              PESAWAVE publishes transparent task budgets, upfront withdrawal schedules, and verified account controls. We never collect or store M-Pesa PINs.
            </p>
          </section>
        )}

        {activeSlug === 'how-it-works' && (
          <section className="pw-glass rounded-2xl p-7 space-y-5">
            <h2 className="font-display text-2xl font-bold text-white">How Earnings &amp; Approvals Work</h2>
            <ol className="divide-y divide-white/10 text-sm text-slate-300">
              {[
                ['01. Open your account', 'Register with your name, email, phone number and country. Optional referral codes link directly to the referring member only once verified.'],
                ['02. Choose funded tasks', 'Every published opportunity displays its exact payout in KES, estimated completion time, difficulty, sponsor label and remaining slots before you commit.'],
                ['03. Submit verifiable evidence', 'Complete the task brief and submit clear notes or URLs. Rewards move into Pending Earnings while quality reviewers inspect your submission.'],
                ['04. Approved credits & payouts', 'Upon approval, the exact KES reward credits to your Available Balance on the server ledger. Rejections explain why and restore the task slot.'],
              ].map(([title, desc]) => (
                <li key={title} className="py-4">
                  <h3 className="font-display font-semibold text-white">{title}</h3>
                  <p className="mt-1 text-slate-300">{desc}</p>
                </li>
              ))}
            </ol>
            <button
              type="button"
              onClick={() => onOpenAuth('register')}
              className="rounded-lg bg-[#F0C954] px-5 py-2.5 text-xs font-bold text-[#050B18] hover:bg-[#e5be48]"
            >
              Open Your Account
            </button>
          </section>
        )}

        {activeSlug === 'payments' && (
          <section className="pw-glass rounded-2xl p-7 space-y-4 text-sm leading-relaxed text-slate-300">
            <h2 className="font-display text-2xl font-bold text-white">Payment Policy &amp; Task Funding</h2>
            <p>
              Tasks are only published when funded under a defined KES reward budget and finite slot count. Payouts are calculated server-side; member browsers cannot alter balances directly.
            </p>
            <p>
              If administrators enable an optional account activation fee (currently{' '}
              <strong className="text-white">
                {platformSettings.activationFeeEnabled
                  ? `KSh ${platformSettings.activationFeeKes}`
                  : 'Disabled'}
              </strong>
              ), it is disclosed clearly before registration completes, covers identity &amp; payment-number verification setup, and never guarantees future earnings.
            </p>
            <p>
              Official payment number:{' '}
              <strong className="font-mono text-[#F0C954]">
                {platformSettings.pochiLaBiasharaNumber || DEFAULT_POCHI_NUMBER}
              </strong>
              . Contact WhatsApp support{' '}
              <strong className="font-mono text-[#25D366]">
                {platformSettings.whatsappNumber || DEFAULT_WHATSAPP_NUMBER}
              </strong>{' '}
              after payment so our team can verify and activate your plan or deposit.
            </p>
          </section>
        )}

        {activeSlug === 'withdrawals' && (
          <section className="pw-glass rounded-2xl p-7 space-y-4 text-sm leading-relaxed text-slate-300">
            <h2 className="font-display text-2xl font-bold text-white">Withdrawal Policy &amp; Fee Schedule</h2>
            <p>
              Minimum withdrawal amount is{' '}
              <strong className="font-mono text-[#F0C954]">
                KSh {platformSettings.minWithdrawalKes}
              </strong>
              . Every withdrawal transitions transparently through <strong>Pending</strong>,{' '}
              <strong>Processing</strong>, and <strong>Successful</strong> (or{' '}
              <strong>Failed</strong> with automatic ledger refund). A payout is never marked successful until the authorized payment provider confirms settlement.
            </p>
            <div className="overflow-x-auto border border-white/10 rounded-xl">
              <table className="w-full text-left text-xs">
                <thead className="bg-white/5 text-slate-300">
                  <tr>
                    <th className="px-4 py-3 font-medium">Method / Tier</th>
                    <th className="px-4 py-3 font-medium">Estimated Fee</th>
                    <th className="px-4 py-3 font-medium">Typical Window</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-white/10">
                  <tr>
                    <td className="px-4 py-3 text-white">M-Pesa (KSh 50 – 100)</td>
                    <td className="px-4 py-3 font-mono text-[#F0C954]">KSh 0</td>
                    <td className="px-4 py-3 text-slate-400">Minutes after approval</td>
                  </tr>
                  <tr>
                    <td className="px-4 py-3 text-white">M-Pesa (KSh 101 – 2,500)</td>
                    <td className="px-4 py-3 font-mono text-white">KSh 11 – 25</td>
                    <td className="px-4 py-3 text-slate-400">Minutes after approval</td>
                  </tr>
                  <tr>
                    <td className="px-4 py-3 text-white">Airtel Money</td>
                    <td className="px-4 py-3 font-mono text-white">KSh {platformSettings.airtelFeeKes}</td>
                    <td className="px-4 py-3 text-slate-400">1 – 4 business hours</td>
                  </tr>
                  <tr>
                    <td className="px-4 py-3 text-white">Supported Bank Transfer</td>
                    <td className="px-4 py-3 font-mono text-white">KSh {platformSettings.bankTransferFeeKes}</td>
                    <td className="px-4 py-3 text-slate-400">1 – 2 business days</td>
                  </tr>
                </tbody>
              </table>
            </div>
          </section>
        )}

        {activeSlug === 'terms' && (
          <section className="pw-glass rounded-2xl p-7 space-y-4 text-sm leading-relaxed text-slate-300">
            <h2 className="font-display text-2xl font-bold text-white">Terms &amp; Conditions</h2>
            <p>
              Members agree to submit original, honest task work without automated bots, fake reviews, duplicate accounts, or fabricated location data. Accounts violating quality or anti-fraud guidelines may be suspended pending support review.
            </p>
            <p>
              Referral bonuses are credited exclusively when an invited member completes verification and achieves approval on their first eligible task.
            </p>
          </section>
        )}

        {activeSlug === 'privacy' && (
          <section className="pw-glass rounded-2xl p-7 space-y-4 text-sm leading-relaxed text-slate-300">
            <h2 className="font-display text-2xl font-bold text-white">Privacy Policy</h2>
            <p>
              PESAWAVE collects only the account, task-evidence, and payment-routing details necessary to administer micro-task payouts. Phone numbers displayed in public activity feeds are masked (e.g., <span className="font-mono">+25471•••678</span>) and appear only when the member explicitly opts in to public feed visibility.
            </p>
            <p>
              Passwords are stored using salted <span className="font-mono">scrypt</span> hashes. M-Pesa PINs are never collected, viewed, or stored by PESAWAVE.
            </p>
          </section>
        )}

        {activeSlug === 'faq' && (
          <section className="pw-glass rounded-2xl p-7">
            <h2 className="font-display text-2xl font-bold text-white">Frequently Asked Questions</h2>
            <div className="mt-5 divide-y divide-white/10">
              {FAQ_ITEMS.map((item, idx) => {
                const open = openFaq === idx;
                return (
                  <div key={item.q}>
                    <button
                      type="button"
                      onClick={() => setOpenFaq(open ? null : idx)}
                      aria-expanded={open}
                      className="flex w-full items-center justify-between gap-4 py-4 text-left"
                    >
                      <span className="font-display text-sm sm:text-base font-semibold text-white">
                        {item.q}
                      </span>
                      <ChevronDown
                        className={`h-4 w-4 shrink-0 text-slate-400 transition-transform ${
                          open ? 'rotate-180 text-[#F0C954]' : ''
                        }`}
                        aria-hidden="true"
                      />
                    </button>
                    {open && (
                      <p className="pb-4 text-sm leading-relaxed text-slate-300">{item.a}</p>
                    )}
                  </div>
                );
              })}
            </div>
          </section>
        )}

        {activeSlug === 'support' && (
          <section className="grid grid-cols-1 gap-6 md:grid-cols-12">
            <div className="pw-glass rounded-2xl p-6 md:col-span-5 space-y-4 text-sm">
              <h2 className="font-display text-xl font-bold text-white">Support Centre</h2>
              <p className="text-slate-300 leading-relaxed">
                Reach us for account assistance, withdrawal inquiries, task-related complaints, or problem reports.
              </p>
              <dl className="space-y-3 pt-3 border-t border-white/10 text-xs">
                <div>
                  <dt className="text-slate-400">Support Email</dt>
                  <dd className="mt-0.5 font-medium text-white">{platformSettings.supportEmail}</dd>
                </div>
                <div>
                  <dt className="text-slate-400">Payment Number</dt>
                  <dd className="mt-0.5 font-mono font-bold text-[#F0C954]">
                    {platformSettings.pochiLaBiasharaNumber || DEFAULT_POCHI_NUMBER}
                  </dd>
                </div>
                <div>
                  <dt className="text-slate-400">WhatsApp Desk</dt>
                  <dd className="mt-0.5 font-medium text-white">
                    {(() => {
                      const waNum = platformSettings.whatsappNumber || DEFAULT_WHATSAPP_NUMBER;
                      const waHref = buildWhatsAppUrl(
                        waNum,
                        'Hello PESAWAVE Support, I need assistance with my payment.'
                      );
                      return waHref ? (
                        <a
                          href={waHref}
                          target="_blank"
                          rel="noopener noreferrer"
                          className="inline-flex items-center gap-1.5 font-mono font-semibold text-[#25D366] hover:underline"
                        >
                          <WhatsAppLogo className="h-3.5 w-3.5" />
                          {waNum}
                        </a>
                      ) : (
                        waNum
                      );
                    })()}
                  </dd>
                </div>
                <div>
                  <dt className="text-slate-400">Operating Region</dt>
                  <dd className="mt-0.5 font-medium text-white">Nairobi, Kenya (EAT)</dd>
                </div>
              </dl>
            </div>

            <form
              onSubmit={handleSupportSubmit}
              className="pw-glass rounded-2xl p-6 md:col-span-7 space-y-4"
              noValidate
            >
              <div className="grid grid-cols-1 gap-4 sm:grid-cols-2">
                <div>
                  <label htmlFor="tp-name" className="block text-xs font-medium text-slate-300">
                    Full Name
                  </label>
                  <input
                    id="tp-name"
                    type="text"
                    value={supName}
                    onChange={(e) => setSupName(e.target.value)}
                    placeholder="e.g. Samuel Otieno"
                    className="mt-1 w-full rounded-lg border border-slate-700 bg-[#050B18] px-3 py-2.5 text-sm text-white focus:border-[#38BDF8] focus:outline-none"
                  />
                </div>
                <div>
                  <label htmlFor="tp-email" className="block text-xs font-medium text-slate-300">
                    Email Address
                  </label>
                  <input
                    id="tp-email"
                    type="email"
                    value={supEmail}
                    onChange={(e) => setSupEmail(e.target.value)}
                    placeholder="you@example.co.ke"
                    className="mt-1 w-full rounded-lg border border-slate-700 bg-[#050B18] px-3 py-2.5 text-sm text-white focus:border-[#38BDF8] focus:outline-none"
                  />
                </div>
              </div>
              <div className="grid grid-cols-1 gap-4 sm:grid-cols-2">
                <div>
                  <label htmlFor="tp-phone" className="block text-xs font-medium text-slate-300">
                    Phone <span className="font-normal text-slate-500">(optional)</span>
                  </label>
                  <input
                    id="tp-phone"
                    type="tel"
                    value={supPhone}
                    onChange={(e) => setSupPhone(e.target.value)}
                    placeholder="0712345678"
                    className="mt-1 w-full rounded-lg border border-slate-700 bg-[#050B18] px-3 py-2.5 font-mono text-sm text-white focus:border-[#38BDF8] focus:outline-none"
                  />
                </div>
                <div>
                  <label htmlFor="tp-topic" className="block text-xs font-medium text-slate-300">
                    Topic
                  </label>
                  <select
                    id="tp-topic"
                    value={supTopic}
                    onChange={(e) => setSupTopic(e.target.value)}
                    className="mt-1 w-full rounded-lg border border-slate-700 bg-[#050B18] px-3 py-2.5 text-sm text-white focus:border-[#38BDF8] focus:outline-none"
                  >
                    <option>Account Assistance</option>
                    <option>Withdrawal Assistance</option>
                    <option>Task Complaint</option>
                    <option>Report a Problem</option>
                    <option>Paystack Setup</option>
                  </select>
                </div>
              </div>
              <div>
                <label htmlFor="tp-msg" className="block text-xs font-medium text-slate-300">
                  Message
                </label>
                <textarea
                  id="tp-msg"
                  rows={4}
                  value={supMessage}
                  onChange={(e) => setSupMessage(e.target.value)}
                  placeholder="Describe your issue or reference number..."
                  className="mt-1 w-full rounded-lg border border-slate-700 bg-[#050B18] px-3 py-2.5 text-sm text-white focus:border-[#38BDF8] focus:outline-none"
                />
              </div>
              {supError && (
                <p role="alert" className="text-xs font-medium text-red-400">
                  {supError}
                </p>
              )}
              {supSuccess && (
                <p role="status" className="rounded-lg border border-emerald-500/40 bg-emerald-500/10 px-3.5 py-2.5 text-xs text-emerald-200">
                  {supSuccess}
                </p>
              )}
              <button
                type="submit"
                disabled={supLoading}
                className="inline-flex items-center gap-2 rounded-lg bg-[#2563EB] px-6 py-2.5 text-xs font-semibold text-white hover:bg-[#1D4ED8] disabled:opacity-60"
              >
                {supLoading && <Loader2 className="h-4 w-4 animate-spin" aria-hidden="true" />}
                Submit Support Ticket
              </button>
            </form>
          </section>
        )}
      </main>
    </div>
  );
}
