import { useState } from 'react';
import { CheckCircle2, Instagram, MapPin, Phone, Send } from 'lucide-react';
import type { StorefrontSettings } from '../types';
import { formatFirestoreUiError } from '../utils/commerce';
import { submitContactMessage } from '../services/dbService';

interface ContactPageProps {
  settings: StorefrontSettings;
}

export function ContactPage({ settings }: ContactPageProps) {
  const [name, setName] = useState('');
  const [phone, setPhone] = useState('');
  const [email, setEmail] = useState('');
  const [subject, setSubject] = useState('');
  const [message, setMessage] = useState('');
  const [submitting, setSubmitting] = useState(false);
  const [sent, setSent] = useState(false);
  const [errorMsg, setErrorMsg] = useState<string | null>(null);

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    if (name.trim().length < 2) {
      setErrorMsg('Please enter your name.');
      return;
    }
    if (phone.trim().length < 6) {
      setErrorMsg('Please enter your phone number.');
      return;
    }
    if (message.trim().length < 5) {
      setErrorMsg('Please write your message (at least 5 characters).');
      return;
    }

    setErrorMsg(null);
    setSubmitting(true);
    try {
      await submitContactMessage({ name, email, phone, subject, message });
      setSent(true);
      setName('');
      setPhone('');
      setEmail('');
      setSubject('');
      setMessage('');
    } catch (err) {
      setErrorMsg(
        formatFirestoreUiError(err, 'Unable to send message right now.')
      );
    } finally {
      setSubmitting(false);
    }
  };

  return (
    <main className="max-w-5xl mx-auto px-4 sm:px-6 lg:px-8 py-10 sm:py-14 space-y-10">
      <div className="space-y-2">
        <h1 className="font-display text-3xl font-extrabold text-[#0F172A]">
          Contact Us
        </h1>
        <p className="text-sm sm:text-base text-[#64748B]">
          Questions about wholesale craft orders, resin ratios, or delivery
          status? Reach out anytime.
        </p>
      </div>

      <div className="grid grid-cols-1 lg:grid-cols-12 gap-8 items-start">
        {/* Store Contact Details */}
        <div className="lg:col-span-5 space-y-4 bg-white/60 backdrop-blur-md border border-white/80 shadow-[0_8px_30px_rgb(0,0,0,0.04)] rounded-2xl p-6">
          <h2 className="font-display font-bold text-lg text-[#0F172A]">
            Dhaka Art Nook Storefront
          </h2>

          <div className="space-y-4 pt-2 text-sm">
            <div className="flex items-start gap-3">
              <MapPin className="w-5 h-5 text-[#0B6E68] shrink-0 mt-0.5" />
              <div>
                <p className="font-semibold text-[#0F172A]">Address</p>
                <p className="text-[#475569]">{settings.storeAddress}</p>
              </div>
            </div>

            <div className="flex items-start gap-3">
              <Phone className="w-5 h-5 text-[#E06D2B] shrink-0 mt-0.5" />
              <div>
                <p className="font-semibold text-[#0F172A]">
                  Phone &amp; WhatsApp
                </p>
                <p className="text-[#475569] tabular-nums">
                  {settings.storePhone}
                </p>
              </div>
            </div>

            <div className="flex items-start gap-3">
              <Instagram className="w-5 h-5 text-[#0B6E68] shrink-0 mt-0.5" />
              <div>
                <p className="font-semibold text-[#0F172A]">Instagram</p>
                <a
                  href={settings.instagramUrl}
                  target="_blank"
                  rel="noreferrer"
                  className="text-[#0B6E68] hover:underline break-all"
                >
                  instagram.com/dhaka_art_nook
                </a>
              </div>
            </div>
          </div>
        </div>

        {/* Contact Form saved to Firestore */}
        <form
          onSubmit={handleSubmit}
          className="lg:col-span-7 bg-white/65 backdrop-blur-md border border-white/80 shadow-[0_8px_30px_rgb(0,0,0,0.04)] rounded-2xl p-6 space-y-4"
        >
          <h2 className="font-display font-bold text-lg text-[#0F172A]">
            Send Us a Message
          </h2>

          {sent && (
            <div className="p-4 bg-[#0B6E68]/10 border border-[#0B6E68]/25 rounded-xl flex items-center gap-2.5 text-sm font-medium text-[#0B6E68]">
              <CheckCircle2 className="w-5 h-5 shrink-0" />
              <span>
                Message received! Our Dhaka Art Nook team will reply shortly.
              </span>
            </div>
          )}

          <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
            <div>
              <label
                htmlFor="contact-name"
                className="block text-xs font-semibold text-[#0F172A] mb-1.5"
              >
                Your Name *
              </label>
              <input
                id="contact-name"
                type="text"
                required
                value={name}
                onChange={(e) => setName(e.target.value)}
                placeholder="Full name"
                className="w-full h-11 px-3.5 bg-white/85 border border-white/90 rounded-xl text-sm focus:bg-white focus:outline-none focus:border-[#0B6E68]"
              />
            </div>

            <div>
              <label
                htmlFor="contact-phone"
                className="block text-xs font-semibold text-[#0F172A] mb-1.5"
              >
                Phone / WhatsApp *
              </label>
              <input
                id="contact-phone"
                type="tel"
                required
                value={phone}
                onChange={(e) => setPhone(e.target.value)}
                placeholder="01XXXXXXXXX"
                className="w-full h-11 px-3.5 bg-white/85 border border-white/90 rounded-xl text-sm focus:bg-white focus:outline-none focus:border-[#0B6E68]"
              />
            </div>
          </div>

          <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
            <div>
              <label
                htmlFor="contact-email"
                className="block text-xs font-semibold text-[#0F172A] mb-1.5"
              >
                Email (Optional)
              </label>
              <input
                id="contact-email"
                type="email"
                value={email}
                onChange={(e) => setEmail(e.target.value)}
                placeholder="you@example.com"
                className="w-full h-11 px-3.5 bg-white/85 border border-white/90 rounded-xl text-sm focus:bg-white focus:outline-none focus:border-[#0B6E68]"
              />
            </div>

            <div>
              <label
                htmlFor="contact-subject"
                className="block text-xs font-semibold text-[#0F172A] mb-1.5"
              >
                Subject (Optional)
              </label>
              <input
                id="contact-subject"
                type="text"
                value={subject}
                onChange={(e) => setSubject(e.target.value)}
                placeholder="Bulk order / Product inquiry"
                className="w-full h-11 px-3.5 bg-white/85 border border-white/90 rounded-xl text-sm focus:bg-white focus:outline-none focus:border-[#0B6E68]"
              />
            </div>
          </div>

          <div>
            <label
              htmlFor="contact-message"
              className="block text-xs font-semibold text-[#0F172A] mb-1.5"
            >
              Message *
            </label>
            <textarea
              id="contact-message"
              required
              rows={4}
              value={message}
              onChange={(e) => setMessage(e.target.value)}
              placeholder="How can we help with your craft project?"
              className="w-full p-3.5 bg-white/85 border border-white/90 rounded-xl text-sm focus:bg-white focus:outline-none focus:border-[#0B6E68]"
            />
          </div>

          {errorMsg && (
            <p className="text-xs font-medium text-red-600">{errorMsg}</p>
          )}

          <button
            type="submit"
            disabled={submitting}
            className="inline-flex items-center gap-2 px-6 h-11 bg-[#0B6E68] hover:bg-[#085550] text-white text-sm font-semibold rounded-xl transition-colors disabled:opacity-60"
          >
            <Send className="w-4 h-4" />
            <span>{submitting ? 'Sending...' : 'Send Message'}</span>
          </button>
        </form>
      </div>
    </main>
  );
}
