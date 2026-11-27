import React, { useState, useEffect } from 'react';
import { X, Link2, Copy, Check, Send, QrCode, Download, ExternalLink, Share2, MessageCircle } from 'lucide-react';
import { generateQrDataUrl } from '../lib/qrHelper';
import { GUEST_HONORIFICS } from '../lib/sqlite';

interface InviteLinkGeneratorModalProps {
  isOpen: boolean;
  onClose: () => void;
  initialName?: string;
  guestId?: number;
}

export const InviteLinkGeneratorModal: React.FC<InviteLinkGeneratorModalProps> = ({
  isOpen,
  onClose,
  initialName = '',
  guestId,
}) => {
  const [honorific, setHonorific] = useState<string>('');
  const [guestName, setGuestName] = useState<string>(initialName || 'test');
  const [copiedLink, setCopiedLink] = useState<boolean>(false);
  const [copiedMessage, setCopiedMessage] = useState<boolean>(false);
  const [messengerNotice, setMessengerNotice] = useState<string>('');
  const [qrSrc, setQrSrc] = useState<string>('');

  const fullName = guestId
    ? guestName.trim()
    : [honorific.trim(), guestName.trim()].filter(Boolean).join(' ');

  // Construct URL prioritizing the public shared App URL
  const baseUrl = (import.meta.env.VITE_APP_URL as string) || (typeof window !== 'undefined'
    ? `${window.location.origin}/`
    : '');

  const inviteUrl = guestId
    ? `${baseUrl.replace(/\/+$/, '')}/?guestId=${guestId}`
    : fullName
      ? `${baseUrl.replace(/\/+$/, '')}/?to=${encodeURIComponent(fullName)}`
    : baseUrl;

  const inviteCaption = `សូមគោរពអញ្ជើញ ${fullName || 'ភ្ញៀវកិត្តិយស'} ចូលរួមពិធីសិរីមង្គលអាពាហ៍ពិពាហ៍ ហេង គីមហ៊ &​ សន ធារ៉ា (២៣ មករា ២០២៦)`;
  const shareMessage = `${inviteCaption}\n${inviteUrl}`;

  useEffect(() => {
    if (isOpen) {
      setGuestName(initialName || 'test');
    }
  }, [isOpen, initialName]);

  useEffect(() => {
    if (inviteUrl) {
      generateQrDataUrl(inviteUrl, { width: 350 }).then(url => setQrSrc(url));
    }
  }, [inviteUrl]);

  if (!isOpen) return null;

  const handleCopyLink = () => {
    navigator.clipboard.writeText(inviteUrl).then(() => {
      setCopiedLink(true);
      setTimeout(() => setCopiedLink(false), 2500);
    });
  };

  const handleCopyMessage = () => {
    navigator.clipboard.writeText(shareMessage).then(() => {
      setCopiedMessage(true);
      setTimeout(() => setCopiedMessage(false), 2500);
    });
  };

  const handleShareTelegram = () => {
    const tgUrl = `https://t.me/share/url?url=${encodeURIComponent(inviteUrl)}&text=${encodeURIComponent(inviteCaption)}`;
    window.open(tgUrl, '_blank');
  };

  const handleShareMessenger = async () => {
    setMessengerNotice('');
    if (navigator.share) {
      try {
        await navigator.share({
          title: 'លិខិតអញ្ជើញពិធីមង្គលការ',
          text: inviteCaption,
          url: inviteUrl,
        });
        return;
      } catch (error) {
        if (error instanceof Error && error.name === 'AbortError') return;
        console.error('Failed to share invitation:', error);
      }
    }

    const messengerWindow = window.open('https://www.messenger.com/', '_blank');
    try {
      await navigator.clipboard.writeText(shareMessage);
      setMessengerNotice('បានចម្លងសារអញ្ជើញហើយ។ សូមបិទភ្ជាប់សារនៅក្នុង Messenger។');
      setTimeout(() => setMessengerNotice(''), 5000);
    } catch (error) {
      messengerWindow?.close();
      console.error('Failed to copy invitation for Messenger:', error);
      setMessengerNotice('មិនអាចចម្លងសារអញ្ជើញបានទេ។ សូមចម្លងសារដោយដៃ។');
    }
  };

  const handleDownloadQr = () => {
    if (!qrSrc) return;
    const link = document.createElement('a');
    link.href = qrSrc;
    link.download = `wedding_invite_qr_${fullName || 'guest'}.png`;
    document.body.appendChild(link);
    link.click();
    document.body.removeChild(link);
  };

  return (
    <div className="fixed inset-0 z-50 flex items-center justify-center overflow-y-auto bg-[#07120b]/80 p-3 backdrop-blur-md sm:p-5">
      <div aria-hidden="true" className="pointer-events-none fixed inset-0 overflow-hidden">
        <div className="absolute -left-24 top-1/4 h-72 w-72 rounded-full bg-emerald-500/10 blur-3xl" />
        <div className="absolute -right-20 bottom-0 h-80 w-80 rounded-full bg-amber-300/10 blur-3xl" />
      </div>
      <div className="relative my-auto flex max-h-[calc(100dvh-1.5rem)] w-full max-w-xl flex-col overflow-hidden rounded-3xl border border-[#b89a5d]/80 bg-[#20352a] text-[#f8f1df] shadow-[0_24px_80px_rgba(0,0,0,0.55),0_0_0_4px_rgba(208,173,90,0.08)] sm:max-h-[92vh]">
        {/* Header */}
        <div className="relative flex items-center justify-between overflow-hidden border-b border-white/10 bg-[radial-gradient(circle_at_100%_0%,rgba(208,173,90,0.16),transparent_38%),linear-gradient(135deg,#263d30,#1b2e23)] px-5 py-4 sm:px-6">
          <div aria-hidden="true" className="pointer-events-none absolute -right-5 -top-12 h-36 w-36 rounded-full border border-amber-100/10" />
          <div className="flex items-center gap-2">
            <span className="flex h-10 w-10 items-center justify-center rounded-xl border border-amber-200/25 bg-amber-200/10">
              <Link2 className="h-5 w-5 text-[#e7cd89]" />
            </span>
            <div className="relative">
              <p className="mb-0.5 text-[9px] font-bold uppercase tracking-[0.22em] text-amber-200/75">Invitation link</p>
              <h3 className="font-khmer-title text-base font-bold text-[#f5dfa4] sm:text-lg">
              តំណភ្ជាប់អញ្ជើញសម្រាប់ភ្ញៀវ
              </h3>
            </div>
          </div>
          <button
            onClick={onClose}
            type="button"
            aria-label="បិទប្រអប់"
            className="relative rounded-xl border border-white/10 bg-white/5 p-2 text-white/60 transition hover:rotate-90 hover:border-amber-200/30 hover:bg-amber-200/10 hover:text-amber-100"
          >
            <X className="h-5 w-5" />
          </button>
        </div>

        <div className="flex-1 space-y-5 overflow-y-auto p-5 sm:p-6">
          <p className="text-xs leading-relaxed text-white/65">
            {guestId
              ? <>តំណភ្ជាប់នេះភ្ជាប់ជាមួយ Guest ID <strong>#{guestId}</strong>។ នៅពេលភ្ញៀវបើក Link ប្រព័ន្ធនឹងបង្ហាញឈ្មោះដែលបានរក្សាទុកសម្រាប់ភ្ញៀវនេះ។</>
              : 'តំណភ្ជាប់នេះត្រូវបានបង្កើតសម្រាប់ភ្ញៀវ។ នៅពេលភ្ញៀវបើក Link នោះ លិខិតអញ្ជើញនឹងបង្ហាញឈ្មោះរបស់គាត់ផ្ទាល់។'}
          </p>

          {/* Form */}
          <div className={`grid grid-cols-1 gap-3 ${guestId ? '' : 'sm:grid-cols-3'}`}>
            {!guestId && <div>
              <label className="mb-1 block text-xs font-semibold text-amber-100/80">
                គោរមងារ / ស័ក្តិ
              </label>
              <select
                value={honorific}
                onChange={e => setHonorific(e.target.value)}
                className="w-full rounded-xl border border-[#506552] bg-[#172a20] px-3 py-2 text-xs text-[#f8f1df] shadow-inner outline-none transition focus:border-[#d1b56b] focus:ring-2 focus:ring-[#d1b56b]/25 sm:text-sm"
              >
                {GUEST_HONORIFICS.map((h, i) => (
                  <option key={i} value={h.value}>{h.label}</option>
                ))}
              </select>
            </div>}

            <div className={guestId ? '' : 'sm:col-span-2'}>
              <label className="mb-1 block text-xs font-semibold text-amber-100/80">
                ឈ្មោះភ្ញៀវកិត្តិយស <span className="text-red-500">*</span>
              </label>
              <input
                type="text"
                readOnly={Boolean(guestId)}
                value={guestName}
                onChange={e => setGuestName(e.target.value)}
                placeholder="ឧ. លោក ហេង គីមហត និងភរិយា"
                className="w-full rounded-xl border border-[#506552] bg-[#172a20] px-3.5 py-2 text-xs font-semibold text-[#f8f1df] shadow-inner outline-none transition placeholder:text-white/30 focus:border-[#d1b56b] focus:ring-2 focus:ring-[#d1b56b]/25 sm:text-sm"
              />
            </div>
          </div>

          {/* Generated Link Preview */}
          <div className="space-y-2 rounded-2xl border border-white/10 bg-[#172a20] p-3.5 shadow-inner">
            <span className="block text-[11px] font-bold uppercase tracking-wider text-amber-100/75">
              តំណភ្ជាប់សម្រាប់ «{fullName || 'ភ្ញៀវ'}»{guestId ? ` · Guest ID #${guestId}` : ''}
            </span>
            <div className="flex items-center gap-2">
              <input
                type="text"
                readOnly
                value={inviteUrl}
                className="min-w-0 flex-1 rounded-lg border border-[#506552] bg-[#0f2117] px-3 py-1.5 font-mono text-xs text-amber-50 outline-none"
              />
              <button
                onClick={handleCopyLink}
                type="button"
                className="inline-flex shrink-0 cursor-pointer items-center gap-1 whitespace-nowrap rounded-lg border border-[#d1b56b] bg-gradient-to-r from-[#a17c35] to-[#d1b56b] px-3 py-1.5 text-xs font-bold text-[#1e2b21] shadow-sm transition hover:-translate-y-0.5 hover:shadow-md"
              >
                {copiedLink ? <Check className="w-3.5 h-3.5 text-emerald-300" /> : <Copy className="w-3.5 h-3.5" />}
                <span>{copiedLink ? 'បានចម្លង!' : 'ចម្លង Link'}</span>
              </button>
            </div>
          </div>

          {/* Quick Sharing Options */}
          <div className="space-y-2">
            <span className="block text-xs font-semibold text-amber-100/80">
              ចែករំលែកទៅកាន់ភ្ញៀវដោយផ្ទាល់៖
            </span>
            <div className="grid grid-cols-2 sm:grid-cols-4 gap-2">
              <button
                onClick={handleShareTelegram}
                type="button"
                className="inline-flex items-center justify-center gap-1.5 px-3 py-2 bg-[#229ED9] hover:bg-[#1E88E5] text-white rounded-xl text-xs font-semibold transition-colors shadow-xs"
              >
                <Send className="w-3.5 h-3.5" />
                <span>ផ្ញើតាម Telegram</span>
              </button>

              <button
                onClick={() => void handleShareMessenger()}
                type="button"
                className="inline-flex items-center justify-center gap-1.5 px-3 py-2 bg-[#0866FF] hover:bg-[#0757D5] text-white rounded-xl text-xs font-semibold transition-colors shadow-xs"
              >
                <MessageCircle className="w-3.5 h-3.5" />
                <span>ផ្ញើតាម Messenger</span>
              </button>

              <button
                onClick={handleCopyMessage}
                type="button"
                className="inline-flex items-center justify-center gap-1.5 rounded-xl border border-white/10 bg-white/5 px-3 py-2 text-xs font-semibold text-white/80 transition-colors hover:bg-white/10 hover:text-white"
              >
                {copiedMessage ? <Check className="w-3.5 h-3.5 text-emerald-600" /> : <Share2 className="w-3.5 h-3.5" />}
                <span>{copiedMessage ? 'បានចម្លងសារ!' : 'ចម្លងសារអញ្ជើញ'}</span>
              </button>

              <a
                href={inviteUrl}
                target="_blank"
                rel="noreferrer"
                className="inline-flex items-center justify-center gap-1.5 rounded-xl border border-white/15 bg-white/5 px-3 py-2 text-xs font-semibold text-white/80 transition-colors hover:border-amber-200/30 hover:bg-amber-200/10 hover:text-amber-100"
              >
                <ExternalLink className="w-3.5 h-3.5" />
                <span>បើកមើលតេស្ត</span>
              </a>
            </div>
            {messengerNotice && (
              <p role="status" className="rounded-lg border border-emerald-300/15 bg-emerald-950/30 px-3 py-2 text-[11px] text-emerald-100/80">
                {messengerNotice}
              </p>
            )}
          </div>

          {/* QR Code for Guest */}
          <div className="flex flex-col items-center gap-4 rounded-2xl border border-[#b89a5d]/45 bg-[radial-gradient(circle_at_100%_0%,rgba(208,173,90,0.12),transparent_48%),#172a20] p-4 sm:flex-row">
            <div className="shrink-0 rounded-xl border border-[#b89a5d]/40 bg-white p-2 shadow-lg">
              {qrSrc ? (
                <img src={qrSrc} alt="Guest QR" className="w-24 h-24 object-contain" />
              ) : (
                <div className="flex h-24 w-24 items-center justify-center text-[10px] text-stone-400">
                  QR
                </div>
              )}
            </div>

            <div className="flex-1 space-y-2 text-center sm:text-left">
              <h4 className="font-khmer-title text-xs font-bold text-[#f5dfa4]">
                QR Code ផ្ទាល់ខ្លួនសម្រាប់ភ្ញៀវ៖ {fullName || 'ភ្ញៀវ'}
              </h4>
              <p className="text-[11px] leading-relaxed text-white/60">
                លោកអ្នកអាចទាញយក QR Code នេះដើម្បីបោះពុម្ពបិទលើធៀបការ ឬផ្ញើរូបភាព QR ឱ្យភ្ញៀវស្កេនចូលមើលបានភ្លាមៗ!
              </p>
              <button
                onClick={handleDownloadQr}
                type="button"
                className="inline-flex items-center gap-1 rounded-lg border border-[#b89a5d]/60 bg-amber-200/10 px-3 py-1.5 text-xs font-semibold text-amber-100 transition hover:bg-amber-200/20"
              >
                <Download className="h-3.5 w-3.5 text-amber-200" />
                <span>ទាញយក QR Code នេះ</span>
              </button>
            </div>
          </div>
        </div>
      </div>
    </div>
  );
};
