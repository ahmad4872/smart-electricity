import React, { useState } from 'react';
import { CheckCircle2, Mail, MapPin, Phone, Send } from 'lucide-react';
import { PublicLayout } from '../../components/Layout';
import { useAuth } from '../../context/AuthContext';
import { submitContactInquiry } from '../../services/firestoreService';
import { validateEmail, validateFullName, validatePhone } from '../../lib/validation';

const FEEDER_TOPICS = [
  'MEPCO 11kV Feeder Tariff',
  'Three-Phase Commercial Meter',
  'Residential Slab Verification',
  'Net Metering & Solar Export',
];

export const ContactPage: React.FC = () => {
  const { settings } = useAuth();
  const [fullName, setFullName] = useState('');
  const [email, setEmail] = useState('');
  const [phone, setPhone] = useState('');
  const [feederTopic, setFeederTopic] = useState(FEEDER_TOPICS[0]);
  const [subject, setSubject] = useState('');
  const [message, setMessage] = useState('');
  const [submitting, setSubmitting] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [submittedId, setSubmittedId] = useState<string | null>(null);

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    setError(null);

    const nameErr = validateFullName(fullName);
    if (nameErr) return setError(nameErr);

    const emailErr = validateEmail(email);
    if (emailErr) return setError(emailErr);

    const phoneErr = validatePhone(phone);
    if (phoneErr) return setError(phoneErr);

    if (subject.trim().length < 3) {
      return setError('Subject must be at least 3 characters.');
    }
    if (message.trim().length < 10) {
      return setError('Please enter at least 10 characters describing your inquiry.');
    }

    setSubmitting(true);
    try {
      const id = await submitContactInquiry({
        fullName,
        email,
        phone,
        feederTopic,
        subject,
        message,
      });
      setSubmittedId(id);
      setFullName('');
      setEmail('');
      setPhone('');
      setSubject('');
      setMessage('');
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Unable to send inquiry right now.');
    } finally {
      setSubmitting(false);
    }
  };

  return (
    <PublicLayout>
      <section className="bg-white border-b border-slate-200 py-12">
        <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8">
          <p className="text-xs font-semibold text-emerald-700 mb-2">
            Consumer Desk · {settings.feederRegion}
          </p>
          <h1 className="text-3xl sm:text-4xl font-bold text-slate-900">
            Feeder Support &amp; Tariff Inquiry Desk
          </h1>
          <p className="text-base text-slate-600 mt-2 max-w-2xl">
            Reach out for Residential or Commercial PKR tariff clarifications, meter category
            guidance, or Sahiwal feeder support.
          </p>
        </div>
      </section>

      <section className="py-12 max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 grid grid-cols-1 lg:grid-cols-12 gap-8">
        {/* Office & Helpline Details */}
        <div className="lg:col-span-5 space-y-6">
          <div className="bg-slate-900 text-white rounded-xl p-6 sm:p-8 space-y-6">
            <div>
              <h2 className="text-lg font-bold">Regional Support Channels</h2>
              <p className="text-xs text-slate-400 mt-1">
                Synchronized live from global administrator settings
              </p>
            </div>

            <div className="flex items-start gap-3.5">
              <Phone className="w-5 h-5 text-emerald-400 shrink-0 mt-0.5" />
              <div>
                <p className="text-xs text-slate-400">Customer Helpline</p>
                <p className="text-base font-mono font-semibold tabular-nums mt-0.5">
                  {settings.customerHelpline}
                </p>
              </div>
            </div>

            <div className="flex items-start gap-3.5">
              <Mail className="w-5 h-5 text-emerald-400 shrink-0 mt-0.5" />
              <div>
                <p className="text-xs text-slate-400">Support Email</p>
                <p className="text-sm font-medium break-all mt-0.5">{settings.supportEmail}</p>
              </div>
            </div>

            <div className="flex items-start gap-3.5">
              <MapPin className="w-5 h-5 text-emerald-400 shrink-0 mt-0.5" />
              <div>
                <p className="text-xs text-slate-400">Operations Office Location</p>
                <p className="text-sm text-slate-200 leading-relaxed mt-0.5">
                  {settings.officeLocation}
                </p>
              </div>
            </div>
          </div>

          <div className="bg-white border border-slate-200 rounded-xl p-6">
            <h3 className="text-sm font-bold text-slate-900 mb-2">Office Timings (PKT)</h3>
            <p className="text-sm text-slate-600">
              Monday – Saturday · 09:00 AM to 05:00 PM PKT
            </p>
            <p className="text-xs text-slate-500 mt-2">
              All inquiries submitted here are logged directly to Firestore for administrator review.
            </p>
          </div>
        </div>

        {/* Contact Form */}
        <div className="lg:col-span-7 bg-white border border-slate-200 rounded-xl p-6 sm:p-8">
          <h2 className="text-xl font-bold text-slate-900 mb-1">Submit a Feeder Inquiry</h2>
          <p className="text-sm text-slate-600 mb-6">
            Select a feeder topic or type your custom inquiry below.
          </p>

          {submittedId && (
            <div className="mb-6 p-4 rounded-lg bg-emerald-50 border border-emerald-200 flex items-start gap-3">
              <CheckCircle2 className="w-5 h-5 text-emerald-600 shrink-0 mt-0.5" />
              <div className="text-sm text-emerald-900">
                <p className="font-semibold">Inquiry submitted successfully.</p>
                <p className="text-xs mt-1 font-mono">Reference ID: {submittedId}</p>
              </div>
            </div>
          )}

          {error && (
            <div className="mb-6 p-3.5 rounded-lg bg-red-50 border border-red-200 text-sm text-red-700">
              {error}
            </div>
          )}

          <form onSubmit={handleSubmit} className="space-y-5" noValidate>
            <div>
              <label className="block text-xs font-semibold text-slate-700 mb-2">
                Quick Feeder Topic
              </label>
              <div className="flex flex-wrap gap-2">
                {FEEDER_TOPICS.map((topic) => (
                  <button
                    key={topic}
                    type="button"
                    onClick={() => {
                      setFeederTopic(topic);
                      if (!subject) setSubject(`${topic} Inquiry`);
                    }}
                    className={`px-3 py-1.5 text-xs font-medium rounded-lg border transition-colors ${
                      feederTopic === topic
                        ? 'bg-slate-900 text-white border-slate-900'
                        : 'bg-slate-50 text-slate-700 border-slate-200 hover:bg-slate-100'
                    }`}
                  >
                    {topic}
                  </button>
                ))}
              </div>
            </div>

            <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
              <div>
                <label htmlFor="contact-name" className="block text-xs font-semibold text-slate-700 mb-1.5">
                  Full Name *
                </label>
                <input
                  id="contact-name"
                  type="text"
                  value={fullName}
                  onChange={(e) => setFullName(e.target.value)}
                  placeholder="Ahmad Abdullah"
                  className="w-full px-3.5 py-2.5 text-sm border border-slate-300 rounded-lg focus:outline-none focus:ring-2 focus:ring-emerald-600"
                />
              </div>
              <div>
                <label htmlFor="contact-phone" className="block text-xs font-semibold text-slate-700 mb-1.5">
                  Phone Number *
                </label>
                <input
                  id="contact-phone"
                  type="tel"
                  value={phone}
                  onChange={(e) => setPhone(e.target.value)}
                  placeholder="+92 300 6900118"
                  className="w-full px-3.5 py-2.5 text-sm border border-slate-300 rounded-lg focus:outline-none focus:ring-2 focus:ring-emerald-600"
                />
              </div>
            </div>

            <div>
              <label htmlFor="contact-email" className="block text-xs font-semibold text-slate-700 mb-1.5">
                Email Address *
              </label>
              <input
                id="contact-email"
                type="email"
                value={email}
                onChange={(e) => setEmail(e.target.value)}
                placeholder="ahmad.abdullah@example.pk"
                className="w-full px-3.5 py-2.5 text-sm border border-slate-300 rounded-lg focus:outline-none focus:ring-2 focus:ring-emerald-600"
              />
            </div>

            <div>
              <label htmlFor="contact-subject" className="block text-xs font-semibold text-slate-700 mb-1.5">
                Subject *
              </label>
              <input
                id="contact-subject"
                type="text"
                value={subject}
                onChange={(e) => setSubject(e.target.value)}
                placeholder="MEPCO 11kV Feeder Tariff Slab & Meter Inquiry"
                className="w-full px-3.5 py-2.5 text-sm border border-slate-300 rounded-lg focus:outline-none focus:ring-2 focus:ring-emerald-600"
              />
            </div>

            <div>
              <label htmlFor="contact-message" className="block text-xs font-semibold text-slate-700 mb-1.5">
                Message *
              </label>
              <textarea
                id="contact-message"
                rows={4}
                value={message}
                onChange={(e) => setMessage(e.target.value)}
                placeholder="Share your meter category (Residential or Commercial), estimated kWh load, or Sahiwal feeder query..."
                className="w-full px-3.5 py-2.5 text-sm border border-slate-300 rounded-lg focus:outline-none focus:ring-2 focus:ring-emerald-600"
              />
            </div>

            <button
              type="submit"
              disabled={submitting}
              className="inline-flex items-center gap-2 px-6 py-3 bg-emerald-600 text-white text-sm font-semibold rounded-lg hover:bg-emerald-700 disabled:opacity-60 transition-colors"
            >
              <Send className="w-4 h-4" />
              <span>{submitting ? 'Submitting Inquiry...' : 'Submit Inquiry'}</span>
            </button>
          </form>
        </div>
      </section>
    </PublicLayout>
  );
};
