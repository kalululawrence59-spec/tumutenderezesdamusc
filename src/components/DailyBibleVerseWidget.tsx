import React, { useState, useEffect, useRef, useCallback } from 'react';
import { 
  BookOpen, 
  ChevronLeft, 
  ChevronRight, 
  Shuffle, 
  Copy, 
  Check, 
  Share2, 
  Pause, 
  Play, 
  Sparkles,
  Quote
} from 'lucide-react';

export interface BibleVerse {
  id: string;
  reference: string;
  version: string;
  text: string;
  category: 'Sabbath Rest' | 'Joyful Praise' | 'Blessed Hope' | 'Strength & Peace' | 'Sanctuary & Devotion' | 'Everlasting Gospel';
  reflection?: string;
}

export const INSPIRATIONAL_BIBLE_VERSES: BibleVerse[] = [
  {
    id: 'verse-1',
    reference: 'Psalm 23:1-3',
    version: 'NKJV',
    text: 'The Lord is my shepherd; I shall not want. He makes me to lie down in green pastures; He leads me beside the still waters. He restores my soul; He leads me in the paths of righteousness for His name’s sake.',
    category: 'Strength & Peace',
    reflection: 'Christ guides your every step with gentle pastoral care and divine restoration.'
  },
  {
    id: 'verse-2',
    reference: 'Revelation 14:6-7',
    version: 'NKJV',
    text: 'Then I saw another angel flying in the midst of heaven, having the everlasting gospel to preach to those who dwell on the earth—to every nation, tribe, tongue, and people—saying with a loud voice, "Fear God and give glory to Him, for the hour of His judgment has come; and worship Him who made heaven and earth, the sea and springs of water."',
    category: 'Everlasting Gospel',
    reflection: 'The solemn and joyful call to worship our Creator and proclaim His truth worldwide.'
  },
  {
    id: 'verse-3',
    reference: 'Exodus 20:8-11',
    version: 'NKJV',
    text: 'Remember the Sabbath day, to keep it holy. Six days you shall labor and do all your work, but the seventh day is the Sabbath of the Lord your God... For in six days the Lord made the heavens and the earth, the sea, and all that is in them, and rested the seventh day.',
    category: 'Sabbath Rest',
    reflection: 'A weekly palace in time to rest from secular toil and celebrate God\'s creative power.'
  },
  {
    id: 'verse-4',
    reference: 'Isaiah 40:29-31',
    version: 'NKJV',
    text: 'He gives power to the weak, and to those who have no might He increases strength... Those who wait on the Lord shall renew their strength; they shall mount up with wings like eagles, they shall run and not be weary, they shall walk and not faint.',
    category: 'Strength & Peace',
    reflection: 'Waiting on the Lord is an active posture of sacred trust that transforms exhaustion into heavenly power.'
  },
  {
    id: 'verse-5',
    reference: 'Psalm 100:1-5',
    version: 'NKJV',
    text: 'Make a joyful shout to the Lord, all you lands! Serve the Lord with gladness; come before His presence with singing. Know that the Lord, He is God; it is He who has made us, and not we ourselves; we are His people and the sheep of His pasture.',
    category: 'Joyful Praise',
    reflection: 'Sacred music is our heartfelt response to God’s eternal covenant faithfulness.'
  },
  {
    id: 'verse-6',
    reference: 'Philippians 4:6-8',
    version: 'NKJV',
    text: 'Be anxious for nothing, but in everything by prayer and supplication, with thanksgiving, let your requests be made known to God; and the peace of God, which surpasses all understanding, will guard your hearts and minds through Christ Jesus.',
    category: 'Strength & Peace',
    reflection: 'Release every worry through grateful prayer and let heaven\'s tranquil peace guard your mind.'
  },
  {
    id: 'verse-7',
    reference: 'Titus 2:13',
    version: 'NKJV',
    text: 'Looking for the blessed hope and glorious appearing of our great God and Savior Jesus Christ.',
    category: 'Blessed Hope',
    reflection: 'The Second Coming of Christ is the joyous anchor of every Seventh-day Adventist believer.'
  },
  {
    id: 'verse-8',
    reference: 'Psalm 96:1-3',
    version: 'NKJV',
    text: 'Oh, sing to the Lord a new song! Sing to the Lord, all the earth. Sing to the Lord, bless His name; proclaim the good news of His salvation from day to day. Declare His glory among the nations, His wonders among all peoples.',
    category: 'Joyful Praise',
    reflection: 'Praise through hymns and sacred anthems declares God’s salvation to all communities.'
  },
  {
    id: 'verse-9',
    reference: 'Jeremiah 29:11',
    version: 'NKJV',
    text: '"For I know the plans I have for you," says the Lord, "plans to prosper you and not to harm you, plans to give you hope and a future."',
    category: 'Blessed Hope',
    reflection: 'God\'s divine blueprint for your life is filled with purposeful hope and holy peace.'
  },
  {
    id: 'verse-10',
    reference: 'Joshua 1:9',
    version: 'NKJV',
    text: 'Have I not commanded you? Be strong and of good courage; do not be afraid, nor be dismayed, for the Lord your God is with you wherever you go.',
    category: 'Strength & Peace',
    reflection: 'Walk into this day with courage knowing the Omnipresent God surrounds you.'
  },
  {
    id: 'verse-11',
    reference: 'Matthew 11:28-30',
    version: 'NKJV',
    text: 'Come to Me, all you who labor and are heavy laden, and I will give you rest. Take My yoke upon you and learn from Me, for I am gentle and lowly in heart, and you will find rest for your souls.',
    category: 'Sabbath Rest',
    reflection: 'Jesus invites every tired soul into His forgiving presence to receive unshakeable rest.'
  },
  {
    id: 'verse-12',
    reference: 'Psalm 119:105',
    version: 'NKJV',
    text: 'Your word is a lamp to my feet and a light to my path.',
    category: 'Sanctuary & Devotion',
    reflection: 'The Holy Scriptures illuminate the next step forward in your spiritual walk.'
  },
  {
    id: 'verse-13',
    reference: 'Zephaniah 3:17',
    version: 'NKJV',
    text: 'The Lord your God in your midst, the Mighty One, will save; He will rejoice over you with gladness, He will quiet you with His love, He will rejoice over you with singing.',
    category: 'Joyful Praise',
    reflection: 'The Almighty God rejoices over His redeemed children with heavenly songs of love.'
  },
  {
    id: 'verse-14',
    reference: 'Romans 8:28',
    version: 'NKJV',
    text: 'And we know that all things work together for good to those who love God, to those who are the called according to His purpose.',
    category: 'Blessed Hope',
    reflection: 'Even through trials and grief, Providence weaves all things for your eternal salvation.'
  },
  {
    id: 'verse-15',
    reference: 'Psalm 46:1-2',
    version: 'NKJV',
    text: 'God is our refuge and strength, a very present help in trouble. Therefore we will not fear, even though the earth be removed, and though the mountains be carried into the midst of the sea.',
    category: 'Strength & Peace',
    reflection: 'When foundations shake, our sanctuary remains secure in the Almighty Rock of Ages.'
  },
  {
    id: 'verse-16',
    reference: '2 Timothy 1:7',
    version: 'NKJV',
    text: 'For God has not given us a spirit of fear, but of power and of love and of a sound mind.',
    category: 'Strength & Peace',
    reflection: 'Heaven replaces fear with divine empowerment, unconditional love, and a disciplined mind.'
  }
];

const CYCLE_DURATION_MS = 12000; // 12 seconds per verse

export const DailyBibleVerseWidget: React.FC = () => {
  const [currentIndex, setCurrentIndex] = useState<number>(() => {
    // Pick daily verse based on day of year by default
    const dayOfYear = Math.floor((Date.now() - new Date(new Date().getFullYear(), 0, 0).getTime()) / 1000 / 60 / 60 / 24);
    return dayOfYear % INSPIRATIONAL_BIBLE_VERSES.length;
  });

  const [isAutoCycling, setIsAutoCycling] = useState<boolean>(true);
  const [progress, setProgress] = useState<number>(0);
  const [isCopied, setIsCopied] = useState<boolean>(false);
  const [isHovered, setIsHovered] = useState<boolean>(false);
  const [isFading, setIsFading] = useState<boolean>(false);

  const activeVerse = INSPIRATIONAL_BIBLE_VERSES[currentIndex];
  const timerRef = useRef<NodeJS.Timeout | null>(null);
  const progressIntervalRef = useRef<NodeJS.Timeout | null>(null);

  // Transition to next index with smooth fade
  const changeVerse = useCallback((newIndex: number) => {
    setIsFading(true);
    setTimeout(() => {
      setCurrentIndex(newIndex);
      setProgress(0);
      setIsFading(false);
    }, 200);
  }, []);

  const handleNext = useCallback(() => {
    const nextIdx = (currentIndex + 1) % INSPIRATIONAL_BIBLE_VERSES.length;
    changeVerse(nextIdx);
  }, [currentIndex, changeVerse]);

  const handlePrev = useCallback(() => {
    const prevIdx = (currentIndex - 1 + INSPIRATIONAL_BIBLE_VERSES.length) % INSPIRATIONAL_BIBLE_VERSES.length;
    changeVerse(prevIdx);
  }, [currentIndex, changeVerse]);

  const handleShuffle = useCallback(() => {
    let rand = Math.floor(Math.random() * INSPIRATIONAL_BIBLE_VERSES.length);
    if (rand === currentIndex) {
      rand = (currentIndex + 1) % INSPIRATIONAL_BIBLE_VERSES.length;
    }
    changeVerse(rand);
  }, [currentIndex, changeVerse]);

  // Auto-cycle and progress tick
  useEffect(() => {
    if (!isAutoCycling || isHovered) {
      if (progressIntervalRef.current) clearInterval(progressIntervalRef.current);
      return;
    }

    const intervalTime = 100;
    const step = (intervalTime / CYCLE_DURATION_MS) * 100;

    progressIntervalRef.current = setInterval(() => {
      setProgress((prev) => {
        if (prev >= 100) {
          handleNext();
          return 0;
        }
        return prev + step;
      });
    }, intervalTime);

    return () => {
      if (progressIntervalRef.current) clearInterval(progressIntervalRef.current);
    };
  }, [isAutoCycling, isHovered, handleNext]);

  // Copy verse text with reference
  const handleCopy = async () => {
    const copyPayload = `"${activeVerse.text}"\n— ${activeVerse.reference} (${activeVerse.version})\nShared from TUMUTENDEREZE SDA MUSIC (SDA Music & Devotion)`;
    try {
      if (navigator.clipboard && navigator.clipboard.writeText) {
        await navigator.clipboard.writeText(copyPayload);
      } else {
        const textarea = document.createElement('textarea');
        textarea.value = copyPayload;
        document.body.appendChild(textarea);
        textarea.select();
        document.execCommand('copy');
        document.body.removeChild(textarea);
      }
      setIsCopied(true);
      setTimeout(() => setIsCopied(false), 2500);
    } catch (err) {
      console.warn('Failed to copy verse:', err);
    }
  };

  // Web Share API
  const handleShare = async () => {
    const copyPayload = `"${activeVerse.text}" — ${activeVerse.reference} (${activeVerse.version})`;
    if (navigator.share) {
      try {
        await navigator.share({
          title: `Daily Scripture: ${activeVerse.reference}`,
          text: copyPayload,
          url: window.location.origin
        });
      } catch (_) {}
    } else {
      handleCopy();
    }
  };

  const categoryColorClass = {
    'Sabbath Rest': 'bg-emerald-500/15 text-emerald-300 border-emerald-500/30',
    'Joyful Praise': 'bg-amber-500/15 text-amber-300 border-amber-500/30',
    'Blessed Hope': 'bg-sky-500/15 text-sky-300 border-sky-500/30',
    'Strength & Peace': 'bg-indigo-500/15 text-indigo-300 border-indigo-500/30',
    'Sanctuary & Devotion': 'bg-purple-500/15 text-purple-300 border-purple-500/30',
    'Everlasting Gospel': 'bg-rose-500/15 text-rose-300 border-rose-500/30'
  }[activeVerse.category] || 'bg-amber-500/15 text-amber-300 border-amber-500/30';

  return (
    <section
      aria-label="Daily Adventist Scripture"
      className="max-w-7xl mx-auto px-3 sm:px-6 lg:px-8 pt-2 pb-2"
      onMouseEnter={() => setIsHovered(true)}
      onMouseLeave={() => setIsHovered(false)}
    >
      <div className="relative overflow-hidden rounded-2xl sm:rounded-3xl bg-[#0B1221] border border-white/[0.09] shadow-xl shadow-black/40 p-4 sm:p-6 group">
        {/* Progress Bar (auto-cycle indicator) */}
        <div className="absolute top-0 inset-x-0 h-1 bg-white/[0.06]">
          <div
            className="h-full bg-gradient-to-r from-blue-600 via-blue-400 to-amber-400 transition-all duration-100 ease-linear"
            style={{ width: `${progress}%` }}
          />
        </div>

        {/* Top Header Row */}
        <div className="flex flex-wrap items-center justify-between gap-2.5 mb-3.5 pt-1">
          <div className="flex items-center gap-2.5">
            <div className="w-9 h-9 rounded-xl bg-blue-600/20 border border-blue-500/25 flex items-center justify-center text-amber-400 shrink-0">
              <BookOpen className="w-4 h-4" />
            </div>
            <div>
              <span className="text-xs font-extrabold text-white block">
                Daily Adventist Scripture
              </span>
              <span className="text-[11px] font-medium text-blue-400">
                {activeVerse.category}
              </span>
            </div>
          </div>

          {/* Quick Action Controls */}
          <div className="flex items-center gap-1 text-slate-200">
            <button
              type="button"
              onClick={() => setIsAutoCycling(!isAutoCycling)}
              className={`p-1.5 rounded-lg border transition ${
                isAutoCycling
                  ? 'bg-amber-400/15 border-amber-400/35 text-amber-300'
                  : 'bg-[#070B14] border-white/10 text-slate-400 hover:text-white'
              }`}
              title={isAutoCycling ? 'Pause automatic verse cycling' : 'Resume automatic verse cycling'}
            >
              {isAutoCycling ? <Pause className="w-3.5 h-3.5" /> : <Play className="w-3.5 h-3.5" />}
            </button>

            <button
              type="button"
              onClick={handleShuffle}
              className="p-1.5 rounded-lg bg-[#070B14] hover:bg-white/[0.08] border border-white/10 text-slate-300 hover:text-white transition"
              title="Random scripture verse"
            >
              <Shuffle className="w-3.5 h-3.5" />
            </button>

            <button
              type="button"
              onClick={handlePrev}
              className="p-1.5 rounded-lg bg-[#070B14] hover:bg-white/[0.08] border border-white/10 text-slate-300 hover:text-white transition"
              title="Previous verse"
            >
              <ChevronLeft className="w-3.5 h-3.5" />
            </button>

            <button
              type="button"
              onClick={handleNext}
              className="p-1.5 rounded-lg bg-[#070B14] hover:bg-white/[0.08] border border-white/10 text-slate-300 hover:text-white transition"
              title="Next verse"
            >
              <ChevronRight className="w-3.5 h-3.5" />
            </button>

            <span className="text-[11px] font-mono tabular-nums text-slate-400 px-2 py-0.5 ml-1">
              {currentIndex + 1}/{INSPIRATIONAL_BIBLE_VERSES.length}
            </span>
          </div>
        </div>

        {/* Verse Content */}
        <div
          className={`relative transition-opacity duration-200 ${
            isFading ? 'opacity-0' : 'opacity-100'
          }`}
        >
          <div className="flex gap-3 items-start">
            <Quote className="w-5 h-5 sm:w-6 sm:h-6 text-amber-400 shrink-0 mt-1" />
            <div className="space-y-1.5 flex-1">
              <p className="text-sm sm:text-base font-medium text-slate-100 leading-relaxed">
                &ldquo;{activeVerse.text}&rdquo;
              </p>

              {activeVerse.reflection && (
                <p className="text-xs text-slate-400">
                  <span className="text-blue-400 font-semibold mr-1">Reflection:</span>
                  {activeVerse.reflection}
                </p>
              )}
            </div>
          </div>

          <div className="flex flex-wrap items-center justify-between gap-2.5 pt-3.5 border-t border-white/[0.07] mt-3.5">
            <div className="flex items-center gap-2">
              <span className="text-xs sm:text-sm font-extrabold text-amber-400">
                {activeVerse.reference}
              </span>
              <span className="text-[11px] font-mono text-slate-400">
                · {activeVerse.version}
              </span>
            </div>

            <div className="flex items-center gap-2">
              <button
                type="button"
                onClick={handleCopy}
                className="px-3 py-1.5 rounded-xl bg-[#070B14] hover:bg-white/[0.08] text-slate-200 border border-white/10 text-xs font-bold inline-flex items-center gap-1.5 transition-all"
              >
                {isCopied ? (
                  <>
                    <Check className="w-3.5 h-3.5 text-emerald-400" />
                    <span className="text-emerald-300">Copied</span>
                  </>
                ) : (
                  <>
                    <Copy className="w-3.5 h-3.5" />
                    <span>Copy Verse</span>
                  </>
                )}
              </button>

              <button
                type="button"
                onClick={handleShare}
                className="px-3 py-1.5 rounded-xl bg-amber-400 hover:bg-amber-300 text-[#050811] text-xs font-extrabold inline-flex items-center gap-1.5 transition-all"
              >
                <Share2 className="w-3.5 h-3.5" />
                <span>Share</span>
              </button>
            </div>
          </div>
        </div>
      </div>
    </section>
  );
};
