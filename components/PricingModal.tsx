'use client';

import { useState, useEffect } from 'react';
import Image from 'next/image';
import { loadTossPayments, ANONYMOUS } from '@tosspayments/tosspayments-sdk';
import { Language, SUPPORTED_LANGUAGES, translations } from '@/lib/i18n';

interface PricingModalProps {
  isOpen: boolean;
  onClose: () => void;
  onClaimFreeCredits?: () => void;
  onPurchasePlan?: (plan: PricingPlan) => void;
  onStartExperience?: () => void;
  onShareReward?: () => void;
  onReviewReward?: () => void;
  isShareClaimed?: boolean;
  isReviewClaimed?: boolean;
  freeCreditsCount?: number;
  lang?: Language;
  onLanguageChange?: (newLang: Language) => void;
}

export type PlanId = 'starter' | 'amateur' | 'pro';

export interface PricingPlan {
  id: PlanId;
  name: string;
  badge?: string;
  highlighted?: boolean;
  priceText: string;
  dollarPrice?: string;
  wonPrice?: string;
  priceKrw?: number;
  periodText: string;
  creditsText: string;
  tagline: string;
  features: string[];
  lemonCheckoutUrl?: string;
  googleProductId?: string;
}

// 📌 요금제 3종 (구글 플레이 인앱결제 ID 매핑)
export const NEW_APP_PLANS: PricingPlan[] = [
  {
    id: 'starter',
    name: 'Starter Pack',
    badge: 'Budget',
    priceText: '$3.99',
    dollarPrice: '$3.99',
    wonPrice: '₩5,500',
    priceKrw: 5500,
    periodText: 'One-time',
    creditsText: '30 Credits',
    tagline: 'One-time recharge for 1-2 rooms remodel',
    features: ['30 Interior Generations', '30-Day Promo Validity', '4K High-Res Download'],
    lemonCheckoutUrl: 'https://airoomdesigner.lemonsqueezy.com/checkout/buy/8c987869-2f03-4597-9bea-ba7a3e2cd6d4',
    googleProductId: 'starter_pack_30',
  },
  {
    id: 'amateur',
    name: 'Amateur Pack',
    badge: 'Monthly',
    priceText: '$12.99',
    dollarPrice: '$12.99',
    wonPrice: '₩17,900',
    priceKrw: 17900,
    periodText: '$12.99 / mo',
    creditsText: '1 Month Pass',
    tagline: 'Unlimited interior design for a whole month',
    features: ['1 Month Unlimited', 'All Premium Styles', 'Priority Ultra-Fast Rendering'],
    lemonCheckoutUrl: 'https://airoomdesigner.lemonsqueezy.com/checkout/buy/c69ce40f-635c-4d36-b078-0993f9c2b30d',
    googleProductId: 'amateur_monthly',
  },
  {
    id: 'pro',
    name: 'Pro Pack',
    badge: 'BEST VALUE',
    highlighted: true,
    priceText: '$19.99',
    dollarPrice: '$19.99',
    wonPrice: '₩27,900',
    priceKrw: 27900,
    periodText: '$6.66 / mo',
    creditsText: '3 Months Pass',
    tagline: 'Complete moving & renovation 3-month all-pass',
    features: ['3 Months Unlimited', 'All Future Features Unlocked', 'Commercial License Included'],
    lemonCheckoutUrl: 'https://airoomdesigner.lemonsqueezy.com/checkout/buy/d4fcdb92-12f1-400c-9ff3-28aae4c94ff9',
    googleProductId: 'pro_3months',
  },
];

export interface ShowcaseFeature {
  id: string;
  stepNum: string;
  title: string;
  subtitle: string;
  beforeImg: string;
  afterImg: string;
}

// 🎬 7대 핵심 기능 순차 비디오 스토리보드 (실제 존재하는 에셋 경로)
export const SHOWCASE_FEATURES: ShowcaseFeature[] = [
  {
    id: 'interior',
    stepNum: '01',
    title: 'Interior Redesign',
    subtitle: 'Complete stylish space transformation in 3 seconds from 1 photo',
    beforeImg: '/living_room_before.png',
    afterImg: '/living_room_after.png',
  },
  {
    id: 'layout',
    stepNum: '02',
    title: 'Spatial Layout Optimization',
    subtitle: '100% structural lock + smart furniture circulation flow',
    beforeImg: '/concept_layout_before.png',
    afterImg: '/concept_layout_after.png',
  },
  {
    id: 'replace',
    stepNum: '03',
    title: 'Furniture & Decor Swap',
    subtitle: 'Keep room structure, swap bespoke furniture & material',
    beforeImg: '/new_sofa_step0_resized.png',
    afterImg: '/sofa_hanok_exact_room_16x9.png',
  },
  {
    id: 'exterior',
    stepNum: '04',
    title: 'Architectural Exterior',
    subtitle: 'Preserve building massing + modern facade finishes & lighting',
    beforeImg: '/exterior_showcase_before.png',
    afterImg: '/exterior_showcase_after.png',
  },
  {
    id: 'garden',
    stepNum: '05',
    title: 'Garden & Patio Landscape',
    subtitle: 'Outdoor perspective lock + pool & luxury greenery staging',
    beforeImg: '/garden_showcase_before.png',
    afterImg: '/garden_showcase_after.png',
  },
  {
    id: 'cleanup',
    stepNum: '06',
    title: 'Clean Up & Declutter',
    subtitle: 'Preserve interior, erase unwanted clutter & furniture',
    beforeImg: '/cleanup_showcase_before.png',
    afterImg: '/cleanup_showcase_after.png',
  },
  {
    id: 'paint',
    stepNum: '07',
    title: 'Wall Paint & Floor Replace',
    subtitle: 'Preserve furniture + 1-Tap wallpaper, paint & flooring swap',
    beforeImg: '/wall_paint_before.png',
    afterImg: '/floor_herringbone_after.png',
  },
];

export default function PricingModal({
  isOpen,
  onClose,
  onClaimFreeCredits,
  onPurchasePlan,
  onStartExperience,
  onShareReward,
  onReviewReward,
  isShareClaimed = false,
  isReviewClaimed = false,
  freeCreditsCount = 3,
  lang = 'ko',
  onLanguageChange,
}: PricingModalProps) {
  const [currentIdx, setCurrentIdx] = useState(0);
  const [scanPos, setScanPos] = useState(0);
  const [selectedPlanId, setSelectedPlanId] = useState<PlanId>('pro');
  const [progressPercent, setProgressPercent] = useState(0);
  const [isLangDropdownOpen, setIsLangDropdownOpen] = useState(false);
  const [isProcessingPayment, setIsProcessingPayment] = useState(false);
  const [copyFeedback, setCopyFeedback] = useState(false);

  // 🔗 브라우저 주소 간편 복사 핸들러
  const handleCopyUrl = async () => {
    try {
      const url = typeof window !== 'undefined' ? window.location.href : 'https://ai-room-smart-designer-choi.vercel.app';
      if (navigator.clipboard && navigator.clipboard.writeText) {
        await navigator.clipboard.writeText(url);
      } else {
        const textArea = document.createElement('textarea');
        textArea.value = url;
        document.body.appendChild(textArea);
        textArea.select();
        document.execCommand('copy');
        document.body.removeChild(textArea);
      }
      setCopyFeedback(true);
      setTimeout(() => setCopyFeedback(false), 2000);
    } catch (e) {
      console.warn('URL copy failed:', e);
    }
  };

  // 🎬 상단 영상: 1.35배 빠른 좌우 왕복 스캔 모션 (0% ➔ 100% ➔ 0%)
  useEffect(() => {
    if (!isOpen) return;

    let pos = 0;
    let phase: 'scanRight' | 'pauseRight' | 'scanLeft' | 'pauseLeft' = 'scanRight';
    let pauseTicks = 0;

    const SPEED = 1.35;
    const PAUSE_RIGHT_TICKS = 22;
    const PAUSE_LEFT_TICKS = 14;

    setScanPos(0);
    setProgressPercent(0);

    const totalTicks = Math.round((100 / SPEED) * 2 + PAUSE_RIGHT_TICKS + PAUSE_LEFT_TICKS);
    let currentTick = 0;

    const interval = setInterval(() => {
      currentTick++;
      const pct = Math.min(100, (currentTick / totalTicks) * 100);
      setProgressPercent(pct);

      if (phase === 'scanRight') {
        pos += SPEED;
        if (pos >= 100) {
          pos = 100;
          phase = 'pauseRight';
          pauseTicks = PAUSE_RIGHT_TICKS;
        }
        setScanPos(pos);
      } else if (phase === 'pauseRight') {
        pauseTicks--;
        if (pauseTicks <= 0) {
          phase = 'scanLeft';
        }
      } else if (phase === 'scanLeft') {
        pos -= SPEED;
        if (pos <= 0) {
          pos = 0;
          phase = 'pauseLeft';
          pauseTicks = PAUSE_LEFT_TICKS;
        }
        setScanPos(pos);
      } else if (phase === 'pauseLeft') {
        pauseTicks--;
        if (pauseTicks <= 0) {
          setCurrentIdx((prev) => (prev + 1) % SHOWCASE_FEATURES.length);
        }
      }
    }, 25);

    return () => clearInterval(interval);
  }, [currentIdx, isOpen]);

  if (!isOpen) return null;

  const currentFeature = SHOWCASE_FEATURES[currentIdx];
  const featTrans = translations.pricing.showcaseFeatures.find((f) => f.id === currentFeature.id);
  const currentTitle = featTrans?.title[lang] || featTrans?.title['en'] || currentFeature.title;
  const currentSubtitle = featTrans?.subtitle[lang] || featTrans?.subtitle['en'] || currentFeature.subtitle;

  const currentPlan = NEW_APP_PLANS.find((p) => p.id === selectedPlanId) || NEW_APP_PLANS[2];
  const planTrans = translations.pricing.plans[currentPlan.id];
  const currentPlanName = planTrans?.name[lang] || planTrans?.name['en'] || currentPlan.name;
  const currentPlanTagline = planTrans?.tagline[lang] || planTrans?.tagline['en'] || currentPlan.tagline;

  // 무료 체험 시작 (10회 지급)
  const handleTryFree = () => {
    try {
      if (onClaimFreeCredits) onClaimFreeCredits();
    } catch (e) {
      console.error('Error claiming free credits:', e);
    }
    onClose();
    if (onStartExperience) onStartExperience();
  };

  // 💳 실제 결제 진행 함수 (선택한 플랜을 즉시 전달받아 실행 가능)
  const executePayment = async (planToPay?: PricingPlan) => {
    const targetPlan = planToPay || currentPlan;
    if (isProcessingPayment) return;
    setIsProcessingPayment(true);
    setSelectedPlanId(targetPlan.id);

    try {
      // 1. 안드로이드 Google Play Digital Goods API 지원 여부 확인 (PWABuilder / TWA)
      const hasDigitalGoods =
        typeof window !== 'undefined' &&
        'getDigitalGoodsService' in window &&
        typeof (window as any).getDigitalGoodsService === 'function';

      if (hasDigitalGoods && targetPlan.googleProductId) {
        try {
          const service = await (window as any).getDigitalGoodsService('https://play.google.com/billing');
          if (service) {
            // 결제 요청 생성 (W3C Payment Request API 기반 Play Billing)
            const paymentMethodData = [
              {
                supportedMethods: 'https://play.google.com/billing',
                data: {
                  sku: targetPlan.googleProductId,
                },
              },
            ];

            const details = {
              total: {
                label: targetPlan.name,
                amount: {
                  currency: 'KRW',
                  value: String(targetPlan.priceKrw || 5500),
                },
              },
            };

            const request = new (window as any).PaymentRequest(paymentMethodData, details);
            const paymentResponse = await request.show();

            // 결제 성공 토큰 수신
            const { purchaseToken } = paymentResponse.details || {};
            try {
              await Promise.race([
                paymentResponse.complete('success'),
                new Promise((resolve) => setTimeout(resolve, 1500)),
              ]);
            } catch (completeErr) {
              console.warn('PaymentResponse complete warning:', completeErr);
            }

            // 토큰 소비(Consume)는 백그라운드/최대 1.5초 대기로 처리하여 화면 멈춤 방지
            try {
              if (purchaseToken && typeof service.consume === 'function') {
                await Promise.race([
                  service.consume(purchaseToken),
                  new Promise((resolve) => setTimeout(resolve, 1500)),
                ]);
              }
            } catch (consumeErr) {
              console.warn('Play billing consume warning:', consumeErr);
            }

            // 크레딧 및 플랜 즉시 적용 + 로딩 해제 + 창 닫기
            if (onPurchasePlan) {
              onPurchasePlan(targetPlan);
            }
            setIsProcessingPayment(false);
            onClose();
            setTimeout(() => {
              alert(lang === 'ko' ? '🎉 구글 플레이 결제가 성공적으로 완료되었습니다! 크레딧이 충전되었어요.' : 'Payment completed successfully!');
            }, 150);
            return;
          }
        } catch (playBillingErr: any) {
          console.warn('Google Play Billing failed or cancelled, falling back to web checkout:', playBillingErr);
          // 결제 취소(AbortError)인 경우는 안내 후 중단
          if (playBillingErr.name === 'AbortError') {
            setIsProcessingPayment(false);
            return;
          }
        }
      }

      // 2. 일반 웹 브라우저 또는 구글 플레이 결제 미지원 환경: 레몬스퀴지 결제창으로 이동 (팝업 차단 경고 원천 차단)
      const checkoutUrl =
        targetPlan.lemonCheckoutUrl ||
        'https://airoomdesigner.lemonsqueezy.com/checkout/buy/c69ce40f-635c-4d36-b078-0993f9c2b30d';

      if (typeof window !== 'undefined') {
        window.location.href = checkoutUrl;
        // 외부 결제 페이지 응답 대기(약 2초) 동안 로딩 스피너를 유지하고, 뒤로가기 복귀 시 안전하게 해제
        setTimeout(() => setIsProcessingPayment(false), 5000);
      }
    } catch (err: any) {
      console.error('Payment error:', err);
      alert(lang === 'ko' ? '결제창을 여는 도중 문제가 발생했습니다. 잠시 후 다시 시도해 주세요.' : 'Checkout error. Please try again.');
      setIsProcessingPayment(false);
    }
  };

  const handleContinue = () => {
    executePayment(currentPlan);
  };

  const handlePrevFeature = () => {
    setCurrentIdx((prev) => (prev - 1 + SHOWCASE_FEATURES.length) % SHOWCASE_FEATURES.length);
  };

  const handleNextFeature = () => {
    setCurrentIdx((prev) => (prev + 1) % SHOWCASE_FEATURES.length);
  };

  return (
    <div className="pricing-modal-root fixed inset-0 z-[9999] flex flex-col bg-white text-slate-900 shadow-2xl animate-fade-in sm:inset-auto sm:top-1/2 sm:left-1/2 sm:-translate-x-1/2 sm:-translate-y-1/2 sm:w-full sm:max-w-md sm:max-h-[94vh] sm:rounded-[36px] sm:border sm:border-slate-200/90 overflow-y-auto cursor-default touch-manipulation">

      {/* ─────────────────────────────────────────────────────────────
          1. [상단 비주얼 영역]: 화면의 약 1/2을 채우는 전면 쇼케이스 (Edge-to-Edge)
         ───────────────────────────────────────────────────────────── */}
      <div className="relative w-full h-[44vh] min-h-[290px] max-h-[380px] bg-slate-900 overflow-hidden shrink-0 select-none">
        {/* 🎬 7-Segment 스토리 인디케이터 (상단 얇은 바) */}
        <div className="absolute top-2 inset-x-3 z-30 grid grid-cols-7 gap-1 pointer-events-none">
          {SHOWCASE_FEATURES.map((feat, idx) => {
            const isCompleted = idx < currentIdx;
            const isCurrent = idx === currentIdx;
            return (
              <div
                key={feat.id}
                className="h-1 rounded-full bg-white/25 overflow-hidden"
              >
                <div
                  className={`h-full transition-all duration-100 ${
                    isCompleted
                      ? 'w-full bg-white'
                      : isCurrent
                      ? 'bg-white shadow-[0_0_6px_rgba(255,255,255,0.9)]'
                      : 'w-0'
                  }`}
                  style={{
                    width: isCurrent ? `${progressPercent}%` : isCompleted ? '100%' : '0%',
                  }}
                />
              </div>
            );
          })}
        </div>

        {/* 🔝 이미지 위 플로팅 상단 바: 좌측 닫기(✕), 우측 주소복사 및 언어선택 */}
        <div className="absolute top-4 inset-x-3 z-30 flex items-center justify-between pointer-events-auto">
          {/* 좌측 닫기 버튼 (원형 다크 글래스) */}
          <button
            type="button"
            onClick={onClose}
            className="flex h-9 w-9 items-center justify-center rounded-full bg-black/60 hover:bg-black/80 active:scale-90 backdrop-blur-md text-white transition-all text-sm font-black cursor-pointer shadow-lg border border-white/20 touch-manipulation"
            aria-label="Close"
          >
            ✕
          </button>

          {/* 우측 버튼 그룹 */}
          <div className="flex items-center gap-1.5">
            {/* 🔗 주소 복사 버튼 */}
            <button
              type="button"
              onClick={handleCopyUrl}
              className="flex items-center gap-1 rounded-full bg-black/45 hover:bg-black/65 backdrop-blur-md px-2.5 py-1 text-xs font-semibold text-white transition-all shadow-md cursor-pointer"
              title="웹 브라우저 주소 복사"
            >
              <span className="text-xs">{copyFeedback ? '✓' : '🔗'}</span>
              <span className="text-[10px] font-bold">
                {copyFeedback ? (lang === 'ko' ? '복사됨!' : 'Copied!') : (lang === 'ko' ? '주소복사' : 'Copy URL')}
              </span>
            </button>

            {/* 🌐 언어 선택 드롭다운 */}
            {onLanguageChange && (
              <div className="relative">
                <button
                  type="button"
                  onClick={() => setIsLangDropdownOpen(!isLangDropdownOpen)}
                  className="flex items-center gap-1 rounded-full bg-black/45 hover:bg-black/65 backdrop-blur-md px-2.5 py-1 text-xs font-semibold text-white transition-all shadow-md cursor-pointer"
                  title="Change Language"
                >
                  <span>{SUPPORTED_LANGUAGES.find((l) => l.code === lang)?.flag || '🌐'}</span>
                  <span className="font-bold uppercase text-[10px]">{lang}</span>
                  <span className="text-[8px] text-white/70">▾</span>
                </button>
                {isLangDropdownOpen && (
                  <>
                    <div
                      className="fixed inset-0 z-40 cursor-default"
                      onClick={() => setIsLangDropdownOpen(false)}
                    />
                    <div className="absolute right-0 top-full mt-1.5 z-50 flex flex-col rounded-2xl border border-slate-200 bg-white/95 backdrop-blur-xl shadow-2xl p-1.5 min-w-[130px]">
                      {SUPPORTED_LANGUAGES.map((l) => (
                        <button
                          key={l.code}
                          type="button"
                          onClick={() => {
                            onLanguageChange(l.code);
                            setIsLangDropdownOpen(false);
                          }}
                          className={`flex items-center justify-between gap-2 px-3 py-1.5 rounded-xl text-xs font-semibold text-left transition-all cursor-pointer ${
                            lang === l.code ? 'bg-rose-50 text-rose-600 font-bold' : 'text-slate-700 hover:bg-slate-100'
                          }`}
                        >
                          <div className="flex items-center gap-2">
                            <span>{l.flag}</span>
                            <span>{l.nativeName}</span>
                          </div>
                          {lang === l.code && <span className="text-rose-600 text-xs">✓</span>}
                        </button>
                      ))}
                    </div>
                  </>
                )}
              </div>
            )}
          </div>
        </div>

        {/* 🖼️ 비포 원본 이미지 */}
        <Image
          src={currentFeature.beforeImg}
          alt={`${currentFeature.title} Before`}
          fill
          className="object-cover object-center"
          priority
        />

        {/* 🖼️ 애프터 변환 이미지 (스캔 와이프) */}
        <div
          className="absolute inset-0 z-10"
          style={{ clipPath: `inset(0 ${Math.max(0, 100 - scanPos)}% 0 0)` }}
        >
          <Image
            src={currentFeature.afterImg}
            alt={`${currentFeature.title} After`}
            fill
            className="object-cover object-center"
            priority
          />
        </div>

        {/* ⚡ 스캔 레이저 바 & 중앙 ◀ ▶ 조절 핸들 (참조 이미지와 동일) */}
        <div
          className="absolute inset-y-0 z-20 w-0.5 bg-white shadow-[0_0_10px_rgba(255,255,255,0.9)] pointer-events-none"
          style={{ left: `${scanPos}%` }}
        >
          <div className="absolute top-1/2 -translate-y-1/2 -left-3.5 h-7 w-7 rounded-full bg-white text-slate-800 shadow-xl flex items-center justify-center text-[10px] font-black pointer-events-none select-none tracking-tighter border border-slate-200">
            ◀▶
          </div>
        </div>

        {/* 🏷️ Before 뱃지 (참조 이미지 하단 중앙 뱃지 스타일) */}
        <span className="absolute bottom-8 left-1/2 -translate-x-1/2 z-20 rounded-full bg-black/55 backdrop-blur-md px-3.5 py-1 text-[11px] font-black text-white pointer-events-none shadow-md">
          {translations.pricing.before[lang]}
        </span>

        {/* 좌우 이동 화살표 */}
        <button
          type="button"
          onClick={handlePrevFeature}
          className="absolute left-2.5 top-1/2 -translate-y-1/2 z-30 flex h-7 w-7 items-center justify-center rounded-full bg-black/40 text-white hover:bg-black/60 backdrop-blur-md border border-white/20 active:scale-95 transition-all text-sm font-bold cursor-pointer"
          aria-label="Previous"
        >
          ‹
        </button>
        <button
          type="button"
          onClick={handleNextFeature}
          className="absolute right-2.5 top-1/2 -translate-y-1/2 z-30 flex h-7 w-7 items-center justify-center rounded-full bg-black/40 text-white hover:bg-black/60 backdrop-blur-md border border-white/20 active:scale-95 transition-all text-sm font-bold cursor-pointer"
          aria-label="Next"
        >
          ›
        </button>

        {/* 하단 소프트 화이트 페이드 그라데이션 (화이트 배경으로 자연스러운 전환) */}
        <div className="absolute inset-x-0 bottom-0 h-24 bg-gradient-to-t from-white via-white/80 to-transparent pointer-events-none z-10" />
      </div>

      {/* ─────────────────────────────────────────────────────────────
          2. [하단 화이트 영역]: 타이틀 + 혜택 칩 + 가로배치 요금제 + 결제 버튼
         ───────────────────────────────────────────────────────────── */}
      <div className="relative z-20 -mt-5 flex-1 flex flex-col justify-between px-4 pb-4 pt-1 bg-white space-y-3">
        {/* 헤드라인 타이틀 (참조 이미지: Unlock Unlimited Access) */}
        <div className="text-center pt-1">
          <h2 className="text-xl sm:text-2xl font-black text-slate-900 tracking-tight leading-tight">
            {lang === 'ko'
              ? '상상이 현실이 되는 룸핏 AI 인테리어'
              : lang === 'ja'
              ? '想像が現実になるRoomFit AIインテリア'
              : lang === 'es'
              ? 'Tu imaginación hecha realidad con RoomFit AI'
              : 'Where Imagination Becomes Reality · RoomFit AI'}
          </h2>
          <p className="text-xs text-slate-500 font-medium mt-1 truncate">
            {currentFeature.stepNum}/07 {currentTitle} · {currentSubtitle}
          </p>
        </div>

        {/* 혜택 칩 (Faster Outcomes, No Ads 등 가로 칩 배치) */}
        <div className="flex items-center justify-center gap-2 flex-wrap">
          <div className="flex items-center gap-1.5 rounded-2xl border border-slate-200/90 bg-slate-50/90 px-3 py-1.5 shadow-2xs">
            <span className="text-amber-500 text-xs font-bold">⚡</span>
            <span className="text-xs font-bold text-slate-800">
              {lang === 'ko' ? '빠른 AI 렌더링' : 'Faster Outcomes'}
            </span>
          </div>
          <div className="flex items-center gap-1.5 rounded-2xl border border-slate-200/90 bg-slate-50/90 px-3 py-1.5 shadow-2xs">
            <span className="text-amber-500 text-xs font-bold">🔒</span>
            <span className="text-xs font-bold text-slate-800">
              {lang === 'ko' ? '광고 없는 무제한' : 'No Ads'}
            </span>
          </div>
          <div className="flex items-center gap-1.5 rounded-2xl border border-slate-200/90 bg-slate-50/90 px-3 py-1.5 shadow-2xs">
            <span className="text-amber-500 text-xs font-bold">💎</span>
            <span className="text-xs font-bold text-slate-800">
              {lang === 'ko' ? '4K 초고화질' : 'Ultra 4K HD'}
            </span>
          </div>
        </div>

        {/* 💳 요금제 가로배치 (상품 클릭 시 즉시 1단계 결제창 호출) */}
        <div className="flex flex-col gap-2.5">
          {NEW_APP_PLANS.map((plan) => {
            const isSelected = selectedPlanId === plan.id;
            const pTrans = translations.pricing.plans[plan.id];
            const pName = pTrans?.name[lang] || pTrans?.name['en'] || plan.name;
            const pCredits = pTrans?.creditsText[lang] || pTrans?.creditsText['en'] || plan.creditsText;
            const isPro = plan.id === 'pro';
            const isThisPlanLoading = isProcessingPayment && isSelected;

            return (
              <button
                type="button"
                key={plan.id}
                onClick={() => executePayment(plan)}
                disabled={isProcessingPayment}
                className={`group relative w-full rounded-2xl p-3 sm:p-3.5 text-left transition-all duration-200 cursor-pointer touch-manipulation flex items-center justify-between active:scale-[0.98] disabled:cursor-not-allowed ${
                  isSelected
                    ? 'border-2 border-amber-400 bg-amber-50/40 shadow-md ring-1 ring-amber-400/20'
                    : 'border border-slate-200/90 bg-white hover:border-amber-300 hover:bg-amber-50/20 shadow-xs'
                } ${isProcessingPayment && !isSelected ? 'opacity-60' : ''}`}
              >
                {/* BEST OFFER 뱃지 (프로 팩 상단 우측에 부착, 골드 앰버 그라데이션) */}
                {isPro && (
                  <span className="absolute -top-2.5 right-4 rounded-full bg-gradient-to-r from-amber-500 to-amber-600 px-2.5 py-0.5 text-[9px] font-black uppercase text-white shadow-sm tracking-wider">
                    BEST OFFER
                  </span>
                )}

                {/* 좌측: 주기 설명 및 플랜명 & 크레딧 */}
                <div className="flex flex-col min-w-0 pr-2">
                  <span className="text-[11px] font-medium text-slate-500 leading-tight">
                    {plan.id === 'starter'
                      ? (lang === 'ko' ? '1회 충전 · 30 크레딧' : 'Billed Once · 30 Credits')
                      : plan.id === 'amateur'
                      ? (lang === 'ko' ? '월간 결제 · 1개월 무제한' : 'Billed Monthly · 1 Month Pass')
                      : (lang === 'ko' ? '3개월 일괄 결제 · 3개월 무제한' : 'Billed 3-Months · 3 Months Pass')}
                  </span>
                  <div className="flex items-center gap-2 mt-0.5">
                    <span className={`text-sm sm:text-base font-black ${isSelected ? 'text-slate-950' : 'text-slate-800'}`}>
                      {pName}
                    </span>
                    <span className="text-xs font-bold text-slate-500">
                      ({pCredits})
                    </span>
                  </div>
                </div>

                {/* 우측: 가격 & 즉시 결제 유도 화살표 */}
                <div className="flex items-center gap-2 shrink-0">
                  <div className="flex flex-col items-end">
                    <span className="text-base sm:text-lg font-black text-slate-950 tracking-tight leading-none">
                      {plan.dollarPrice || plan.priceText}
                    </span>
                    <span className="text-[10px] font-medium text-slate-500 mt-0.5">
                      {plan.id === 'starter'
                        ? (lang === 'ko' ? '1회 충전' : 'One-time')
                        : plan.id === 'amateur'
                        ? (lang === 'ko' ? '/ 월' : '/ Month')
                        : (lang === 'ko' ? '월 $6.66 상당' : '$6.66 / mo')}
                    </span>
                  </div>
                  {isThisPlanLoading ? (
                    <span className="flex items-center gap-1.5 rounded-full bg-amber-400 px-2.5 py-1 text-[11px] font-black text-slate-950 shadow-xs whitespace-nowrap">
                      <span className="inline-block h-3 w-3 animate-spin rounded-full border-2 border-slate-950 border-t-transparent" />
                      <span>
                        {lang === 'ko' ? '이동 중...' : lang === 'ja' ? '移動中...' : lang === 'es' ? 'Cargando...' : 'Loading...'}
                      </span>
                    </span>
                  ) : (
                    <span className="flex h-7 w-7 items-center justify-center rounded-full bg-amber-100/80 text-amber-900 group-hover:bg-amber-400 group-hover:text-white transition-all text-xs font-black">
                      ➔
                    </span>
                  )}
                </div>
              </button>
            );
          })}
        </div>

        {/* 🎁 기본 무료 크레딧으로 시작하기 (신규 유저 무료 체험 버튼) */}
        <button
          type="button"
          onClick={handleTryFree}
          className="relative z-30 w-full flex items-center justify-between p-3.5 px-4 rounded-2xl bg-gradient-to-r from-amber-500 via-orange-500 to-amber-600 text-white hover:brightness-105 active:scale-[0.98] transition-all cursor-pointer shadow-lg shadow-orange-500/30 touch-manipulation"
        >
          <div className="flex items-center gap-2.5 min-w-0">
            <span className="text-xl">✨</span>
            <div className="flex flex-col min-w-0 text-left">
              <span className="text-xs sm:text-sm font-black truncate">
                {lang === 'ko' ? '기본 무료 크레딧으로 시작하기' : 'Start with Free Credits'}
              </span>
              <span className="text-[10px] text-amber-100 font-semibold truncate">
                {lang === 'ko' ? '신규 가입 기본 3회 무료 제공! (미션 참여 시 최대 10회 추가)' : '3 free trials included! (Up to 10 with missions)'}
              </span>
            </div>
          </div>
          <span className="shrink-0 rounded-full bg-white/20 backdrop-blur-md px-3 py-1 text-xs font-black shadow-xs whitespace-nowrap">
            {lang === 'ko' ? '지금 체험하기 ➔' : 'Try Now ➔'}
          </span>
        </button>

        {/* 🎁 보너스 미션 섹션: 카톡 공유(+3) 및 스토어 리뷰(+5) */}
        <div className="flex flex-col gap-2 pt-1">
          <div className="flex items-center justify-between px-1">
            <span className="text-[11px] font-black text-slate-800 flex items-center gap-1">
              <span>🎁</span>
              <span>{lang === 'ko' ? '보너스 무료 크레딧 미션 (최대 8회 추가)' : 'Bonus Free Credits (Up to +8)'}</span>
            </span>
            <span className="text-[10px] text-amber-600 font-bold">
              {lang === 'ko' ? '간단 참여 즉시 지급' : 'Instant Reward'}
            </span>
          </div>

          {/* 미션 1: 친구에게 공유하기 (+3) */}
          <button
            type="button"
            onClick={onShareReward}
            disabled={isShareClaimed}
            className={`w-full flex items-center justify-between p-2.5 px-3 rounded-2xl border text-left transition-all touch-manipulation ${
              isShareClaimed
                ? 'bg-slate-50 border-slate-200 opacity-70 cursor-default'
                : 'bg-amber-50/90 border-amber-300 hover:bg-amber-100/80 active:scale-[0.99] cursor-pointer shadow-2xs'
            }`}
          >
            <div className="flex items-center gap-2 min-w-0">
              <span className="text-base">📲</span>
              <div className="flex flex-col min-w-0">
                <span className="text-[11px] font-black text-slate-900 truncate">
                  {lang === 'ko' ? '친구에게 룸핏 공유하기 (+3 크레딧)' : 'Share RoomFit with Friends (+3)'}
                </span>
                <span className="text-[9.5px] font-medium text-slate-500 truncate">
                  {isShareClaimed
                    ? (lang === 'ko' ? '✅ 이미 보너스를 받으셨습니다' : '✅ Reward claimed')
                    : (lang === 'ko' ? '카톡/문자로 링크 1번만 공유하면 3회 즉시 지급!' : 'Share once to get 3 free trials!')}
                </span>
              </div>
            </div>
            <span className={`shrink-0 rounded-full px-2.5 py-0.5 text-[10px] font-black shadow-sm whitespace-nowrap ${
              isShareClaimed
                ? 'bg-slate-200 text-slate-600'
                : 'bg-gradient-to-r from-amber-500 to-orange-500 text-white'
            }`}>
              {isShareClaimed ? (lang === 'ko' ? '지급 완료' : 'Claimed') : (lang === 'ko' ? '공유하고 3회 받기 ➔' : 'Share ➔')}
            </span>
          </button>

          {/* 미션 2: 스토어 리뷰 남기기 (+5) */}
          <button
            type="button"
            onClick={onReviewReward}
            disabled={isReviewClaimed}
            className={`w-full flex items-center justify-between p-2.5 px-3 rounded-2xl border text-left transition-all touch-manipulation ${
              isReviewClaimed
                ? 'bg-slate-50 border-slate-200 opacity-70 cursor-default'
                : 'bg-orange-50/90 border-orange-300 hover:bg-orange-100/80 active:scale-[0.99] cursor-pointer shadow-2xs'
            }`}
          >
            <div className="flex items-center gap-2 min-w-0">
              <span className="text-base">⭐</span>
              <div className="flex flex-col min-w-0">
                <span className="text-[11px] font-black text-slate-900 truncate">
                  {lang === 'ko' ? '스토어 별점 리뷰 남기기 (+5 크레딧)' : 'Leave a Store Review (+5)'}
                </span>
                <span className="text-[9.5px] font-medium text-slate-500 truncate">
                  {isReviewClaimed
                    ? (lang === 'ko' ? '✅ 이미 보너스를 받으셨습니다' : '✅ Reward claimed')
                    : (lang === 'ko' ? '구글 플레이 별점 남기러 가고 5회 즉시 지급!' : 'Rate on Play Store to get 5 free trials!')}
                </span>
              </div>
            </div>
            <span className={`shrink-0 rounded-full px-2.5 py-0.5 text-[10px] font-black shadow-sm whitespace-nowrap ${
              isReviewClaimed
                ? 'bg-slate-200 text-slate-600'
                : 'bg-gradient-to-r from-orange-500 to-amber-600 text-white'
            }`}>
              {isReviewClaimed ? (lang === 'ko' ? '지급 완료' : 'Claimed') : (lang === 'ko' ? '리뷰 쓰고 5회 받기 ➔' : 'Review ➔')}
            </span>
          </button>
        </div>

        {/* 메인 액션 버튼: 연한 금색(Soft Light Gold) 풀와이드 버튼 (금액 미표기) */}
        <div className="space-y-1.5 text-center pt-0.5">
          <button
            type="button"
            onClick={handleContinue}
            disabled={isProcessingPayment}
            className="w-full rounded-2xl bg-gradient-to-r from-[#fae8b2] via-[#f5d580] to-[#e8be57] hover:brightness-105 active:scale-[0.98] py-3.5 sm:py-4 text-slate-950 shadow-lg shadow-amber-400/25 border border-amber-300/60 transition-all cursor-pointer touch-manipulation flex items-center justify-center gap-2 disabled:opacity-70 disabled:cursor-not-allowed font-black text-base sm:text-lg tracking-tight"
          >
            {isProcessingPayment ? (
              <span className="flex items-center gap-2 text-sm font-black text-slate-950">
                <span className="inline-block h-4 w-4 animate-spin rounded-full border-2 border-slate-950 border-t-transparent" />
                {lang === 'ko' ? '결제창 여는 중...' : 'Loading checkout...'}
              </span>
            ) : (
              <span>
                {lang === 'ko'
                  ? '계속하기'
                  : lang === 'ja'
                  ? '続ける'
                  : lang === 'es'
                  ? 'Continuar'
                  : 'Continue'}
              </span>
            )}
          </button>

          {/* 결제 파트너 보안 안내 뱃지 */}
          <div className="flex items-center justify-center gap-1.5 text-[10.5px] font-semibold text-slate-500 pt-0.5">
            <span>🔒</span>
            <span>
              {lang === 'ko'
                ? 'Google Play 인앱결제 · 신용카드 · Apple Pay 안전 결제 지원'
                : 'Google Play Billing · Credit Card · Apple Pay Secure Payment'}
            </span>
          </div>

          {/* 푸터 이용약관 및 자동갱신 안내 링크 (참조 이미지 하단과 동일) */}
          <div className="flex items-center justify-center gap-3 text-[11px] font-medium text-slate-400 pt-1">
            <a href="/terms" target="_blank" className="hover:text-slate-600 underline underline-offset-2">
              {lang === 'ko' ? '이용약관' : 'Terms'}
            </a>
            <span>•</span>
            <span>{lang === 'ko' ? '언제든 해지 가능' : 'Auto Renewal, Cancel Anytime'}</span>
            <span>•</span>
            <a href="/privacy" target="_blank" className="hover:text-slate-600 underline underline-offset-2">
              {lang === 'ko' ? '개인정보처리방침' : 'Privacy'}
            </a>
          </div>

          <p className="text-center text-[9px] text-slate-400 mt-0.5 leading-tight">
            {lang === 'ko'
              ? '※ 프로모션 기간 내 결제 내역은 결제일로부터 30일간 유효하며, 30일 후 잔여분은 자동 소멸됩니다.'
              : lang === 'ja'
              ? '※ プロモーション期間中の購入分は30日間有効で、30日後に残高は自動消滅します。'
              : lang === 'es'
              ? '※ Válido por 30 días a partir de la compra durante la promoción.'
              : '※ Promotional purchases are valid for 30 days from purchase date and expire thereafter.'}
          </p>
        </div>
      </div>
    </div>
  );
}
