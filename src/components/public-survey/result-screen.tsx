import confetti from "canvas-confetti";
import { ChevronRight, RefreshCw, RotateCcw, Sparkle } from "lucide-react";
import {
  Fragment,
  useEffect,
  useLayoutEffect,
  useMemo,
  useRef,
  useState,
  type CSSProperties,
  type ReactNode,
} from "react";
import { ConfirmModal } from "@/components/public-survey/confirm-modal";
import { FloatingBubbles } from "@/components/public-survey/floating-bubbles";
import { asset, PRODUCT_ASSETS } from "@/lib/public-survey/constants";
import { useSurveyContent, type ResultRoutine } from "@/lib/public-survey/content";
import {
  fireRealisticConfetti,
  fireSnowConfetti,
} from "@/lib/public-survey/confetti-effects";
import { recommendChoice, type ChoiceLabel } from "@/lib/public-survey/result";
import { cn } from "@/lib/utils";

interface ResultScreenProps {
  answers: ChoiceLabel[];
  onReset: () => void;
  /** 설문 다시 하기 */
  onRetake: () => void;
  /** 저장된 결과로 다시 연 경우. 등장 연출 없이 바로 보여준다. */
  restored?: boolean;
}

const SNOW_DURATION_MS = 10000;

/** 결과 요소 등장 지연 (ms) */
const ENTER_DELAY = {
  logo: 150,
  card: 350,
  eyebrow: 550,
  headline: 650,
  product: 850,
  productStep: 160,
  desc: 1400,
  keyPoint: 1600,
  footer: 1800,
} as const;

const DESC_FONT_MAX = 20;
const DESC_FONT_MIN = 13;

/** 결과 화면 배경색 (공개 설문·패스 페이지 공용) */
export const RESULT_BACKGROUND = "#fbecef";

/** 설명 박스의 가장 긴 줄이 폭에 맞을 때까지 글자 크기를 0.5px 씩 줄인다. */
function useFitDescFont(deps: unknown) {
  const boxRef = useRef<HTMLDivElement>(null);

  useLayoutEffect(() => {
    const box = boxRef.current;
    if (!box) return;
    const overflows = () =>
      Array.from(box.children).some((line) => line.scrollWidth > line.clientWidth);

    function fit() {
      if (!box) return;
      let size = DESC_FONT_MAX;
      box.style.fontSize = `${size}px`;
      while (size > DESC_FONT_MIN && overflows()) {
        size -= 0.5;
        box.style.fontSize = `${size}px`;
      }
    }

    fit();
    // 웹폰트 로드 후 크기가 달라지므로 한 번 더 맞춘다.
    let cancelled = false;
    void document.fonts.ready.then(() => {
      if (!cancelled) fit();
    });
    return () => {
      cancelled = true;
    };
  }, [deps]);

  return boxRef;
}

interface ResultRoutineBodyProps {
  routine: ResultRoutine;
  /** 제품명 두 줄 허용 여부 */
  wrapProductLabels: boolean;
  /** 등장·장식 애니메이션 사용 여부 */
  animated?: boolean;
  /** 로고와 결과 카드 사이 문구 */
  intro?: ReactNode;
}

/** 결과 화면 본문. 공개 설문과 패스 페이지가 함께 쓴다. */
export function ResultRoutineBody({
  routine,
  wrapProductLabels,
  animated = true,
  intro,
}: ResultRoutineBodyProps) {
  const descBoxRef = useFitDescFont(routine);

  const enter = (className: string, delayMs: number): { className?: string; style?: CSSProperties } =>
    animated ? { className, style: { animationDelay: `${delayMs}ms` } } : {};
  const logoEnter = enter("result-enter-drop", ENTER_DELAY.logo);
  const cardEnter = enter("result-enter", ENTER_DELAY.card);
  const eyebrowEnter = enter("result-enter", ENTER_DELAY.eyebrow);
  const headlineEnter = enter("result-enter", ENTER_DELAY.headline);
  const descEnter = enter("result-enter", ENTER_DELAY.desc);
  const keyPointEnter = enter("result-enter", ENTER_DELAY.keyPoint);
  const footerEnter = enter("result-enter-fade", ENTER_DELAY.footer);

  return (
    <>
      <div
        className={cn("relative z-10 flex w-full shrink-0 items-center justify-center", logoEnter.className)}
        style={logoEnter.style}
      >
        <div className={cn("relative w-[616px]", animated && "result-logo-float")}>
          <img
            src="/MFC-logo.png"
            alt="My First Collagen"
            className="block w-full"
            draggable={false}
          />
        </div>
        <img
          src={asset("assets/heart.png")}
          alt=""
          aria-hidden="true"
          draggable={false}
          className="absolute top-[48px] left-[46px] size-[56px] -rotate-[15deg]"
        />
        <img
          src={asset("assets/heart.png")}
          alt=""
          aria-hidden="true"
          draggable={false}
          className="absolute top-[42px] right-[10px] size-[92px] rotate-[18deg]"
        />
      </div>

      {intro}

      <div
        className={cn(
          "relative z-10 w-[738px] shrink-0",
          intro ? "mt-12" : "mt-8",
          cardEnter.className,
        )}
        style={cardEnter.style}
      >
        <img
          src={asset("assets/star-top-right.png")}
          alt=""
          aria-hidden="true"
          draggable={false}
          className="absolute -top-12 -right-10 z-0 size-[136px] rotate-[12deg]"
        />
        <img
          src={asset("assets/star-bottom-left.png")}
          alt=""
          aria-hidden="true"
          draggable={false}
          className="absolute -bottom-7 -left-7 z-0 size-[108px] -rotate-[12deg]"
        />
        <img
          src={asset("assets/star-bottom-right.png")}
          alt=""
          aria-hidden="true"
          draggable={false}
          className="absolute -right-6 -bottom-5 z-0 size-[84px] rotate-[15deg]"
        />

        <div className="relative z-10 rounded-[40px] bg-white/40 px-12 pt-14 pb-12 shadow-[0_24px_60px_-30px_rgba(220,120,150,0.4)] ring-1 ring-white/50">
          <img
            src={asset("assets/smile.png")}
            alt=""
            aria-hidden="true"
            draggable={false}
            className="absolute -top-7 -left-5 z-20 size-[58px]"
          />

          <div className="flex flex-col items-center gap-2 text-center">
            <p
              className={cn("text-[24px] font-medium text-foreground", eyebrowEnter.className)}
              style={eyebrowEnter.style}
            >
              {routine.eyebrow}
            </p>
            <h2
              className={cn(
                "text-[34px] leading-tight font-black text-balance text-foreground",
                headlineEnter.className,
              )}
              style={headlineEnter.style}
            >
              <span className="box-decoration-clone bg-black/[0.07] px-2 py-1">
                {routine.headline}
              </span>
            </h2>
          </div>

          <div className="relative mt-9 flex items-start justify-center gap-1">
            <img
              src={asset("assets/glowy-girl.png")}
              alt=""
              aria-hidden="true"
              draggable={false}
              className="pointer-events-none absolute -top-3 right-0 -z-10 w-[94px] opacity-80"
            />
            {routine.products.map((product, i) => {
              const productAsset = PRODUCT_ASSETS[product.key];
              const productDelay = ENTER_DELAY.product + i * ENTER_DELAY.productStep;
              const arrow = enter("result-enter-fade", productDelay - ENTER_DELAY.productStep / 2);
              const item = enter("result-enter-pop", productDelay);
              return (
                <Fragment key={`${product.key}-${i}`}>
                  {i > 0 && (
                    <div
                      className={cn(
                        "flex h-[180px] items-center",
                        wrapProductLabels ? "mt-[64px]" : "mt-[40px]",
                        arrow.className,
                      )}
                      style={arrow.style}
                    >
                      <span className="flex size-10 items-center justify-center rounded-full bg-event-primary/15 text-event-primary">
                        <ChevronRight className="size-6" />
                      </span>
                    </div>
                  )}
                  <div
                    className={cn("flex w-[180px] flex-col items-center gap-3", item.className)}
                    style={item.style}
                  >
                    {/* 영어 제품명은 두 줄까지 허용한다. */}
                    <p
                      className={cn(
                        "text-center font-bold text-event-primary",
                        wrapProductLabels
                          ? "flex h-[52px] w-full items-end justify-center text-[19px] leading-[26px] text-balance"
                          : "h-7 text-[20px] leading-7 whitespace-nowrap",
                      )}
                    >
                      {product.label}
                    </p>
                    <div className="flex h-[180px] items-end justify-center">
                      <img
                        src={productAsset.src}
                        alt={product.label}
                        draggable={false}
                        className="w-auto object-contain"
                        style={{ height: productAsset.height }}
                      />
                    </div>
                  </div>
                </Fragment>
              );
            })}
          </div>

          <div
            ref={descBoxRef}
            className={cn(
              "result-desc-box mt-8 rounded-[26px] px-6 py-6 text-center leading-relaxed text-white",
              descEnter.className,
            )}
            style={descEnter.style}
          >
            {routine.description.map((line, li) => (
              <p key={li} className="overflow-hidden whitespace-nowrap">
                {line.map((run, ri) => (
                  <span
                    key={ri}
                    className={run.bold ? "font-bold" : "font-normal"}
                  >
                    {run.text}
                  </span>
                ))}
              </p>
            ))}
          </div>

          <div
            className={cn("mt-7 flex flex-col items-center gap-2", keyPointEnter.className)}
            style={keyPointEnter.style}
          >
            <div className="flex items-center gap-2.5">
              <Sparkle
                aria-hidden="true"
                className={cn("size-5 fill-[#f6a0bd] text-[#f6a0bd]", animated && "result-twinkle")}
              />
              <p
                className="result-keypoint-title text-[26px] font-black tracking-wide"
                style={animated ? undefined : { animation: "none" }}
              >
                KEY POINT
              </p>
              <Sparkle
                aria-hidden="true"
                className={cn("size-5 fill-[#f6a0bd] text-[#f6a0bd]", animated && "result-twinkle")}
                style={{ animationDelay: "1.1s" }}
              />
            </div>
            <p className="flex flex-wrap items-center justify-center gap-x-3 gap-y-1 text-[23px] font-bold text-event-primary">
              {routine.keyPoints.map((keyPoint, i) => (
                <Fragment key={keyPoint}>
                  {i > 0 && <span className="text-event-primary/40">|</span>}
                  <span>{keyPoint}</span>
                </Fragment>
              ))}
            </p>
          </div>
        </div>
      </div>

      <div
        aria-hidden="true"
        className={cn(
          "relative z-10 mt-9 h-[72px] w-[236px] shrink-0",
          footerEnter.className,
        )}
        style={{
          ...footerEnter.style,
          backgroundColor: "#e15d86",
          WebkitMaskImage: `url(${asset("biodance-logo.webp")})`,
          maskImage: `url(${asset("biodance-logo.webp")})`,
          WebkitMaskRepeat: "no-repeat",
          maskRepeat: "no-repeat",
          WebkitMaskPosition: "center",
          maskPosition: "center",
          WebkitMaskSize: "contain",
          maskSize: "contain",
        }}
      />
    </>
  );
}

/** 공개 설문 결과 화면 */
export function ResultScreen({ answers, onReset, onRetake, restored = false }: ResultScreenProps) {
  const choice = useMemo(() => recommendChoice(answers), [answers]);
  const t = useSurveyContent();
  const routine = t.routines[choice];
  const [confirmingReset, setConfirmingReset] = useState(false);
  const confettiCanvasRef = useRef<HTMLCanvasElement>(null);

  // 저장된 결과로 다시 연 경우에는 confetti 를 생략한다.
  useEffect(() => {
    const canvas = confettiCanvasRef.current;
    if (!canvas || restored) return;

    const instance = confetti.create(canvas, { resize: true, useWorker: true });
    let cancelled = false;

    fireRealisticConfetti(instance);
    fireSnowConfetti(instance, SNOW_DURATION_MS, () => cancelled);

    return () => {
      cancelled = true;
      instance.reset();
    };
  }, [restored]);

  return (
    <div
      className="relative flex h-full w-full flex-col items-center justify-center overflow-hidden break-keep"
      style={{ background: RESULT_BACKGROUND }}
    >
      <FloatingBubbles />

      <ResultRoutineBody
        routine={routine}
        wrapProductLabels={t.wrapProductLabels}
        animated={!restored}
      />

      <div
        style={restored ? undefined : { animationDelay: `${ENTER_DELAY.footer}ms` }}
        className={cn("relative z-10 mt-4 flex shrink-0 items-center gap-3", !restored && "result-enter-fade")}
      >
        <button
          type="button"
          onClick={onRetake}
          className="flex items-center gap-2 rounded-full bg-event-primary px-7 py-2.5 text-[18px] font-bold text-event-primary-foreground shadow-[0_6px_16px_-8px_var(--event-primary)] transition-transform active:scale-95"
        >
          <RefreshCw className="size-4.5" />
          {t.nav.retake}
        </button>
        <button
          type="button"
          onClick={() => setConfirmingReset(true)}
          className="flex items-center gap-2 rounded-full border border-event-primary/20 bg-white/40 px-6 py-2.5 text-[18px] font-medium text-event-primary/65 transition-colors active:bg-white/70 active:text-event-primary"
        >
          <RotateCcw className="size-4.5" />
          {t.restartConfirm.confirm}
        </button>
      </div>

      <canvas
        ref={confettiCanvasRef}
        className="pointer-events-none absolute inset-0 z-40 h-full w-full"
      />

      {!restored && (
        <div
          className="result-whiteout pointer-events-none absolute inset-0 z-50 bg-white"
          aria-hidden="true"
        />
      )}

      {confirmingReset && (
        <ConfirmModal
          message={t.restartConfirm.message}
          description={t.restartConfirm.description}
          confirmLabel={t.restartConfirm.confirm}
          cancelLabel={t.restartConfirm.cancel}
          onConfirm={onReset}
          onCancel={() => setConfirmingReset(false)}
        />
      )}
    </div>
  );
}
