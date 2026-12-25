import React, { useState } from 'react';
import { Link } from 'react-router-dom';
import { ArrowLeft, CheckCircle2, Clock, FileText, ShieldCheck, Trash2, UserCheck } from 'lucide-react';
import { Breadcrumbs } from '../components/common/Breadcrumbs';
import { SEO } from '../components/common/SEO';
import { getProductionUrl } from '../utils/seo';

export const PrivacyDataRequestPage: React.FC = () => {
  const [requestType, setRequestType] = useState<'access' | 'deletion' | 'rectification'>('access');
  const [fullName, setFullName] = useState('');
  const [mobileNumber, setMobileNumber] = useState('');
  const [emailAddress, setEmailAddress] = useState('');
  const [details, setDetails] = useState('');
  const [idempotencyKey, setIdempotencyKey] = useState(() => crypto.randomUUID());
  const [isSubmitting, setIsSubmitting] = useState(false);
  const [submittedReference, setSubmittedReference] = useState<string | null>(null);
  const [errorMessage, setErrorMessage] = useState<string | null>(null);

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    setErrorMessage(null);

    const cleanMobile = mobileNumber.replace(/[^0-9]/g, '');
    if (!cleanMobile && !emailAddress.trim()) {
      setErrorMessage('Please provide either your 10-digit mobile number or email address for verification.');
      return;
    }

    setIsSubmitting(true);
    try {
      const response = await fetch('/api/privacy/data-request', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          idempotencyKey,
          requestType,
          customerName: fullName.trim(),
          contactInfo: cleanMobile || emailAddress.trim(),
          details: details.trim(),
        }),
      });

      const data = (await response.json().catch(() => null)) as {
        success?: boolean;
        requestId?: string;
        error?: string;
      } | null;
      if (response.ok && data?.success && data.requestId) {
        setSubmittedReference(data.requestId);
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
    name: 'Customer Data Access & Deletion Requests | Bakes N Blooms Jagat Farm, Greater Noida',
    description: 'Submit customer data access, correction, or deletion requests in accordance with Indian data protection regulations.',
    url: getProductionUrl('/data-request'),
  };

  return (
    <div className="min-h-screen text-[#2E1A16] py-12 sm:py-20">
      <SEO
        title="Customer Data Access & Deletion Requests | Bakes N Blooms"
        description="Submit data access, rectification, or deletion requests for personal information held by Bakes N Blooms."
        canonical="/data-request"
        schema={schema}
        noindex={true}
      />

      <div className="max-w-3xl mx-auto px-4 sm:px-6 lg:px-8">
        <Breadcrumbs items={[{ label: 'Data Privacy Request' }]} />

        <div className="bg-white rounded-3xl border border-[#E7DACB] shadow-xs p-6 sm:p-12">
          <div className="mb-8 pb-6 border-b border-[#E7DACB]">
            <div className="inline-flex items-center gap-2 px-3.5 py-1.5 rounded-full bg-[#F8F1E9] text-[#2E1A16] border border-[#E7DACB] text-[11px] font-bold uppercase tracking-[0.2em] mb-4">
              <ShieldCheck className="w-3.5 h-3.5 text-[#B83A52]" />
              <span>Data Rights &amp; Privacy</span>
            </div>
            <h1 className="font-serif text-[2.6rem] sm:text-[3.4rem] text-[#2E1A16] leading-[0.92]">
              Customer Data Access &amp; Deletion
            </h1>
            <p className="text-sm sm:text-base text-[#6E5A52] mt-2 leading-relaxed">
              We respect your right to control your personal information. Under the Digital Personal Data Protection Act (DPDP) and our privacy standards, you can request an export, update, or permanent deletion of your data.
            </p>
          </div>

          {submittedReference ? (
            <div className="bg-[#F8F1E9] border border-[#E7DACB] rounded-2xl p-6 sm:p-8 text-center space-y-4">
              <div className="w-12 h-12 bg-[#b83a52] text-white rounded-full flex items-center justify-center mx-auto">
                <CheckCircle2 className="w-6 h-6" />
              </div>
              <h2 className="font-serif text-2xl font-bold text-[#2E1A16]">Request Successfully Logged</h2>
              <p className="text-sm text-[#6E5A52] max-w-lg mx-auto">
                Your data request reference code is{' '}
                <strong className="text-[#2E1A16] font-mono text-base">{submittedReference}</strong>.
                The request is pending review. The store may contact you to verify your identity; submitting this form does not mean the requested action has been completed.
              </p>
              <div className="pt-4 flex flex-wrap justify-center gap-3">
                <Link
                  to="/"
                  className="px-6 py-2.5 rounded-full bg-[#2E1A16] text-white text-xs font-serif font-bold tracking-wide hover:bg-[#1f1310]"
                >
                  Return to Storefront
                </Link>
                <Link
                  to="/privacy-policy"
                  className="px-6 py-2.5 rounded-full bg-white border border-[#E7DACB] text-xs font-semibold text-[#2E1A16] hover:bg-[#F8F1E9]"
                >
                  View Privacy Policy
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

              {/* Request Type Selection */}
              <div>
                <p id="privacy-request-type-label" className="block text-xs font-bold text-[#6E5A52] uppercase tracking-[0.14em] mb-2.5">
                  Type of Privacy Request *
                </p>
                <div role="group" aria-labelledby="privacy-request-type-label" className="grid grid-cols-1 sm:grid-cols-3 gap-3">
                  <button
                    type="button"
                    onClick={() => {
                      setRequestType('access');
                      setIdempotencyKey(crypto.randomUUID());
                    }}
                    className={`p-3.5 rounded-2xl border text-left transition-all flex flex-col gap-1 cursor-pointer ${
                      requestType === 'access'
                        ? 'border-[#2E1A16] bg-[#F8F1E9] shadow-xs'
                        : 'border-[#E7DACB] hover:border-[#6E5A52]'
                    }`}
                  >
                    <div className="flex items-center gap-2 font-semibold text-xs text-[#2E1A16]">
                      <FileText className="w-4 h-4 text-[#B83A52]" />
                      <span>Data Access / Export</span>
                    </div>
                    <span className="text-[11px] text-[#6E5A52]">
                      Request a copy of your stored order &amp; address records.
                    </span>
                  </button>

                  <button
                    type="button"
                    onClick={() => {
                      setRequestType('deletion');
                      setIdempotencyKey(crypto.randomUUID());
                    }}
                    className={`p-3.5 rounded-2xl border text-left transition-all flex flex-col gap-1 cursor-pointer ${
                      requestType === 'deletion'
                        ? 'border-[#2E1A16] bg-[#F8F1E9] shadow-xs'
                        : 'border-[#E7DACB] hover:border-[#6E5A52]'
                    }`}
                  >
                    <div className="flex items-center gap-2 font-semibold text-xs text-[#2E1A16]">
                      <Trash2 className="w-4 h-4 text-rose-600" />
                      <span>Data Deletion</span>
                    </div>
                    <span className="text-[11px] text-[#6E5A52]">
                      Erase your personal contact &amp; address history.
                    </span>
                  </button>

                  <button
                    type="button"
                    onClick={() => {
                      setRequestType('rectification');
                      setIdempotencyKey(crypto.randomUUID());
                    }}
                    className={`p-3.5 rounded-2xl border text-left transition-all flex flex-col gap-1 cursor-pointer ${
                      requestType === 'rectification'
                        ? 'border-[#2E1A16] bg-[#F8F1E9] shadow-xs'
                        : 'border-[#E7DACB] hover:border-[#6E5A52]'
                    }`}
                  >
                    <div className="flex items-center gap-2 font-semibold text-xs text-[#2E1A16]">
                      <UserCheck className="w-4 h-4 text-[#b83a52]" />
                      <span>Correction / Update</span>
                    </div>
                    <span className="text-[11px] text-[#6E5A52]">
                      Update inaccurate name, phone or delivery address.
                    </span>
                  </button>
                </div>
              </div>

              {/* Full Name */}
              <div>
                <label htmlFor="full-name" className="block text-xs font-bold text-[#6E5A52] uppercase tracking-[0.14em] mb-1.5">
                  Full Name *
                </label>
                <input
                  id="full-name"
                  type="text"
                  required
                  placeholder="e.g. Rahul Sharma"
                  value={fullName}
                  onChange={(e) => {
                    setFullName(e.target.value);
                    setIdempotencyKey(crypto.randomUUID());
                  }}
                  className="w-full px-4 py-2.5 bg-[#F8F1E9] border border-[#E7DACB] text-[#2E1A16] rounded-xl text-sm focus:border-[#2E1A16] focus:outline-none"
                />
              </div>

              {/* Mobile Number & Email */}
              <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
                <div>
                  <label htmlFor="mobile-number" className="block text-xs font-bold text-[#6E5A52] uppercase tracking-[0.14em] mb-1.5">
                    Mobile Number (Used for Orders)
                  </label>
                  <input
                    id="mobile-number"
                    type="tel"
                    placeholder="e.g. 9999101013"
                    value={mobileNumber}
                    onChange={(e) => {
                      setMobileNumber(e.target.value);
                      setIdempotencyKey(crypto.randomUUID());
                    }}
                    className="w-full px-4 py-2.5 bg-[#F8F1E9] border border-[#E7DACB] text-[#2E1A16] rounded-xl text-sm focus:border-[#2E1A16] focus:outline-none"
                  />
                </div>

                <div>
                  <label htmlFor="email-address" className="block text-xs font-bold text-[#6E5A52] uppercase tracking-[0.14em] mb-1.5">
                    Email Address
                  </label>
                  <input
                    id="email-address"
                    type="email"
                    placeholder="e.g. yourname@example.com"
                    value={emailAddress}
                    onChange={(e) => {
                      setEmailAddress(e.target.value);
                      setIdempotencyKey(crypto.randomUUID());
                    }}
                    className="w-full px-4 py-2.5 bg-[#F8F1E9] border border-[#E7DACB] text-[#2E1A16] rounded-xl text-sm focus:border-[#2E1A16] focus:outline-none"
                  />
                </div>
              </div>

              {/* Request Specific Details */}
              <div>
                <label htmlFor="request-details" className="block text-xs font-bold text-[#6E5A52] uppercase tracking-[0.14em] mb-1.5">
                  Details / Specific Records to Access or Delete
                </label>
                <textarea
                  id="request-details"
                  rows={3}
                  placeholder="e.g. Please erase my past delivery addresses and delete my contact details from your promotional registry."
                  value={details}
                  onChange={(e) => {
                    setDetails(e.target.value);
                    setIdempotencyKey(crypto.randomUUID());
                  }}
                  className="w-full px-4 py-2.5 bg-[#F8F1E9] border border-[#E7DACB] text-[#2E1A16] rounded-xl text-sm focus:border-[#2E1A16] focus:outline-none"
                />
              </div>

              {/* Legal Notice */}
              <div className="p-4 rounded-2xl bg-[#F8F1E9] border border-[#E7DACB] text-xs text-[#6E5A52] space-y-1.5">
                <div className="flex items-center gap-1.5 font-semibold text-[#2E1A16]">
                  <Clock className="w-3.5 h-3.5 text-[#B83A52]" />
                  <span>Review &amp; Statutory Retention</span>
                </div>
                <p>
                  Requests are recorded for review and may require identity verification. Some records may need to be retained where required by applicable law; submission alone does not confirm completion of an access, correction, or deletion request.
                </p>
              </div>

              <button
                type="submit"
                disabled={isSubmitting}
                className="w-full py-3.5 px-6 rounded-full bg-[#2E1A16] hover:bg-[#1f1310] text-white text-xs font-serif font-bold tracking-wider transition-colors disabled:opacity-50 cursor-pointer shadow-sm"
              >
                {isSubmitting ? 'Submitting Request...' : 'Submit Privacy Request'}
              </button>
            </form>
          )}

          <div className="mt-10 pt-6 border-t border-[#E7DACB] flex flex-wrap items-center justify-between gap-3 text-xs text-[#6E5A52]">
            <Link to="/privacy-policy" className="hover:text-[#2E1A16] flex items-center gap-1 font-medium">
              <ArrowLeft className="w-3.5 h-3.5" />
              <span>Back to Privacy Policy</span>
            </Link>
            <span>
              Questions about a request? <Link to="/contact" className="font-semibold text-[#2E1A16] underline">Contact the store</Link>.
            </span>
          </div>
        </div>
      </div>
    </div>
  );
};
