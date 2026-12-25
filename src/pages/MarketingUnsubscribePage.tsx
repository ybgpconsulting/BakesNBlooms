import React, { useState } from 'react';
import { Link } from 'react-router-dom';
import { ArrowLeft, BellOff, CheckCircle2, MessageSquare } from 'lucide-react';
import { Breadcrumbs } from '../components/common/Breadcrumbs';
import { SEO } from '../components/common/SEO';
import { getProductionUrl } from '../utils/seo';

export const MarketingUnsubscribePage: React.FC = () => {
  const [contactValue, setContactValue] = useState('');
  const [channel, setChannel] = useState<'all' | 'whatsapp' | 'email'>('all');
  const [reason, setReason] = useState('Frequency too high');
  const [idempotencyKey, setIdempotencyKey] = useState(() => crypto.randomUUID());
  const [isSubmitting, setIsSubmitting] = useState(false);
  const [isSuccess, setIsSuccess] = useState(false);
  const [errorMessage, setErrorMessage] = useState<string | null>(null);
  const channelOptions = [
    { id: 'all', label: 'All Marketing' },
    { id: 'whatsapp', label: 'WhatsApp Only' },
    { id: 'email', label: 'Email Only' },
  ] as const;

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    setErrorMessage(null);

    const trimmed = contactValue.trim();
    if (!trimmed) {
      setErrorMessage('Please enter the mobile number or email address you wish to unsubscribe.');
      return;
    }

    setIsSubmitting(true);
    try {
      const response = await fetch('/api/marketing/unsubscribe', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          idempotencyKey,
          contactValue: trimmed,
          channel,
          reason,
        }),
      });
      const data = (await response.json().catch(() => null)) as { success?: boolean; error?: string } | null;
      if (response.ok && data?.success) {
        setIsSuccess(true);
      } else {
        setErrorMessage(data?.error || 'We could not record your request. Please try again.');
      }
    } catch {
      setErrorMessage('We could not connect to record your request. Please try again.');
    } finally {
      setIsSubmitting(false);
    }
  };
  const schema = {
    '@context': 'https://schema.org',
    '@type': 'WebPage',
    name: 'Unsubscribe from Marketing | Bakes N Blooms Jagat Farm, Greater Noida',
    description: 'Opt out and manage your marketing communication preferences for Bakes N Blooms.',
    url: getProductionUrl('/unsubscribe'),
  };

  return (
    <div className="min-h-screen text-[#2E1A16] py-12 sm:py-20">
      <SEO
        title="Unsubscribe from Marketing | Bakes N Blooms"
        description="Opt out of promotional WhatsApp messages, emails, and SMS updates from Bakes N Blooms."
        canonical="/unsubscribe"
        schema={schema}
        noindex={true}
      />

      <div className="max-w-2xl mx-auto px-4 sm:px-6 lg:px-8">
        <Breadcrumbs items={[{ label: 'Marketing Unsubscribe' }]} />

        <div className="bg-white rounded-3xl border border-[#E7DACB] shadow-xs p-6 sm:p-12">
          <div className="mb-8 pb-6 border-b border-[#E7DACB]">
            <div className="inline-flex items-center gap-2 px-3.5 py-1.5 rounded-full bg-[#F8F1E9] text-[#2E1A16] border border-[#E7DACB] text-[11px] font-bold uppercase tracking-[0.2em] mb-4">
              <BellOff className="w-3.5 h-3.5 text-[#B83A52]" />
              <span>Communication Preferences</span>
            </div>
            <h1 className="font-serif text-[2.6rem] sm:text-[3.4rem] text-[#2E1A16] leading-[0.92]">
              Manage Marketing Opt-Out
            </h1>
            <p className="text-sm sm:text-base text-[#6E5A52] mt-2 leading-relaxed">
              Submit this form to record an opt-out request. This website cannot immediately update independent email or messaging systems. For WhatsApp promotions, reply STOP to the sender as well.
            </p>
          </div>

          {isSuccess ? (
            <div className="bg-[#F8F1E9] border border-[#E7DACB] rounded-2xl p-6 sm:p-8 text-center space-y-4">
              <div className="w-12 h-12 bg-[#b83a52] text-white rounded-full flex items-center justify-center mx-auto">
                <CheckCircle2 className="w-6 h-6" />
              </div>
              <h2 className="font-serif text-2xl font-bold text-[#2E1A16]">Your Request Has Been Recorded</h2>
              <p className="text-sm text-[#6E5A52] max-w-md mx-auto">
                This website has recorded your request for{' '}
                <strong className="text-[#2E1A16]">
                  {channelOptions.find((option) => option.id === channel)?.label}
                </strong>{' '}
                for <strong className="text-[#2E1A16]">{contactValue}</strong>. This form does not update independent email or messaging systems. Use the relevant sender's unsubscribe or STOP controls to change preferences there.
              </p>
              <div className="pt-4 flex justify-center">
                <Link
                  to="/"
                  className="px-6 py-2.5 rounded-full bg-[#2E1A16] text-white text-xs font-serif font-bold tracking-wide hover:bg-[#1f1310]"
                >
                  Return to Storefront
                </Link>
              </div>
            </div>
          ) : (
            <form onSubmit={handleSubmit} className="space-y-6">
              {errorMessage && (
                <div className="p-4 bg-rose-50 border border-rose-200 text-rose-700 text-xs rounded-xl">
                  {errorMessage}
                </div>
              )}

              {/* Mobile / Email Input */}
              <div>
                <label htmlFor="contact-value" className="block text-xs font-bold text-[#6E5A52] uppercase tracking-[0.14em] mb-1.5">
                  Mobile Number or Email Address *
                </label>
                <input
                  id="contact-value"
                  type="text"
                  required
                  placeholder="e.g. 9999101013 or name@example.com"
                  value={contactValue}
                  onChange={(e) => {
                    setContactValue(e.target.value);
                    setIdempotencyKey(crypto.randomUUID());
                  }}
                  className="w-full px-4 py-2.5 bg-[#F8F1E9] border border-[#E7DACB] text-[#2E1A16] rounded-xl text-sm focus:border-[#2E1A16] focus:outline-none"
                />
              </div>

              {/* Channel Selection */}
              <div>
                <p id="unsubscribe-channels-label" className="block text-xs font-bold text-[#6E5A52] uppercase tracking-[0.14em] mb-2">
                  Channels to Opt Out From
                </p>
                <div role="group" aria-labelledby="unsubscribe-channels-label" className="grid grid-cols-3 gap-2.5">
                  {channelOptions.map((item) => (
                    <button
                      key={item.id}
                      type="button"
                      onClick={() => {
                        setChannel(item.id);
                        setIdempotencyKey(crypto.randomUUID());
                      }}
                      className={`py-2 px-3 rounded-xl border text-xs font-medium transition-all cursor-pointer text-center ${
                        channel === item.id
                          ? 'border-[#2E1A16] bg-[#2E1A16] text-white shadow-xs'
                          : 'border-[#E7DACB] bg-[#F8F1E9] text-[#6E5A52] hover:border-[#2E1A16]'
                      }`}
                    >
                      {item.label}
                    </button>
                  ))}
                </div>
              </div>

              {/* Optional Reason */}
              <div>
                <label htmlFor="optout-reason" className="block text-xs font-bold text-[#6E5A52] uppercase tracking-[0.14em] mb-1.5">
                  Reason for Unsubscribing (Optional)
                </label>
                <select
                  id="optout-reason"
                  value={reason}
                  onChange={(e) => {
                    setReason(e.target.value);
                    setIdempotencyKey(crypto.randomUUID());
                  }}
                  className="w-full px-4 py-2.5 bg-[#F8F1E9] border border-[#E7DACB] text-[#2E1A16] rounded-xl text-sm focus:border-[#2E1A16] focus:outline-none cursor-pointer"
                >
                  <option value="Frequency too high">Messages are sent too frequently</option>
                  <option value="No longer in delivery radius">I relocated outside the Noida delivery area</option>
                  <option value="Did not sign up">I did not intend to receive promotions</option>
                  <option value="Prefer ordering as needed">I prefer to check the catalogue directly</option>
                  <option value="Other">Other reason</option>
                </select>
              </div>

              {/* Quick WhatsApp Tip */}
              <div className="p-3.5 rounded-2xl bg-[#F8F1E9] border border-[#E7DACB] text-xs text-[#6E5A52] flex items-start gap-2.5">
                <MessageSquare className="w-4 h-4 text-[#b83a52] shrink-0 mt-0.5" />
                <span>
                  <strong>Tip:</strong> You can also immediately stop promotional WhatsApp messages at any time by replying with the single word <strong className="text-[#2E1A16]">STOP</strong> to our official store number.
                </span>
              </div>

              <button
                type="submit"
                disabled={isSubmitting}
                className="w-full py-3.5 px-6 rounded-full bg-[#2E1A16] hover:bg-[#1f1310] text-white text-xs font-serif font-bold tracking-wider transition-colors disabled:opacity-50 cursor-pointer shadow-sm"
              >
                {isSubmitting ? 'Processing Unsubscribe...' : 'Unsubscribe from Marketing'}
              </button>
            </form>
          )}

          <div className="mt-8 pt-6 border-t border-[#E7DACB] text-xs text-[#6E5A52] flex items-center justify-between">
            <Link to="/" className="hover:text-[#2E1A16] flex items-center gap-1 font-medium">
              <ArrowLeft className="w-3.5 h-3.5" />
              <span>Back to Storefront</span>
            </Link>
            <Link to="/privacy-policy" className="hover:text-[#2E1A16] hover:underline">
              Privacy Policy
            </Link>
          </div>
        </div>
      </div>
    </div>
  );
};
