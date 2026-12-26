import { DEFAULT_WHATSAPP_NUMBER, buildWhatsAppUrl } from '../utils/fintech';

export function WhatsAppLogo({ className = 'h-5 w-5' }: { className?: string }) {
  return (
    <svg
      viewBox="0 0 24 24"
      fill="currentColor"
      aria-hidden="true"
      className={className}
    >
      <path d="M20.52 3.48A11.86 11.86 0 0 0 12.06 0C5.49 0 .14 5.35.14 11.92c0 2.1.55 4.15 1.59 5.96L0 24l6.29-1.65a11.9 11.9 0 0 0 5.77 1.47h.01c6.57 0 11.92-5.35 11.92-11.92 0-3.18-1.24-6.17-3.47-8.42Zm-8.46 18.33h-.01a9.89 9.89 0 0 1-5.04-1.38l-.36-.21-3.73.98 1-3.64-.24-.37a9.88 9.88 0 0 1-1.52-5.27c0-5.46 4.44-9.9 9.9-9.9 2.64 0 5.13 1.03 7 2.9a9.84 9.84 0 0 1 2.9 7c0 5.46-4.44 9.89-9.9 9.89Zm5.43-7.41c-.3-.15-1.76-.87-2.03-.97-.27-.1-.47-.15-.67.15-.2.3-.77.97-.94 1.16-.17.2-.35.22-.64.07-.3-.15-1.26-.46-2.39-1.48-.88-.79-1.48-1.76-1.65-2.06-.17-.3-.02-.46.13-.6.13-.13.3-.35.45-.52.15-.17.2-.3.3-.5.1-.2.05-.37-.02-.52-.08-.15-.67-1.61-.92-2.21-.24-.58-.49-.5-.67-.51h-.57c-.2 0-.52.07-.79.37-.27.3-1.04 1.02-1.04 2.48s1.07 2.88 1.22 3.07c.15.2 2.1 3.2 5.08 4.49.71.31 1.26.49 1.69.63.71.22 1.36.19 1.87.12.57-.09 1.76-.72 2.01-1.41.25-.7.25-1.29.17-1.41-.07-.12-.27-.2-.57-.35Z" />
    </svg>
  );
}

interface WhatsAppSupportButtonProps {
  whatsappNumber: string;
  onOpenSupport: () => void;
}

export function WhatsAppSupportButton({
  whatsappNumber,
  onOpenSupport,
}: WhatsAppSupportButtonProps) {
  const effectiveNumber = whatsappNumber?.trim() || DEFAULT_WHATSAPP_NUMBER;
  const waHref = buildWhatsAppUrl(
    effectiveNumber,
    'Hello PESAWAVE Support, I need assistance with my account or payment.'
  );

  return (
    <div className="fixed bottom-4 right-4 z-40 flex flex-col items-end gap-2">
      {waHref ? (
        <a
          href={waHref}
          target="_blank"
          rel="noopener noreferrer"
          aria-label={`Chat on WhatsApp support (${effectiveNumber})`}
          className="flex items-center gap-2 rounded-full bg-[#25D366] px-3.5 py-3 sm:px-4 sm:py-3 text-white shadow-[0_8px_24px_rgba(37,211,102,0.4)] transition-all hover:scale-105 hover:bg-[#1EBE5D] focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-[#25D366]"
        >
          <WhatsAppLogo className="h-5 w-5 shrink-0" />
          <span className="hidden sm:inline text-xs font-bold tracking-tight whitespace-nowrap">
            WhatsApp
          </span>
        </a>
      ) : (
        <button
          type="button"
          onClick={onOpenSupport}
          aria-label="Open WhatsApp support centre"
          className="flex items-center gap-2 rounded-full bg-[#25D366] px-3.5 py-3 sm:px-4 sm:py-3 text-white shadow-[0_8px_24px_rgba(37,211,102,0.4)] transition-all hover:scale-105 hover:bg-[#1EBE5D]"
        >
          <WhatsAppLogo className="h-5 w-5 shrink-0" />
          <span className="hidden sm:inline text-xs font-bold tracking-tight whitespace-nowrap">
            WhatsApp
          </span>
        </button>
      )}
    </div>
  );
}
