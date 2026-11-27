import React, { useState, useEffect } from 'react';
import { Navbar } from './components/Navbar';
import { HeroSection } from './components/HeroSection';
import { SplashScreen } from './components/SplashScreen';
import { Countdown } from './components/Countdown';
import { InvitationCard } from './components/InvitationCard';
import { LocationMap } from './components/LocationMap';
import { Gallery } from './components/Gallery';
import { WishesGuestbook } from './components/WishesGuestbook';
import { GratitudeSection } from './components/GratitudeSection';
import { AudioPlayer } from './components/AudioPlayer';
import { AdminPage } from './components/AdminPage';
import { Heart } from 'lucide-react';
import { formatGuestName, getGuestById, getWishes } from './lib/sqlite';

const INVITATION_OPENED_SESSION_KEY = 'wedding-invitation-opened';
const GUEST_CACHE_KEY_PREFIX = 'wedding-guest-cache-v1';

function hasOpenedInvitationThisSession(): boolean {
  return typeof window !== 'undefined' &&
    window.sessionStorage.getItem(INVITATION_OPENED_SESSION_KEY) === 'true';
}

function WeddingInvitationApp() {
  const [guestName, setGuestName] = useState<string>('');
  const [guestLookupError, setGuestLookupError] = useState<string>('');
  const [isSplashVisible, setIsSplashVisible] = useState<boolean>(() => !hasOpenedInvitationThisSession());
  const [isMusicPlaying, setIsMusicPlaying] = useState<boolean>(false);

  useEffect(() => {
    let cancelled = false;
    void getWishes().catch(error => {
      console.warn('Unable to prefetch wishes:', error);
    });

    // Load a saved guest by ID, or support older name-based invite links.
    if (typeof window !== 'undefined') {
      const searchParams = new URLSearchParams(window.location.search);
      const guestIdParam = searchParams.get('guestId');
      if (guestIdParam !== null) {
        const guestId = Number(guestIdParam);
        if (!Number.isSafeInteger(guestId) || guestId <= 0) {
          setGuestLookupError('This guest invitation link is invalid.');
        } else {
          const guestCacheKey = `${GUEST_CACHE_KEY_PREFIX}:${guestId}`;
          const cachedGuestName = window.sessionStorage.getItem(guestCacheKey);
          if (cachedGuestName) setGuestName(cachedGuestName);

          void getGuestById(guestId)
            .then(guest => {
              if (!cancelled) {
                const formattedName = formatGuestName(guest);
                setGuestName(formattedName);
                try {
                  window.sessionStorage.setItem(guestCacheKey, formattedName);
                } catch {
                  // The API result still renders normally if storage is unavailable.
                }
              }
            })
            .catch(error => {
              if (cancelled) return;
              console.error('Failed to load invited guest:', error);
              setGuestLookupError('This guest invitation could not be found.');
            });
        }
      } else {
        const nameFromUrl = searchParams.get('to') || searchParams.get('guest') || searchParams.get('name');
        if (nameFromUrl) {
          setGuestName(nameFromUrl.trim());
        }
      }

      const storedMusicState = window.localStorage.getItem('wedding-music-enabled');
      if (storedMusicState === 'true') {
        setIsMusicPlaying(true);
      }
    }
    return () => {
      cancelled = true;
    };
  }, []);

  useEffect(() => {
    if (typeof window !== 'undefined') {
      window.localStorage.setItem('wedding-music-enabled', String(isMusicPlaying));
    }
  }, [isMusicPlaying]);

  useEffect(() => {
    if (isSplashVisible || typeof window === 'undefined') return;

    const scrollKey = `wedding-scroll-position:${window.location.pathname}${window.location.search}`;
    const savedScrollPosition = Number(window.sessionStorage.getItem(scrollKey) || 0);
    const previousScrollRestoration = window.history.scrollRestoration;
    window.history.scrollRestoration = 'manual';

    let saveFrame = 0;
    let restoreFrame = 0;
    const saveScrollPosition = () => {
      if (saveFrame) return;
      saveFrame = window.requestAnimationFrame(() => {
        window.sessionStorage.setItem(scrollKey, String(window.scrollY));
        saveFrame = 0;
      });
    };
    const persistScrollPosition = () => {
      window.sessionStorage.setItem(scrollKey, String(window.scrollY));
    };
    const restoreScrollPosition = () => {
      if (Number.isFinite(savedScrollPosition) && savedScrollPosition > 0) {
        window.scrollTo({ top: savedScrollPosition, behavior: 'instant' });
      }
    };
    restoreFrame = window.requestAnimationFrame(() => {
      restoreFrame = window.requestAnimationFrame(restoreScrollPosition);
    });

    window.addEventListener('scroll', saveScrollPosition, { passive: true });
    window.addEventListener('beforeunload', persistScrollPosition);

    return () => {
      window.removeEventListener('scroll', saveScrollPosition);
      window.removeEventListener('beforeunload', persistScrollPosition);
      if (saveFrame) window.cancelAnimationFrame(saveFrame);
      if (restoreFrame) window.cancelAnimationFrame(restoreFrame);
      window.history.scrollRestoration = previousScrollRestoration;
    };
  }, [isSplashVisible]);

  return (
    <div className="theme-olive relative min-h-screen overflow-x-hidden text-stone-100 font-khmer-body flex flex-col selection:bg-amber-200 selection:text-amber-900">
      <AudioPlayer isPlaying={isMusicPlaying} onPlayingChange={setIsMusicPlaying} />

      {isSplashVisible ? (
        <SplashScreen
          isMusicPlaying={isMusicPlaying}
          initialGuestName={guestName}
          onMusicToggle={() => setIsMusicPlaying((prev) => !prev)}
          onOpenInvitation={() => {
            window.sessionStorage.setItem(INVITATION_OPENED_SESSION_KEY, 'true');
            setIsSplashVisible(false);
          }}
        />
      ) : (
        <>
          <div className="butterfly-sky" aria-hidden="true">
            {Array.from({ length: 5 }).map((_, index) => (
              <span key={index} className="butterfly" style={{ animationDelay: `${index * 0.7}s` }} />
            ))}
          </div>

          {/* Top Navbar */}
          <Navbar />
          {guestLookupError && (
            <p role="alert" className="relative z-10 mx-auto mt-4 max-w-3xl rounded-xl bg-rose-100 px-4 py-3 text-center text-sm text-rose-900">
              {guestLookupError}
            </p>
          )}

          {/* Main Content Sections */}
          <main className="relative z-10 flex-1 flex flex-col space-y-4 sm:space-y-8">
            <HeroSection guestName={guestName} />
            <Countdown />
            <InvitationCard guestName={guestName} />
            <LocationMap />
            <WishesGuestbook initialGuestName={guestName} />
            <Gallery />
            <GratitudeSection />
          </main>

          {/* Footer */}
          <footer className="relative z-10 border-t border-white/10 bg-[#1d2d22]/90 py-8 text-center text-xs text-stone-200 space-y-2 mt-12 backdrop-blur-sm">
            <div className="flex items-center justify-center gap-2 font-khmer-title text-white text-sm">
              <span>ហេង គីមហ៊</span>
              <Heart className="w-3.5 h-3.5 fill-rose-400 text-rose-400" />
              <span>សន ធារ៉ា</span>
            </div>
            <p className="font-cinzel text-[11px] text-stone-300">
              Saturday 23rd January 2027 · Phnom Penh, Cambodia
            </p>
            <p className="text-[11px] text-stone-300">
              គេហទំព័ររៀបចំដោយក្តីគោរព និងស្រឡាញ់ | រៀបចំ និង បង្កើតដោយ លោក ៖ ហេង ចាន់សិលា
            </p>
          </footer>

        </>
      )}
    </div>
  );
}

export default function App() {
  if (typeof window !== 'undefined' && window.location.pathname.replace(/\/+$/, '') === '/admin') {
    return <AdminPage />;
  }
  return <WeddingInvitationApp />;
}
