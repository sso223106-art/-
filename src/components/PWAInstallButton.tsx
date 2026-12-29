import React from 'react';
import { Download, Share, Smartphone, X } from 'lucide-react';

interface BeforeInstallPromptEvent extends Event {
  prompt: () => Promise<void>;
  userChoice: Promise<{ outcome: 'accepted' | 'dismissed'; platform: string }>;
}

interface PWAInstallButtonProps {
  alwaysShowLabel?: boolean;
}

export function PWAInstallButton({ alwaysShowLabel = false }: PWAInstallButtonProps) {
  const [deferredPrompt, setDeferredPrompt] = React.useState<BeforeInstallPromptEvent | null>(null);
  const [isInstalled, setIsInstalled] = React.useState(false);
  const [isIOS, setIsIOS] = React.useState(false);
  const [guideOpen, setGuideOpen] = React.useState(false);

  React.useEffect(() => {
    const standalone =
      window.matchMedia('(display-mode: standalone)').matches ||
      window.matchMedia('(display-mode: fullscreen)').matches ||
      (window.navigator as unknown as { standalone?: boolean }).standalone === true;
    setIsInstalled(standalone);

    const ua = window.navigator.userAgent.toLowerCase();
    setIsIOS(/iphone|ipad|ipod/.test(ua));

    const onBeforeInstall = (e: Event) => {
      e.preventDefault();
      setDeferredPrompt(e as BeforeInstallPromptEvent);
    };

    const onInstalled = () => {
      setIsInstalled(true);
      setDeferredPrompt(null);
      setGuideOpen(false);
    };

    const mq = window.matchMedia('(display-mode: standalone)');
    const onMqChange = (e: MediaQueryListEvent) => {
      if (e.matches) setIsInstalled(true);
    };

    window.addEventListener('beforeinstallprompt', onBeforeInstall);
    window.addEventListener('appinstalled', onInstalled);
    if (typeof mq.addEventListener === 'function') {
      mq.addEventListener('change', onMqChange);
    }

    return () => {
      window.removeEventListener('beforeinstallprompt', onBeforeInstall);
      window.removeEventListener('appinstalled', onInstalled);
      if (typeof mq.removeEventListener === 'function') {
        mq.removeEventListener('change', onMqChange);
      }
    };
  }, []);

  if (isInstalled) {
    return null;
  }

  const handleClick = async () => {
    if (deferredPrompt) {
      try {
        await deferredPrompt.prompt();
        const { outcome } = await deferredPrompt.userChoice;
        if (outcome === 'accepted') {
          setIsInstalled(true);
        }
        setDeferredPrompt(null);
        return;
      } catch {
        // Fallback to guided instructions modal if prompt fails
      }
    }
    setGuideOpen(true);
  };

  return (
    <>
      <button
        type="button"
        onClick={handleClick}
        title="تثبيت التطبيق"
        aria-label="تثبيت التطبيق"
        className="min-h-[36px] sm:min-h-[40px] px-2.5 sm:px-3 rounded-xl bg-[#2a1c1e]/90 hover:bg-[#382628] border border-[#e5bd73]/60 text-[#e5bd73] text-xs font-bold inline-flex items-center justify-center gap-1.5 transition-colors whitespace-nowrap shrink-0 cursor-pointer shadow-[0_2px_10px_rgba(229,189,115,0.16)]"
      >
        <Smartphone className="w-4 h-4 shrink-0" />
        {alwaysShowLabel ? (
          <span>تثبيت التطبيق</span>
        ) : (
          <>
            <span className="sm:hidden">تثبيت</span>
            <span className="hidden sm:inline">تثبيت التطبيق</span>
          </>
        )}
      </button>

      {guideOpen && (
        <div
          className="fixed inset-0 z-50 flex items-center justify-center bg-black/75 backdrop-blur-sm p-4"
          role="dialog"
          aria-modal="true"
          aria-labelledby="pwa-install-title"
          dir="rtl"
          onClick={(e) => {
            if (e.target === e.currentTarget) setGuideOpen(false);
          }}
        >
          <div className="w-full max-w-md rounded-2xl bg-[#181011] border border-[#543e3a] p-5 space-y-4 shadow-2xl">
            <div className="flex items-center justify-between gap-2">
              <div className="flex items-center gap-2.5">
                <img
                  src="/icon-192.png"
                  alt="مونتاج غزال"
                  className="w-10 h-10 rounded-xl object-cover shrink-0 border border-[#e5bd73]/40"
                />
                <div>
                  <h2 id="pwa-install-title" className="text-base font-bold text-[#faf2ec]">
                    تثبيت تطبيق «مونتاج غزال»
                  </h2>
                  <p className="text-[11px] text-[#dcc7bd]">
                    يفتح بملء الشاشة بدون شريط المتصفح ويعمل بدون إنترنت
                  </p>
                </div>
              </div>
              <button
                type="button"
                onClick={() => setGuideOpen(false)}
                aria-label="إغلاق"
                className="p-2 rounded-lg text-[#dcc7bd] hover:text-[#faf2ec] hover:bg-[#2a1c1e] cursor-pointer"
              >
                <X className="w-4 h-4" />
              </button>
            </div>

            <div className="space-y-3 text-xs text-[#f0e2d8] leading-relaxed">
              {/* Android Instructions */}
              <div
                className={`p-3.5 rounded-xl border space-y-2 ${
                  !isIOS
                    ? 'bg-[#e5bd73]/12 border-[#e5bd73]/50'
                    : 'bg-[#2a1c1e]/75 border-[#543e3a]'
                }`}
              >
                <div className="flex items-center gap-2 font-bold text-[#e5bd73]">
                  <Download className="w-4 h-4 shrink-0" />
                  <span>على أندرويد (Chrome)</span>
                </div>
                <ol className="list-decimal list-inside space-y-1 text-[#f0e2d8]">
                  <li>اضغط قائمة المتصفح (⋮) أعلى الشاشة.</li>
                  <li>اختر <strong>«تثبيت التطبيق»</strong> أو <strong>«إضافة إلى الشاشة الرئيسية»</strong>.</li>
                  <li>اضغط <strong>«تثبيت»</strong> ليظهر التطبيق مع أيقونته على هاتفك.</li>
                </ol>
              </div>

              {/* iOS Instructions */}
              <div
                className={`p-3.5 rounded-xl border space-y-2 ${
                  isIOS
                    ? 'bg-[#e5bd73]/12 border-[#e5bd73]/50'
                    : 'bg-[#2a1c1e]/75 border-[#543e3a]'
                }`}
              >
                <div className="flex items-center gap-2 font-bold text-[#e5bd73]">
                  <Share className="w-4 h-4 shrink-0" />
                  <span>على آيفون وآيباد (Safari)</span>
                </div>
                <ol className="list-decimal list-inside space-y-1 text-[#f0e2d8]">
                  <li>افتح التطبيق من متصفح <strong>Safari</strong>.</li>
                  <li>اضغط زر <strong>المشاركة</strong> (مربع بسهم للأعلى) أسفل الشاشة.</li>
                  <li>انزل واختر <strong>«إضافة إلى الشاشة الرئيسية»</strong> ثم اضغط <strong>«إضافة»</strong>.</li>
                </ol>
              </div>

              <p className="text-[11px] text-[#c7b0a5]">
                ملاحظة: بعد التثبيت تعمل جميع أدوات المونتاج والتصدير حتى بدون إنترنت، ويحتاج فقط «الكابشن التلقائي بالذكاء» إلى اتصال بالإنترنت.
              </p>
            </div>

            <button
              type="button"
              onClick={() => setGuideOpen(false)}
              className="w-full min-h-[42px] rounded-xl bg-[#e5bd73] hover:bg-[#f3d28f] text-[#170f0f] text-sm font-extrabold cursor-pointer"
            >
              فهمت
            </button>
          </div>
        </div>
      )}
    </>
  );
}
