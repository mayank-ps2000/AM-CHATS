import React, { useState } from 'react';
import { Download, Share, PlusSquare, X } from 'lucide-react';
import { usePWAInstall } from '../hooks/usePWAInstall';

interface PWAInstallButtonProps {
  label?: string;
  compact?: boolean;
}

export const PWAInstallButton: React.FC<PWAInstallButtonProps> = ({
  label = 'Install AM CHATS',
  compact = false,
}) => {
  const { isInstallable, isInstalled, isIOS, install } = usePWAInstall();
  const [showGuide, setShowGuide] = useState(false);

  if (isInstalled) return null;

  const handleClick = async () => {
    if (isInstallable) {
      await install();
      return;
    }
    setShowGuide(true);
  };

  return (
    <>
      <button
        type="button"
        onClick={handleClick}
        className={`inline-flex items-center justify-center gap-2 rounded-xl font-medium transition-colors whitespace-nowrap shrink-0 cursor-pointer ${
          compact
            ? 'px-3 py-2 text-xs bg-[#008069]/10 text-[#008069] dark:bg-[#00A884]/15 dark:text-[#00A884] hover:bg-[#008069]/20'
            : 'px-4 py-2.5 text-sm bg-[#008069] text-white hover:bg-[#017561]'
        }`}
        aria-label={label}
      >
        <Download className="w-4 h-4" />
        <span>{isIOS ? 'Add to iOS' : label}</span>
      </button>

      {showGuide && (
        <div
          className="fixed inset-0 z-50 flex items-end sm:items-center justify-center bg-black/50 p-4 backdrop-blur-sm"
          role="dialog"
          aria-modal="true"
          aria-label="Install AM CHATS"
        >
          <div className="w-full max-w-sm rounded-3xl bg-white dark:bg-[#202C33] p-6 shadow-xl">
            <div className="flex items-start justify-between gap-4">
              <div>
                <h3 className="text-lg font-semibold text-[#111B21] dark:text-[#E9EDEF]">
                  Install AM CHATS
                </h3>
                <p className="mt-1 text-sm text-[#54656F] dark:text-[#8696A0]">
                  Add AM CHATS to your home screen for the native full-screen app experience on iOS and desktop.
                </p>
              </div>
              <button
                type="button"
                onClick={() => setShowGuide(false)}
                aria-label="Close install guide"
                className="p-2 rounded-full text-[#54656F] hover:bg-[#F0F2F5] dark:hover:bg-[#2A3942] cursor-pointer"
              >
                <X className="w-5 h-5" />
              </button>
            </div>

            <ol className="mt-5 space-y-3 text-sm text-[#111B21] dark:text-[#E9EDEF]">
              <li className="flex items-center gap-3">
                <span className="flex h-8 w-8 shrink-0 items-center justify-center rounded-full bg-[#F0F2F5] dark:bg-[#2A3942] text-[#008069] dark:text-[#00A884]">
                  <Share className="w-4 h-4" />
                </span>
                <span>
                  {isIOS
                    ? 'Tap the Share button in Safari.'
                    : 'Open your browser menu (or Share icon on Safari).'}
                </span>
              </li>
              <li className="flex items-center gap-3">
                <span className="flex h-8 w-8 shrink-0 items-center justify-center rounded-full bg-[#F0F2F5] dark:bg-[#2A3942] text-[#008069] dark:text-[#00A884]">
                  <PlusSquare className="w-4 h-4" />
                </span>
                <span>
                  Select <strong>Add to Home Screen</strong> / <strong>Install App</strong> as <strong>AM CHATS</strong>.
                </span>
              </li>
            </ol>

            <button
              type="button"
              onClick={() => setShowGuide(false)}
              className="mt-6 w-full rounded-xl bg-[#008069] py-2.5 text-sm font-medium text-white hover:bg-[#017561] transition-colors cursor-pointer"
            >
              Got it
            </button>
          </div>
        </div>
      )}
    </>
  );
};
