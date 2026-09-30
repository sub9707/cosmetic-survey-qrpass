import { useCallback, useEffect, useSyncExternalStore } from "react";
import type { ConsentDoc } from "@/lib/consent-terms";
import { PRIVACY_CONSENT } from "@/lib/consent-terms";
import type { ChoiceLabel } from "@/lib/constants";
import type { ProductKey } from "@/lib/public-survey/constants";
import type { ResultRoutine } from "@/lib/public-survey/content";
import { KO_CONTENT } from "@/lib/public-survey/content/ko";
import type { EventSurveyQuestion } from "@/types/event";

/**
 * 고객 퍼널(학교 링크 → 설문 → 제출 → 알림톡 패스) 화면 언어.
 * 번역 원문은 키오스크(biodance-kiosk-revised/src/renderer/src/lib/{i18n,questions,results}).
 *
 * 화면 문구만 바뀐다 — 서버로 보내는 값(문항 id·선택지 라벨 A~D)은 언어와 무관하므로
 * DB 에 쌓이는 응답·통계는 한국어로 참여한 것과 완전히 같다. 언어 자체도 저장하지 않는다.
 */
export const LANGS = ["ko", "zh", "ja", "en"] as const;
export type Lang = (typeof LANGS)[number];

/** 각 언어 사용자가 자기 언어를 바로 알아보도록 그 언어로 적는다. */
export const LANG_LABELS: Record<Lang, string> = {
  ko: "한국어",
  zh: "中文",
  ja: "日本語",
  en: "English",
};

/** <html lang> — 한자 글꼴·줄바꿈 규칙이 언어에 맞게 적용된다 (globals.css 의 :lang 규칙). */
const HTML_LANG: Record<Lang, string> = { ko: "ko", zh: "zh-CN", ja: "ja", en: "en" };

/** 날짜 표기 로캘 (시각은 언제나 KST). */
export const DATE_LOCALE: Record<Lang, string> = { ko: "ko-KR", zh: "zh-CN", ja: "ja-JP", en: "en-US" };

// ---- 선택 언어 보관 ----
// 링크 → 설문 → 제출이 서로 다른 라우트라 언어를 페이지 밖에 둔다. localStorage 에 남겨서
// 같은 브라우저로 패스 페이지를 다시 열어도 고른 언어가 유지된다.

const STORAGE_KEY = "qr-pass:lang";
const listeners = new Set<() => void>();

function isLang(value: unknown): value is Lang {
  return typeof value === "string" && (LANGS as readonly string[]).includes(value);
}

/** 고른 적이 없으면 기기 언어를 따른다 (알림톡 인앱 브라우저처럼 저장소가 다른 경우 대비). */
function detectLang(): Lang {
  try {
    const stored = window.localStorage.getItem(STORAGE_KEY);
    if (isLang(stored)) return stored;
  } catch {
    // 저장소 차단(사생활 보호 모드 등) — 기기 언어로 넘어간다.
  }
  const prefix = (navigator.language || "ko").slice(0, 2).toLowerCase();
  return isLang(prefix) ? prefix : "ko";
}

let current: Lang | null = null;

function getLang(): Lang {
  if (current === null) current = typeof window === "undefined" ? "ko" : detectLang();
  return current;
}

function setLang(lang: Lang) {
  current = lang;
  try {
    window.localStorage.setItem(STORAGE_KEY, lang);
  } catch {
    // 저장 실패는 무시 — 이번 방문 동안은 메모리 값으로 유지된다.
  }
  listeners.forEach((l) => l());
}

function subscribe(listener: () => void) {
  listeners.add(listener);
  return () => listeners.delete(listener);
}

/** 현재 고객 화면 언어와 변경 함수. */
export function useLang(): [Lang, (lang: Lang) => void] {
  const lang = useSyncExternalStore(subscribe, getLang, () => "ko" as Lang);
  return [lang, useCallback(setLang, [])];
}

/**
 * 고객 화면이 떠 있는 동안 <html lang> 을 현재 언어로 맞춘다 —
 * 중국어·일본어 글꼴/줄바꿈 규칙과 브라우저 번역 제안이 이 값을 따른다.
 * 고객 화면 공통 레이아웃(PageContainer) 한 곳에서만 부른다.
 */
export function useHtmlLang(lang: Lang) {
  useEffect(() => {
    const root = document.documentElement;
    const previous = root.lang;
    root.lang = HTML_LANG[lang];
    return () => {
      root.lang = previous;
    };
  }, [lang]);
}

// ---- 화면 문구 ----

interface RecommendationText {
  /** 헤드라인 앞 줄 */
  lead: string;
  /** 헤드라인 바로 뒤에 붙는 말 (헤드라인 끝의 느낌표는 떼고 붙인다) */
  after: string;
}

export interface CustomerText {
  languageLabel: string;
  landingCta: string;
  back: string;
  closed: {
    beforeStartTitle: string;
    fullTitle: string;
    closedTitle: string;
    startsAt: (date: string) => string;
    pleaseWait: string;
    full: (school: string, limit: string) => string;
    closedAt: (school: string, date: string | null) => string;
    seeYou: string;
    reopenPass: string;
  };
  form: {
    headline: string;
    subline: string;
    name: string;
    namePlaceholder: string;
    phone: string;
    fastEntry: [string, string];
    privacyConsent: string;
    viewTerms: string;
    confirm: string;
    submit: string;
    submitting: string;
    sentNote: string;
    waitNote: [string, string];
    errors: {
      name: string;
      phone: string;
      privacy: string;
      surveyFirst: string;
      surveyMissing: string;
      duplicate: string;
      rateLimited: string;
      botCheck: string;
      invalidLink: string;
      generic: string;
    };
  };
  pass: {
    issued: [string, string];
    checkKakao: string;
    qrLabel: string;
    checkedIn: [string, string];
    customerNo: string;
    showStaff: [string, string];
    reopen: string;
    notReceivedTitle: string;
    /** 가운데 굵게 강조되는 조각을 기준으로 앞/강조/뒤 */
    notReceivedBody: [string, string, string];
    checkedInAlert: string;
    recommendation: RecommendationText;
    /** 입장 처리 후 결과 화면 머리말 (예: "홍길동님에게 추천드리는 콜라겐 루틴은") */
    resultIntro: (name: string) => string;
  };
  consent: ConsentDoc;
}

export const CUSTOMER_TEXT: Record<Lang, CustomerText> = {
  ko: {
    languageLabel: "언어 선택",
    landingCta: "나에게 맞는 콜라겐 루틴 찾기",
    back: "이전",
    closed: {
      beforeStartTitle: "아직 참여 기간이 아니에요",
      fullTitle: "선착순 모집이 마감되었어요",
      closedTitle: "이미 종료된 설문이에요",
      startsAt: (date) => `${date}부터 참여하실 수 있어요.`,
      pleaseWait: "조금만 기다려주세요!",
      full: (school, limit) => `아쉽게도 ${school} 배정 인원 ${limit}명이 모두 찼습니다.`,
      closedAt: (school, date) => `${school} 참여 기간이\n${date ? `${date}에 ` : ""}마감되었어요.`,
      seeYou: "다음 기회에 만나요!",
      reopenPass: "이미 발급받으신 패스는 카카오톡에서 다시 열어보실 수 있어요.",
    },
    form: {
      headline: "분석 완료!",
      subline: "'나만의 첫 콜라겐 루틴이 준비되었어요!'",
      name: "이름",
      namePlaceholder: "이름을 입력해주세요",
      phone: "연락처",
      fastEntry: ["현장에서 카카오톡 패스만 보여주시면", "대기표 없이 즉시 입장 가능합니다."],
      privacyConsent: "[필수] 개인정보 수집 및 이용 동의 (디지털 패스 발송 목적)",
      viewTerms: "보기",
      confirm: "확인",
      submit: "카카오톡으로 Fast Track 패스 받기",
      submitting: "카카오톡 패스 발송 중...",
      sentNote: "*입장용 바코드가 포함된 카카오톡 알림톡이 즉시 발송됩니다.",
      waitNote: ["잠시만 기다려주세요. 발송까지 몇 초 걸릴 수 있어요.", "화면을 닫거나 새로고침하지 마세요."],
      errors: {
        name: "이름을 입력해주세요.",
        phone: "휴대폰 번호 형식을 확인해주세요.",
        privacy: "개인정보 수집·이용에 동의해주세요.",
        surveyFirst: "설문을 먼저 진행해주세요.",
        surveyMissing: "설문 응답을 찾을 수 없어요. 처음부터 다시 진행해주세요.",
        duplicate: "이미 이 전화번호로 등록되어 있어요. 발급받은 카카오톡 패스를 확인해주세요.",
        rateLimited: "요청이 너무 잦아요. 잠시 후 다시 시도해주세요.",
        botCheck: "자동 입력 방지 확인에 실패했어요. 새로고침 후 다시 시도해주세요.",
        invalidLink: "유효하지 않은 참여 링크예요. 커뮤니티에 안내된 링크로 다시 접속해주세요.",
        generic: "제출 중 문제가 발생했어요. 잠시 후 다시 시도해주세요.",
      },
    },
    pass: {
      issued: ["디지털 패스가", "발급되었습니다"],
      checkKakao: "카카오톡 알림톡을 확인해주세요.",
      qrLabel: "입장용 QR",
      checkedIn: ["입장 처리된", "QR 코드입니다"],
      customerNo: "고객번호",
      showStaff: ["팝업 행사장 입구에서", "스태프에게 이 화면을 제시해주세요."],
      reopen: "이 화면을 캡처해두시거나, 카카오톡으로 받으신 링크로 다시 여실 수 있어요.",
      notReceivedTitle: "카카오톡 알림톡을 받지 못하셨나요?",
      notReceivedBody: [
        "알림톡은 보통 바로 도착하지만, 최대 1~2분 정도 늦어질 수 있어요. 그 이후에도 오지 않더라도 걱정하지 마세요. 이 화면이 보인다면 ",
        "신청은 이미 완료된 상태",
        "예요. 현장 스태프에게 이름과 연락처를 말씀해주시면 확인 후 입장을 도와드립니다.",
      ],
      checkedInAlert: "입장 처리되었습니다",
      recommendation: { lead: "추천하는 콜라겐 루틴은", after: "입니다!" },
      resultIntro: (name) => `${name}님에게 추천드리는 콜라겐 루틴은`,
    },
    consent: PRIVACY_CONSENT,
  },
  zh: {
    languageLabel: "选择语言",
    landingCta: "找到我的专属胶原蛋白护肤法",
    back: "上一步",
    closed: {
      beforeStartTitle: "还未到参与时间",
      fullTitle: "名额已满",
      closedTitle: "问卷已结束",
      startsAt: (date) => `${date}起即可参与。`,
      pleaseWait: "请稍候！",
      full: (school, limit) => `很遗憾，${school}的${limit}个名额已全部报满。`,
      closedAt: (school, date) => `${school}的参与期间\n${date ? `已于${date}` : "已"}结束。`,
      seeYou: "下次再见！",
      reopenPass: "已领取的通行证可在KakaoTalk中重新打开。",
    },
    form: {
      headline: "分析完成！",
      subline: "'专属于你的第一个胶原蛋白护肤法已准备好！'",
      name: "姓名",
      namePlaceholder: "请输入姓名",
      phone: "手机号",
      fastEntry: ["在现场出示KakaoTalk通行证，", "无需排队即可立即入场。"],
      privacyConsent: "[必选] 同意收集及使用个人信息（用于发送数字通行证）",
      viewTerms: "查看",
      confirm: "确定",
      submit: "通过KakaoTalk领取Fast Track通行证",
      submitting: "正在发送KakaoTalk通行证...",
      sentNote: "*包含入场二维码的KakaoTalk通知将立即发送。",
      waitNote: ["请稍候，发送可能需要几秒钟。", "请勿关闭或刷新页面。"],
      errors: {
        name: "请输入姓名。",
        phone: "请确认手机号格式（仅限韩国手机号）。",
        privacy: "请同意收集及使用个人信息。",
        surveyFirst: "请先完成问卷。",
        surveyMissing: "找不到问卷回答，请从头重新开始。",
        duplicate: "该手机号已登记。请查看已收到的KakaoTalk通行证。",
        rateLimited: "请求过于频繁，请稍后再试。",
        botCheck: "人机验证失败，请刷新页面后重试。",
        invalidLink: "参与链接无效，请通过社区公告的链接重新访问。",
        generic: "提交时出现问题，请稍后再试。",
      },
    },
    pass: {
      issued: ["数字通行证", "已发放"],
      checkKakao: "请查看KakaoTalk通知。",
      qrLabel: "入场二维码",
      checkedIn: ["该二维码", "已完成入场"],
      customerNo: "顾客编号",
      showStaff: ["请在快闪店入口处", "向工作人员出示此页面。"],
      reopen: "您可以截图保存此页面，或通过KakaoTalk收到的链接重新打开。",
      notReceivedTitle: "没有收到KakaoTalk通知？",
      notReceivedBody: [
        "通知通常会立即送达，但最多可能延迟1~2分钟。即使之后仍未收到也请不要担心。如果您能看到此页面，说明",
        "申请已经完成",
        "。请向现场工作人员告知姓名和手机号，确认后即可协助您入场。",
      ],
      checkedInAlert: "已完成入场",
      recommendation: { lead: "为您推荐的胶原蛋白护肤法是", after: "！" },
      resultIntro: (name) => `为${name}推荐的胶原蛋白护肤法是`,
    },
    consent: {
      title: "个人信息收集及使用同意（必选）",
      intro: "BIODANCE（以下简称“公司”）为办理活动参与申请及现场入场管理，按如下方式收集和使用个人信息。",
      sections: [
        { heading: "收集项目", lines: ["姓名、手机号码、问卷回答内容"] },
        {
          heading: "收集及使用目的",
          lines: ["确认活动参与申请人身份及现场入场（签到）管理", "发送入场券（KakaoTalk通知·二维码）"],
        },
        { heading: "保存及使用期限", lines: ["保存至活动结束后90天，期满后立即销毁。"] },
        { heading: "委托处理", lines: ["受托方：HOWDOYOUDO Inc.", "委托业务：发送入场券通知（短信/KakaoTalk）"] },
      ],
      footer: "您可以不同意上述个人信息的收集和使用，但如不同意，将无法申请参加活动及领取入场券。",
    },
  },
  ja: {
    languageLabel: "言語選択",
    landingCta: "私に合うコラーゲンルーティン診断",
    back: "戻る",
    closed: {
      beforeStartTitle: "まだ参加期間ではありません",
      fullTitle: "先着順の募集は終了しました",
      closedTitle: "このアンケートは終了しました",
      startsAt: (date) => `${date}から参加できます。`,
      pleaseWait: "もう少しお待ちください！",
      full: (school, limit) => `申し訳ありません。${school}の定員${limit}名に達しました。`,
      closedAt: (school, date) => `${school}の参加期間は\n${date ? `${date}に` : ""}終了しました。`,
      seeYou: "また次の機会にお会いしましょう！",
      reopenPass: "発行済みのパスはKakaoTalkから再度開けます。",
    },
    form: {
      headline: "分析完了！",
      subline: "「私だけの初めてのコラーゲンルーティンが完成しました！」",
      name: "名前",
      namePlaceholder: "お名前を入力してください",
      phone: "電話",
      fastEntry: ["会場でKakaoTalkパスを見せるだけで", "整理券なしですぐに入場できます。"],
      privacyConsent: "[必須] 個人情報の収集・利用に同意（デジタルパス送信のため）",
      viewTerms: "表示",
      confirm: "OK",
      submit: "KakaoTalkでFast Trackパスを受け取る",
      submitting: "KakaoTalkパスを送信中...",
      sentNote: "*入場用QRコード付きのKakaoTalk通知がすぐに送信されます。",
      waitNote: ["少々お待ちください。送信まで数秒かかる場合があります。", "画面を閉じたり更新したりしないでください。"],
      errors: {
        name: "お名前を入力してください。",
        phone: "電話番号の形式をご確認ください（韓国の携帯番号のみ）。",
        privacy: "個人情報の収集・利用に同意してください。",
        surveyFirst: "先にアンケートにお答えください。",
        surveyMissing: "アンケートの回答が見つかりません。最初からやり直してください。",
        duplicate: "この電話番号はすでに登録されています。受け取ったKakaoTalkパスをご確認ください。",
        rateLimited: "リクエストが多すぎます。しばらくしてから再度お試しください。",
        botCheck: "自動入力防止の確認に失敗しました。ページを更新して再度お試しください。",
        invalidLink: "無効な参加リンクです。コミュニティで案内されたリンクから再度アクセスしてください。",
        generic: "送信中に問題が発生しました。しばらくしてから再度お試しください。",
      },
    },
    pass: {
      issued: ["デジタルパスが", "発行されました"],
      checkKakao: "KakaoTalkの通知をご確認ください。",
      qrLabel: "入場用QR",
      checkedIn: ["入場済みの", "QRコードです"],
      customerNo: "お客様番号",
      showStaff: ["ポップアップ会場の入口で", "スタッフにこの画面をご提示ください。"],
      reopen: "この画面をスクリーンショットで保存するか、KakaoTalkで受け取ったリンクから再度開けます。",
      notReceivedTitle: "KakaoTalkの通知が届きませんか？",
      notReceivedBody: [
        "通知は通常すぐに届きますが、最大1〜2分ほど遅れる場合があります。それでも届かなくてもご安心ください。この画面が表示されていれば",
        "お申し込みはすでに完了",
        "しています。会場スタッフにお名前と電話番号をお伝えいただければ、確認のうえ入場をご案内します。",
      ],
      checkedInAlert: "入場処理されました",
      recommendation: { lead: "おすすめのコラーゲンルーティンは", after: "です！" },
      resultIntro: (name) => `${name}さんにおすすめのコラーゲンルーティンは`,
    },
    consent: {
      title: "個人情報の収集・利用への同意（必須）",
      intro:
        "BIODANCE（以下「会社」）は、イベント参加申込および会場入場管理のため、以下のとおり個人情報を収集・利用します。",
      sections: [
        { heading: "収集項目", lines: ["氏名、携帯電話番号、アンケート回答内容"] },
        {
          heading: "収集・利用目的",
          lines: ["イベント参加申込者の本人確認および会場入場（チェックイン）管理", "入場券（KakaoTalk通知・QR）の送信"],
        },
        { heading: "保有・利用期間", lines: ["イベント終了後90日まで保管し、期間経過後は遅滞なく破棄します。"] },
        {
          heading: "処理の委託",
          lines: ["受託者：HOWDOYOUDO Inc.", "委託業務：入場券通知（SMS/KakaoTalk）の送信"],
        },
      ],
      footer:
        "上記の個人情報の収集・利用に同意しないこともできますが、同意しない場合はイベント参加申込および入場券の発行が制限されます。",
    },
  },
  en: {
    languageLabel: "Language",
    landingCta: "Find My Collagen Routine",
    back: "Back",
    closed: {
      beforeStartTitle: "The survey hasn't started yet",
      fullTitle: "All spots have been filled",
      closedTitle: "This survey has ended",
      startsAt: (date) => `You can join from ${date}.`,
      pleaseWait: "Please check back soon!",
      full: (school, limit) => `Sorry, all ${limit} spots for ${school} have been filled.`,
      closedAt: (school, date) => `Registration for ${school}\nclosed${date ? ` on ${date}` : ""}.`,
      seeYou: "See you next time!",
      reopenPass: "If you already have a pass, you can reopen it in KakaoTalk.",
    },
    form: {
      headline: "Analysis Complete!",
      subline: "'Your first collagen routine is ready!'",
      name: "Name",
      namePlaceholder: "Enter your name",
      phone: "Phone",
      fastEntry: ["Just show your KakaoTalk pass on site", "for instant entry with no waiting."],
      privacyConsent: "[Required] Consent to collection and use of personal information (to send your digital pass)",
      viewTerms: "View",
      confirm: "OK",
      submit: "Get My Fast Track Pass via KakaoTalk",
      submitting: "Sending your KakaoTalk pass...",
      sentNote: "*A KakaoTalk message with your entry QR code will be sent right away.",
      waitNote: ["Please wait. Sending may take a few seconds.", "Don't close or refresh this page."],
      errors: {
        name: "Please enter your name.",
        phone: "Please check your phone number (Korean mobile numbers only).",
        privacy: "Please agree to the collection and use of personal information.",
        surveyFirst: "Please complete the survey first.",
        surveyMissing: "We couldn't find your survey answers. Please start over.",
        duplicate: "This phone number is already registered. Please check the KakaoTalk pass you received.",
        rateLimited: "Too many requests. Please try again in a moment.",
        botCheck: "The bot check failed. Please refresh the page and try again.",
        invalidLink: "This link is invalid. Please use the link shared in your community.",
        generic: "Something went wrong. Please try again in a moment.",
      },
    },
    pass: {
      issued: ["Your digital pass", "has been issued"],
      checkKakao: "Please check your KakaoTalk message.",
      qrLabel: "Entry QR",
      checkedIn: ["This QR code has", "already been used"],
      customerNo: "Customer No.",
      showStaff: ["Please show this screen to the staff", "at the pop-up store entrance."],
      reopen: "Take a screenshot of this page, or reopen it from the link in your KakaoTalk message.",
      notReceivedTitle: "Didn't get the KakaoTalk message?",
      notReceivedBody: [
        "Messages usually arrive right away but can take up to 1–2 minutes. Even if it still doesn't arrive, don't worry. If you can see this page, ",
        "your registration is already complete",
        ". Just tell the on-site staff your name and phone number, and they'll help you enter.",
      ],
      checkedInAlert: "Checked in",
      recommendation: { lead: "Your recommended collagen routine is", after: "!" },
      resultIntro: (name) => `${name}, your recommended collagen routine is`,
    },
    consent: {
      title: "Consent to Collection and Use of Personal Information (Required)",
      intro:
        "BIODANCE (the \"Company\") collects and uses personal information as follows to process event registration and manage on-site entry.",
      sections: [
        { heading: "Items Collected", lines: ["Name, mobile phone number, survey responses"] },
        {
          heading: "Purpose of Collection and Use",
          lines: [
            "Identity verification of registrants and on-site entry (check-in) management",
            "Sending entry passes (KakaoTalk message and QR code)",
          ],
        },
        {
          heading: "Retention Period",
          lines: ["Retained for 90 days after the event ends, then destroyed without delay."],
        },
        {
          heading: "Outsourcing",
          lines: ["Processor: HOWDOYOUDO Inc.", "Task: Sending entry pass messages (SMS/KakaoTalk)"],
        },
      ],
      footer:
        "You may refuse to consent to the above, but if you do not consent, event registration and entry pass issuance will be restricted.",
    },
  },
};

/** 현재 언어의 고객 화면 문구. */
export function useCustomerText(): CustomerText {
  return CUSTOMER_TEXT[useLang()[0]];
}

// ---- 추천 루틴 (패스 화면 결과) ----

/** 결과 루틴의 제품 3단계 — 언어와 무관하다 (키오스크 RESULT_ROUTINES 와 같다). */
const ROUTINE_PRODUCTS: Record<ChoiceLabel, ProductKey[]> = {
  A: ["bubbleBooster", "serum", "cream"],
  B: ["tonerPad", "serum", "jellyMist"],
  C: ["eyePatch", "serum", "jellyMist"],
  D: ["tonerPad", "serum", "maskPack"],
};

/** 제품명은 억지로 옮기지 않고 중국어·일본어 화면에서도 영어 이름을 그대로 쓴다 (키오스크와 같다). */
const EN_PRODUCT_NAMES: Record<ProductKey, string> = {
  bubbleBooster: "Bubble Booster",
  tonerPad: "Collagen Toner Pad",
  serum: "Collagen Serum",
  cream: "Collagen Cream",
  jellyMist: "Collagen Jelly Mist",
  eyePatch: "Collagen Eye Patch",
  maskPack: "Collagen Mask",
};

type RoutineCopy = Omit<ResultRoutine, "products">;

/** 한국어 외 결과 문구 (키오스크 RESULT_COPY). 한국어는 공개 설문 콘텐츠(KO_CONTENT)를 그대로 쓴다. */
const ROUTINE_COPY: Record<Exclude<Lang, "ko">, Record<ChoiceLabel, RoutineCopy>> = {
  zh: {
    A: {
      eyebrow: "今天素颜DAY！",
      headline: "素颜也发光的水润胶原蛋白护肤法！",
      description: [
        [{ text: "不化妆的日子，专注肌肤本身的状态！" }],
        [{ text: "用涂抹式面膜Bubble Booster轻松护理", bold: true }, { text: "，" }],
        [{ text: "再用Serum和Cream补水保湿", bold: true }, { text: "，打造Q弹水润的肌肤吧。" }],
      ],
      keyPoints: ["补水保湿", "日常护理", "Q弹肌肤"],
    },
    B: {
      eyebrow: "轻妆日常DAY！",
      headline: "每天都服帖的胶原蛋白护肤法！",
      description: [
        [{ text: "即使是淡妆，上妆前的肌肤准备也必不可少！" }],
        [
          { text: "用Toner Pad整理肌理", bold: true },
          { text: "，" },
          { text: "用Serum打造Q弹肌肤", bold: true },
          { text: "，" },
        ],
        [{ text: "再用Mist随时保持水润", bold: true }, { text: "的肌肤状态吧。" }],
      ],
      keyPoints: ["整理肌理", "日常服帖", "补水充电"],
    },
    C: {
      eyebrow: "今天是全妆DAY！",
      headline: "为全妆打造的Q弹胶原蛋白护肤法",
      description: [
        [{ text: "全妆的日子，细节也要准备到位！" }],
        [
          { text: "用Eye Patch集中护理眼周", bold: true },
          { text: "，" },
          { text: "用Serum让肌肤Q弹", bold: true },
          { text: "，" },
        ],
        [{ text: "外出时用Jelly Mist随时随地水润焕新", bold: true }, { text: "吧。" }],
      ],
      keyPoints: ["眼周集中护理", "妆前肌肤准备", "随时焕新"],
    },
    D: {
      eyebrow: "明天是超重要的D-DAY！",
      headline: "集中打造服帖妆容的胶原蛋白护肤法！",
      description: [
        [{ text: "明天的服帖妆容从今晚开始！" }],
        [
          { text: "用Toner Pad整理肌理", bold: true },
          { text: "，" },
          { text: "用Serum补充弹润", bold: true },
          { text: "，" },
        ],
        [{ text: "再用Mask集中护理", bold: true }, { text: "，为明天的服帖肌肤做好准备。" }],
      ],
      keyPoints: ["前一天集中护理", "整理肌理", "明天的服帖妆容"],
    },
  },
  ja: {
    A: {
      eyebrow: "今日はすっぴんDAY！",
      headline: "すっぴんも輝く、うるおいコラーゲンルーティン！",
      description: [
        [{ text: "メイクしない日は肌そのもののコンディションに集中！" }],
        [{ text: "塗るマスク・Bubble Boosterで手軽にケア", bold: true }, { text: "して、" }],
        [{ text: "SerumとCreamでうるおいを満たし", bold: true }, { text: "、もちもち肌に仕上げましょう。" }],
      ],
      keyPoints: ["うるおい・保湿", "デイリーケア", "もちもち肌"],
    },
    B: {
      eyebrow: "ナチュラルメイクのデイリーDAY！",
      headline: "毎日の化粧ノリを高めるコラーゲンルーティン！",
      description: [
        [{ text: "薄めのメイクでも化粧ノリの良い肌づくりは必須！" }],
        [
          { text: "Toner Padでキメを整え", bold: true },
          { text: "、" },
          { text: "Serumでもっちり準備", bold: true },
          { text: "したら" },
        ],
        [{ text: "Mistでうるおった肌コンディションを", bold: true }, { text: "こまめにキープしましょう。" }],
      ],
      keyPoints: ["キメを整える", "デイリー化粧ノリ", "うるおいチャージ"],
    },
    C: {
      eyebrow: "今日はしっかりフルメイクDAY！",
      headline: "フルメイクのためのもちもちコラーゲンルーティン",
      description: [
        [{ text: "フルメイクの日は細部まで抜かりなく準備！" }],
        [
          { text: "Eye Patchで目元を集中ケア", bold: true },
          { text: "し、" },
          { text: "Serumで肌をもっちり整え", bold: true },
          { text: "たら" },
        ],
        [{ text: "外出中はJelly Mistでいつでもリフレッシュ", bold: true }, { text: "しましょう。" }],
      ],
      keyPoints: ["目元集中ケア", "メイク前の肌準備", "こまめにリフレッシュ"],
    },
    D: {
      eyebrow: "明日はとても大事なD-DAY！",
      headline: "化粧ノリを高める集中コラーゲンルーティン！",
      description: [
        [{ text: "明日の化粧ノリは今夜から！" }],
        [
          { text: "Toner Padでキメを整え", bold: true },
          { text: "、" },
          { text: "Serumでもっちり満たした", bold: true },
          { text: "後、" },
        ],
        [{ text: "Maskで集中ケアして", bold: true }, { text: "、明日の化粧ノリの良い肌を準備しましょう。" }],
      ],
      keyPoints: ["前日の集中ケア", "キメを整える", "明日の化粧ノリ"],
    },
  },
  en: {
    A: {
      eyebrow: "Bare-Face Day!",
      headline: "A Dewy Collagen Routine for Glowing Bare Skin!",
      description: [
        [{ text: "No makeup today? Focus on your skin's own condition!" }],
        [{ text: "Start with Bubble Booster, an easy apply-on mask", bold: true }, { text: "," }],
        [{ text: "then hydrate with serum and cream", bold: true }, { text: " for bouncy, dewy skin." }],
      ],
      keyPoints: ["Hydration", "Daily Care", "Bouncy Skin"],
    },
    B: {
      eyebrow: "Light Daily Makeup Day!",
      headline: "A Daily Collagen Routine for Makeup-Ready Skin!",
      description: [
        [{ text: "Even with light makeup, prepping your skin is a must!" }],
        [
          { text: "Smooth your texture with the toner pad", bold: true },
          { text: ", " },
          { text: "prep with serum", bold: true },
          { text: "," },
        ],
        [{ text: "and keep your skin dewy with the mist", bold: true }, { text: " all day long." }],
      ],
      keyPoints: ["Smooth Texture", "Makeup-Ready", "Hydration Boost"],
    },
    C: {
      eyebrow: "Full Makeup Day!",
      headline: "A Bouncy Collagen Routine for Full Glam",
      description: [
        [{ text: "On full makeup days, prep every detail!" }],
        [
          { text: "Focus on your eyes with the eye patch", bold: true },
          { text: ", " },
          { text: "prep with serum", bold: true },
          { text: "," },
        ],
        [{ text: "and refresh anytime with the jelly mist", bold: true }, { text: " when you're out." }],
      ],
      keyPoints: ["Eye Care", "Pre-Makeup Prep", "Anytime Refresh"],
    },
    D: {
      eyebrow: "Big D-Day Tomorrow!",
      headline: "An Intensive Collagen Routine for Makeup-Ready Skin!",
      description: [
        [{ text: "Tomorrow's flawless makeup starts tonight!" }],
        [
          { text: "Smooth your texture with the toner pad", bold: true },
          { text: ", " },
          { text: "fill up with serum", bold: true },
          { text: "," },
        ],
        [{ text: "then treat your skin with a mask", bold: true }, { text: " to get ready for tomorrow." }],
      ],
      keyPoints: ["Night-Before Care", "Smooth Texture", "Makeup-Ready"],
    },
  },
};

/**
 * 최다 선택 라벨(A~D)의 결과 루틴 화면 문구. 한국어 헤드라인은 DB result 값(RESULT_NAMES)과 같다.
 * 한국어 외에는 제품명이 영어라 한 줄에 안 들어가므로 결과 화면이 두 줄까지 허용한다.
 */
export function resultRoutine(lang: Lang, choice: ChoiceLabel): ResultRoutine {
  if (lang === "ko") return KO_CONTENT.routines[choice];
  return {
    ...ROUTINE_COPY[lang][choice],
    products: ROUTINE_PRODUCTS[choice].map((key) => ({ key, label: EN_PRODUCT_NAMES[key] })),
  };
}

// ---- 설문 문항 번역 ----

type QuestionText = Pick<EventSurveyQuestion, "question" | "choices">;

/**
 * 문항 id 별 번역. 한국어는 행사 정의(lib/data/event.ts)를 그대로 쓰므로 여기엔 없다.
 * q5 는 마지막 줄(제품명)을 굵게 보여주므로 번역도 제품명을 마지막 줄에 둔다.
 */
export const QUESTION_TEXT: Record<Exclude<Lang, "ko">, Record<string, QuestionText>> = {
  zh: {
    q1: {
      question: "您之前听说过\n'BIODANCE'吗？",
      choices: {
        A: "BIODANCE铁粉！\n已经在用他们家的产品了。",
        B: "还没用过，\n但在Olive Young或社交媒体上经常看到。",
        C: "听说过名字，\n但不太了解有哪些产品。",
        D: "通过这次快闪店\n第一次知道！",
      },
    },
    q2: {
      question: "提到'胶原蛋白护肤'，\n您首先想到什么？",
      choices: {
        A: "离我还很远！\n等以后在意皮肤弹性时再开始就好。",
        B: "首先想到紧致和抗皱。\n感觉是抗老护理必备的护肤品。",
        C: "Q弹饱满的肌肤！\n能让肌肤状态更紧致。",
        D: "每天轻松开始的日常护理！\n从现在开始坚持会更好。",
      },
    },
    q3: {
      question: "哪一项最接近\n您平时的护肤风格？",
      choices: {
        A: "简单就是最好！\n只用必需的产品，轻松护理。",
        B: "妆容服帖最重要！\n化妆前会仔细打理肌肤状态。",
        C: "随时补水提亮！\n干燥或需要气色时马上补充。",
        D: "特别护理也不能少！\n重要的日子连面膜都会认真敷。",
      },
    },
    q4: {
      question: "哪一项最接近\n您今天的妆容状态？",
      choices: {
        A: "今天素颜DAY！\n不化妆，只做基础护肤轻松度过。",
        B: "轻妆日常DAY！\n用轻薄清爽的底妆化了自然妆容。",
        C: "今天是全妆DAY！\n妆容需要长时间保持，想随时维持肌肤状态。",
        D: "明天是超重要的D-DAY！\n打算今天集中护理，让明天的妆更服帖。",
      },
    },
    q5: {
      question: "BIODANCE胶原蛋白系列中\n您最想尝试哪款产品？",
      choices: {
        A: "化妆前让肌肤Q弹细腻\nCollagen Serum",
        B: "随时随地轻松补水\nCollagen Jelly Mist",
        C: "重要日子前集中护理肌肤\nCollagen Mask",
        D: "也想了解其他胶原蛋白产品！\nBubble Booster、Eye Patch等",
      },
    },
  },
  ja: {
    q1: {
      question: "「BIODANCE」を\nご存じでしたか？",
      choices: {
        A: "BIODANCEの大ファン！\nすでに使っている製品があります。",
        B: "使ったことはないけど、\nOlive YoungやSNSでよく見かけます。",
        C: "名前は聞いたことがあるけど、\nどんな製品があるかはよく知りません。",
        D: "このポップアップで\n初めて知りました！",
      },
    },
    q2: {
      question: "「コラーゲンスキンケア」と聞いて\nまず何を思い浮かべますか？",
      choices: {
        A: "まだ私には早いかも！\nハリが気になり始めたら始めればいいと思います。",
        B: "ハリ・シワケアが思い浮かびます。\nエイジングケアに必要なスキンケアだと思います。",
        C: "もちもちでハリのある肌！\n肌のコンディションを整えてくれそうです。",
        D: "毎日気軽に始めるデイリーケア！\n今から続けるのが良さそうです。",
      },
    },
    q3: {
      question: "普段のスキンケアスタイルに\n一番近いのは？",
      choices: {
        A: "シンプルイズベスト！\n必要なアイテムだけ軽くケアします。",
        B: "化粧ノリが一番大事！\nメイク前の肌コンディションをしっかり整えます。",
        C: "うるおい・ツヤはこまめに！\n乾燥やくすみが気になったらすぐにチャージします。",
        D: "スペシャルケアも欠かせない！\n大事な日にはシートマスクまでしっかりケアします。",
      },
    },
    q4: {
      question: "今日のメイクに\n一番近いのは？",
      choices: {
        A: "今日はすっぴんDAY！\nメイクなしで基礎スキンケアだけで過ごしています。",
        B: "ナチュラルメイクのデイリーDAY！\n薄くて軽いベースで自然にメイクしました。",
        C: "今日はしっかりフルメイクDAY！\nメイクを長時間キープしたいので、こまめに肌を整えたいです。",
        D: "明日はとても大事なD-DAY！\n明日の化粧ノリのために今日は集中ケアする予定です。",
      },
    },
    q5: {
      question: "BIODANCEのコラーゲンラインで\n一番気になる・使ってみたい製品は？",
      choices: {
        A: "メイク前の肌をもっちり整える\nCollagen Serum",
        B: "いつでも手軽にうるおいチャージ\nCollagen Jelly Mist",
        C: "大事な日の前に集中ケア\nCollagen Mask",
        D: "ほかのコラーゲン製品も気になる！\nBubble Booster、Eye Patchなど",
      },
    },
  },
  en: {
    q1: {
      question: "Have you heard of\nBIODANCE before?",
      choices: {
        A: "A true BIODANCE fan!\nI'm already using their products.",
        B: "Haven't tried it yet,\nbut I've seen it at Olive Young or on social media.",
        C: "I've heard the name,\nbut I'm not sure what products they have.",
        D: "This pop-up is the first time\nI've heard of it!",
      },
    },
    q2: {
      question: "What comes to mind first\nwith 'collagen skincare'?",
      choices: {
        A: "Not for me yet!\nI'll start when skin firmness becomes a concern.",
        B: "Firming and wrinkle care.\nIt feels like anti-aging skincare.",
        C: "Bouncy, plump skin!\nIt keeps my skin firm and in good condition.",
        D: "An easy daily routine!\nBest to start now and stay consistent.",
      },
    },
    q3: {
      question: "Which best describes\nyour usual skincare style?",
      choices: {
        A: "Simple is best!\nI keep it light with only the essentials.",
        B: "Makeup-ready skin is everything!\nI prep my skin carefully before makeup.",
        C: "Hydration & glow on the go!\nI top up whenever my skin feels dry or dull.",
        D: "Special care is a must!\nOn big days, I go all in with a sheet mask.",
      },
    },
    q4: {
      question: "Which best describes\nyour makeup today?",
      choices: {
        A: "Bare-face day!\nNo makeup, just a comfy basic skincare routine.",
        B: "Light daily look!\nA thin, fresh base for a natural finish.",
        C: "Full makeup day!\nMy makeup has to last, so I want to keep my skin fresh all day.",
        D: "Big D-Day tomorrow!\nIntensive care tonight so my makeup sits perfectly.",
      },
    },
    q5: {
      question: "Which BIODANCE collagen product\nwould you most like to try?",
      choices: {
        A: "Preps smooth, bouncy skin before makeup\nCollagen Serum",
        B: "Hydrates easily whenever you need it\nCollagen Jelly Mist",
        C: "Intensive care before a big day\nCollagen Mask",
        D: "Curious about other collagen products!\nBubble Booster, Eye Patch & more",
      },
    },
  },
};

/**
 * 행사 문항을 현재 언어로 바꾼다. id·순서·강조 방식은 그대로 두고 문구만 갈아 끼우므로
 * 저장되는 응답(문항 id + A~D)은 언어와 무관하다. 번역이 없는 문항은 한국어로 둔다.
 */
export function localizeQuestions(questions: EventSurveyQuestion[], lang: Lang): EventSurveyQuestion[] {
  if (lang === "ko") return questions;
  const table = QUESTION_TEXT[lang];
  return questions.map((q) => (table[q.id] ? { ...q, ...table[q.id] } : q));
}
