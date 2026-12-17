import type { FormEvent } from "react";
import {
  ArrowLeft,
  ArrowRight,
  Check,
  ExternalLink,
  Globe,
  Headphones,
  Loader2,
  Lock,
  Phone,
  PlayCircle,
  RotateCcw,
  Smartphone,
  Sparkles,
  User,
} from "lucide-react";
import type { OtpChannel } from "@/api/propertyOwner";
import {
  HELP_CENTER_URL,
  SUPPORT_PHONE_TEL,
  openExternalUrl,
  resolveTenantAppLink,
  supportWhatsAppUrl,
} from "@/config/links";
import { ThemeToggle } from "@/components/common/ThemeToggle";

type Lang = "en" | "hi";

const COPY = {
  en: {
    brandTitle: "PG Ease Manager",
    welcomeTitle: "Welcome back",
    welcomeSubtitle: "Log in to manage your PG",
    mobilePlaceholder: "10-digit mobile number",
    receiveVia: "Receive OTP via",
    getOtp: "Get OTP",
    sending: "Sending code...",
    didntReceiveWa: "Didn't receive code on WhatsApp?",
    getOtpViaSms: "Get OTP via SMS",
    preferWa: "Prefer WhatsApp instead?",
    getOtpViaWa: "Get OTP on WhatsApp",
    verifyTitle: "Verify 4-Digit Code",
    verifySubtitleWa: "Enter the 4-digit code sent via WhatsApp to",
    verifySubtitleSms: "Enter the 4-digit code sent via SMS to",
    editNumber: "Change number",
    resendIn: "Resend in",
    resendCode: "Resend Code",
    verifyContinue: "Verify & Continue",
    verifying: "Verifying...",
    firstTimeTitle: "Complete your profile",
    firstTimeSubtitle: "Enter your name to finish setting up your owner account.",
    nameLabel: "Your Full Name",
    namePlaceholder: "e.g. Rahul Sharma",
    emailLabel: "Email (Optional · for receipts & KYC)",
    firstTimeContinue: "Continue to Dashboard",
    firstTimeSaving: "Setting up your account...",
    customerSupport: "Customer support",
    callUs: "Call us",
    whatsappUs: "WhatsApp",
    areYouTenant: "Are you a tenant?",
    tenantDesc: "Use the PG Ease tenant app to see your dues and pay rent",
    playStore: "Play Store",
    openTenantApp: "Open app",
    watchHowItWorks: "Watch how PG Ease works",
    safeBadge: "100% Safe & Instant Verification",
    termsPrefix: "By continuing, you agree to PG Ease's",
    termsLink: "Terms of Service",
    privacyLink: "Privacy Policy",
    and: "and",
    refundLink: "Refund Policy",
    successTitle: "Authenticated Successfully",
    successBody: "Connecting to your property portfolio...",
  },
  hi: {
    brandTitle: "PG Ease Manager",
    welcomeTitle: "वापसी पर स्वागत है",
    welcomeSubtitle: "अपने पीजी को मैनेज करने के लिए लॉगिन करें",
    mobilePlaceholder: "10-अंकीय मोबाइल नंबर",
    receiveVia: "ओटीपी माध्यम",
    getOtp: "ओटीपी पाएं",
    sending: "कोड भेज रहे हैं...",
    didntReceiveWa: "व्हाट्सएप पर कोड नहीं मिला?",
    getOtpViaSms: "एसएमएस द्वारा ओटीपी पाएं",
    preferWa: "व्हाट्सएप पर मंगाना चाहते हैं?",
    getOtpViaWa: "व्हाट्सएप पर ओटीपी पाएं",
    verifyTitle: "4-अंकीय कोड सत्यापित करें",
    verifySubtitleWa: "व्हाट्सएप पर भेजा गया 4-अंकीय कोड दर्ज करें",
    verifySubtitleSms: "एसएमएस द्वारा भेजा गया 4-अंकीय कोड दर्ज करें",
    editNumber: "नंबर बदलें",
    resendIn: "पुनः भेजें",
    resendCode: "कोड पुनः भेजें",
    verifyContinue: "सत्यापित करें और आगे बढ़ें",
    verifying: "सत्यापन जारी है...",
    firstTimeTitle: "प्रोफ़ाइल पूरा करें",
    firstTimeSubtitle: "अपना ओनर खाता पूरा करने के लिए कृपया अपना नाम दर्ज करें।",
    nameLabel: "आपका पूरा नाम",
    namePlaceholder: "उदा. राहुल शर्मा",
    emailLabel: "ईमेल (वैकल्पिक · रसीद के लिए)",
    firstTimeContinue: "डैशबोर्ड खोलें",
    firstTimeSaving: "खाता सेटअप हो रहा है...",
    customerSupport: "कस्टमर सपोर्ट",
    callUs: "कॉल करें",
    whatsappUs: "व्हाट्सएप",
    areYouTenant: "क्या आप किरायेदार हैं?",
    tenantDesc: "अपना बकाया देखने और किराया भरने के लिए PG Ease Tenant ऐप उपयोग करें",
    playStore: "प्ले स्टोर",
    openTenantApp: "ऐप खोलें",
    watchHowItWorks: "जानें PG Ease कैसे काम करता है",
    safeBadge: "100% सुरक्षित और त्वरित सत्यापन",
    termsPrefix: "आगे बढ़कर आप PG Ease की",
    termsLink: "सेवा की शर्तें",
    privacyLink: "गोपनीयता नीति",
    and: "और",
    refundLink: "रिफंड नीति से सहमत हैं",
    successTitle: "लॉगिन सफल",
    successBody: "आपके प्रॉपर्टी पोर्टफोलियो से जुड़ रहे हैं...",
  },
};

function WhatsAppIcon({ size = 16, className = "" }: { size?: number; className?: string }) {
  return (
    <svg width={size} height={size} viewBox="0 0 24 24" fill="currentColor" className={className} aria-hidden="true">
      <path
        d="M12.04 2C6.58 2 2.13 6.45 2.13 11.91C2.13 13.66 2.59 15.36 3.45 16.86L2.05 22L7.3 20.62C8.75 21.41 10.38 21.83 12.04 21.83C17.5 21.83 21.95 17.38 21.95 11.92C21.95 9.27 20.92 6.78 19.05 4.91C17.18 3.03 14.69 2 12.04 2Z"
        fill="#25D366"
      />
      <path
        d="M17.53 14.39C17.23 14.24 15.77 13.52 15.5 13.42C15.23 13.32 15.03 13.27 14.83 13.57C14.63 13.87 14.06 14.54 13.89 14.74C13.72 14.94 13.54 14.96 13.25 14.81C12.95 14.66 12 14.35 10.86 13.34C9.98 12.55 9.38 11.58 9.21 11.28C9.03 10.98 9.19 10.82 9.34 10.67C9.47 10.54 9.64 10.33 9.79 10.15C9.93 9.98 9.98 9.85 10.08 9.66C10.18 9.46 10.13 9.28 10.06 9.14C9.98 8.99 9.38 7.53 9.14 6.93C8.89 6.35 8.65 6.43 8.47 6.42C8.3 6.41 8.1 6.41 7.9 6.41C7.7 6.41 7.38 6.48 7.11 6.78C6.83 7.08 6.06 7.8 6.06 9.26C6.06 10.72 7.13 12.13 7.27 12.33C7.42 12.53 9.37 15.53 12.35 16.82C13.06 17.13 13.61 17.31 14.04 17.45C14.75 17.67 15.4 17.64 15.91 17.57C16.48 17.48 17.67 16.85 17.92 16.15C18.16 15.46 18.16 14.86 18.09 14.74C18.02 14.61 17.82 14.54 17.53 14.39Z"
        fill="#FFFFFF"
      />
    </svg>
  );
}

export function MobileAuthSheet({
  lang,
  onLangToggle,
  step,
  showSuccess,
  ownerName = "",
  onOwnerNameChange,
  nameError,
  ownerEmail = "",
  onOwnerEmailChange,
  onSaveFirstTimeName,
  isSavingName = false,
  phone,
  onPhoneChange,
  phoneError,
  channel,
  onChannel,
  onSendOtp,
  isSendingOtp,
  canSubmitPhone,
  otp,
  onOtpChange,
  otpError,
  onVerify,
  isVerifyingOtp,
  onChangeNumber,
  onResend,
  onResendChannel,
  secondsLeft,
  canResend,
  shaking,
}: {
  isSignup?: boolean;
  showSuccess?: boolean;
  ownerName?: string;
  onOwnerNameChange?: (v: string) => void;
  nameError?: string;
  ownerEmail?: string;
  onOwnerEmailChange?: (v: string) => void;
  onSaveFirstTimeName?: (e: FormEvent) => void;
  isSavingName?: boolean;
  lang: Lang;
  onLangToggle: () => void;
  step: "phone" | "otp" | "first_time_name";
  phone: string;
  onPhoneChange: (v: string) => void;
  phoneError: string;
  channel: OtpChannel;
  onChannel: (c: OtpChannel) => void;
  onSendOtp: () => void;
  isSendingOtp: boolean;
  canSubmitPhone: boolean;
  otp: string;
  onOtpChange: (v: string) => void;
  otpError: string;
  onVerify: () => void;
  isVerifyingOtp: boolean;
  onChangeNumber: () => void;
  onResend: () => void;
  onResendChannel?: (channel: OtpChannel) => void;
  secondsLeft: number;
  canResend: boolean;
  shaking: boolean;
}) {
  const t = COPY[lang];
  const onOtpStep = step === "otp";
  const onNameStep = step === "first_time_name";

  return (
    <div className="md:hidden relative min-h-[100dvh] bg-white dark:bg-[#0B1220] text-[#111827] dark:text-slate-100 flex flex-col overflow-x-hidden overflow-y-auto font-poppins select-none">
      {/* Top Teal Brand Hero (~35% height) */}
      <div
        className="relative shrink-0 min-h-[210px] h-[34dvh] max-h-[260px] bg-gradient-to-br from-[#008080] via-[#006F6F] to-[#005252] text-white px-5 pb-10 flex flex-col justify-between overflow-hidden"
        style={{ paddingTop: "max(1rem, env(safe-area-inset-top))" }}
      >
        <div
          className="absolute inset-0 opacity-[0.08] pointer-events-none"
          style={{
            backgroundImage: "radial-gradient(circle at 1.5px 1.5px, #FFFFFF 1.5px, transparent 0)",
            backgroundSize: "20px 20px",
          }}
        />
        <div className="absolute -bottom-10 -right-10 h-40 w-40 rounded-full bg-white/10 blur-xl pointer-events-none" />

        {/* Top Bar: Back on OTP + Theme + Language */}
        <div className="relative z-10 flex items-center justify-between">
          {onOtpStep ? (
            <button
              type="button"
              onClick={onChangeNumber}
              className="flex h-9 w-9 items-center justify-center rounded-full bg-white/15 border border-white/25 text-white hover:bg-white/25 active:scale-95 transition-all"
              title="Go Back"
              aria-label="Go Back"
            >
              <ArrowLeft className="h-4.5 w-4.5" />
            </button>
          ) : (
            <div className="h-9 flex items-center">
              <span className="inline-flex items-center gap-1.5 rounded-full bg-white/15 border border-white/20 px-2.5 py-1 text-[10.5px] font-semibold tracking-wide text-white/95">
                OWNER APP
              </span>
            </div>
          )}

          <div className="flex items-center gap-2">
            <ThemeToggle className="bg-white/15 border-white/25 text-white hover:bg-white/25" />
            <button
              type="button"
              onClick={onLangToggle}
              className="flex items-center gap-1.5 rounded-full bg-white/15 border border-white/25 px-3 py-1.5 text-xs font-semibold text-white hover:bg-white/25 transition-all"
            >
              <Globe className="h-3.5 w-3.5 text-white" />
              <span>{lang === "en" ? "हिंदी" : "English"}</span>
            </button>
          </div>
        </div>

        {/* Hero Brand Mark */}
        <div className="relative z-10 flex flex-col items-center text-center my-auto pt-1">
          <div className="flex h-16 w-16 items-center justify-center rounded-2xl bg-white/15 border border-white/25 shadow-lg backdrop-blur-sm mb-2.5">
            <img
              src="/brand/pgease-mark-white.svg"
              alt="PG Ease Manager"
              className="h-10 w-auto object-contain"
            />
          </div>
          <p className="text-[18px] font-bold tracking-tight text-white leading-tight">
            {t.brandTitle}
          </p>
        </div>
      </div>

      {/* Curved Overlapping Sheet */}
      <div
        className="relative z-20 -mt-6 flex-1 rounded-t-[28px] bg-white dark:bg-[#0B1220] px-5 pt-6 shadow-[0_-8px_24px_rgba(0,0,0,0.08)] flex flex-col justify-between"
        style={{ paddingBottom: "max(1.5rem, env(safe-area-inset-bottom))" }}
      >
        <div className="w-full max-w-md mx-auto">
          {showSuccess ? (
            <div className="flex flex-col items-center gap-3 py-10 text-center">
              <div className="h-14 w-14 rounded-full bg-emerald-100 dark:bg-emerald-950/50 border border-emerald-300 dark:border-emerald-700 flex items-center justify-center text-emerald-700 dark:text-emerald-300">
                <Check className="h-7 w-7 stroke-[2.5]" />
              </div>
              <h2 className="text-lg font-bold text-[#111827] dark:text-white">{t.successTitle}</h2>
              <p className="text-xs text-gray-500 dark:text-slate-400">{t.successBody}</p>
            </div>
          ) : (
            <>
              {/* Title + Subtitle */}
              <div className="text-center mb-5">
                <h1 className="text-[21px] font-bold text-[#111827] dark:text-white tracking-tight">
                  {onNameStep
                    ? t.firstTimeTitle
                    : onOtpStep
                      ? t.verifyTitle
                      : t.welcomeTitle}
                </h1>
                <p className="mt-1 text-[13px] text-[#6B7280] dark:text-slate-400 leading-snug">
                  {onNameStep ? (
                    t.firstTimeSubtitle
                  ) : onOtpStep ? (
                    <>
                      {channel === "whatsapp" ? t.verifySubtitleWa : t.verifySubtitleSms}{" "}
                      <strong className="text-[#111827] dark:text-white tabular-nums">+91 {phone}</strong>
                    </>
                  ) : (
                    t.welcomeSubtitle
                  )}
                </p>
              </div>

              {/* Form Card Body */}
              <div className={`space-y-4 ${shaking ? "animate-shake" : ""}`}>
                {onNameStep ? (
                  <form onSubmit={onSaveFirstTimeName} className="space-y-3.5">
                    <div className="space-y-1">
                      <label className="text-[11px] font-bold uppercase tracking-wider text-gray-600 dark:text-slate-300 flex items-center gap-1.5">
                        <User className="h-3.5 w-3.5 text-[#008080]" />
                        <span>{t.nameLabel}</span>
                      </label>
                      <input
                        autoFocus
                        maxLength={100}
                        value={ownerName}
                        onChange={(e) => onOwnerNameChange?.(e.target.value)}
                        placeholder={t.namePlaceholder}
                        className="w-full h-[50px] px-3.5 rounded-xl border border-[#D1D5DB] dark:border-slate-700 bg-[#F9FAFB] dark:bg-slate-900 text-sm font-semibold text-[#111827] dark:text-white focus:border-[#008080] focus:bg-white dark:focus:bg-slate-900 focus:outline-none"
                      />
                      {nameError && <p className="text-xs text-red-600 dark:text-red-400 font-medium">{nameError}</p>}
                    </div>

                    <div className="space-y-1">
                      <label className="text-[11px] font-bold uppercase tracking-wider text-gray-600 dark:text-slate-300 flex items-center gap-1.5">
                        <Sparkles className="h-3.5 w-3.5 text-[#008080]" />
                        <span>{t.emailLabel}</span>
                      </label>
                      <input
                        type="email"
                        maxLength={150}
                        value={ownerEmail}
                        onChange={(e) => onOwnerEmailChange?.(e.target.value)}
                        placeholder="owner@example.com"
                        className="w-full h-[50px] px-3.5 rounded-xl border border-[#D1D5DB] dark:border-slate-700 bg-[#F9FAFB] dark:bg-slate-900 text-sm font-semibold text-[#111827] dark:text-white focus:border-[#008080] focus:bg-white dark:focus:bg-slate-900 focus:outline-none"
                      />
                    </div>

                    <button
                      type="submit"
                      disabled={!ownerName.trim() || isSavingName}
                      className="w-full h-[52px] flex items-center justify-center gap-2 rounded-xl bg-[#008080] text-sm font-semibold text-white shadow-sm hover:bg-[#006B6B] active:scale-[0.98] transition-all disabled:opacity-45"
                    >
                      {isSavingName ? (
                        <>
                          <Loader2 className="h-4 w-4 animate-spin text-white" />
                          <span>{t.firstTimeSaving}</span>
                        </>
                      ) : (
                        <>
                          <span>{t.firstTimeContinue}</span>
                          <ArrowRight className="h-4 w-4" />
                        </>
                      )}
                    </button>
                  </form>
                ) : onOtpStep ? (
                  /* ================= OTP VERIFICATION (4-Digit Flow) ================= */
                  <div className="space-y-4">
                    <div className="flex justify-center items-center gap-3 py-1">
                      {[0, 1, 2, 3].map((idx) => (
                        <input
                          key={idx}
                          type="tel"
                          inputMode="numeric"
                          maxLength={1}
                          value={otp[idx] || ""}
                          onFocus={(e) => e.target.scrollIntoView({ behavior: "smooth", block: "center" })}
                          onChange={(e) => {
                            const val = e.target.value.replace(/\D/g, "").slice(-1);
                            const newOtpArr = (otp || "").split("");
                            newOtpArr[idx] = val;
                            const newOtp = newOtpArr.join("");
                            onOtpChange(newOtp);
                            if (val && idx < 3) {
                              document.getElementById(`owner-sheet-otp-${idx + 1}`)?.focus();
                            }
                            if (val && idx === 3 && newOtp.length === 4) {
                              onVerify();
                            }
                          }}
                          onKeyDown={(e) => {
                            if (e.key === "Backspace" && !otp[idx] && idx > 0) {
                              document.getElementById(`owner-sheet-otp-${idx - 1}`)?.focus();
                            }
                          }}
                          id={`owner-sheet-otp-${idx}`}
                          className="h-[52px] w-[52px] rounded-xl border border-[#D1D5DB] dark:border-slate-700 bg-[#F9FAFB] dark:bg-slate-900 text-center text-xl font-bold text-[#111827] dark:text-white focus:border-[#008080] focus:bg-white dark:focus:bg-slate-800 focus:outline-none transition-all shadow-xs"
                        />
                      ))}
                    </div>

                    {otpError && (
                      <p className="text-center text-xs font-medium text-red-600 dark:text-red-400">
                        {otpError}
                      </p>
                    )}

                    <div className="flex items-center justify-between text-xs pt-1 px-1">
                      <button
                        type="button"
                        onClick={onChangeNumber}
                        className="font-semibold text-[#008080] dark:text-teal-300 hover:underline"
                      >
                        {t.editNumber}
                      </button>

                      {canResend ? (
                        <button
                          type="button"
                          onClick={onResend}
                          disabled={isSendingOtp}
                          className="flex items-center gap-1 font-semibold text-[#008080] dark:text-teal-300 hover:underline"
                        >
                          <RotateCcw className="h-3 w-3" />
                          <span>{t.resendCode}</span>
                        </button>
                      ) : (
                        <span className="text-gray-500 dark:text-slate-400">
                          {t.resendIn} <strong className="text-gray-800 dark:text-slate-200">{secondsLeft}s</strong>
                        </span>
                      )}
                    </div>

                    <button
                      type="button"
                      onClick={onVerify}
                      disabled={otp.length !== 4 || isVerifyingOtp}
                      className="w-full h-[52px] flex items-center justify-center gap-2 rounded-xl bg-[#008080] text-sm font-semibold text-white shadow-sm hover:bg-[#006B6B] active:scale-[0.98] transition-all disabled:opacity-50 disabled:pointer-events-none"
                    >
                      {isVerifyingOtp ? (
                        <>
                          <Loader2 className="h-4 w-4 animate-spin text-white" />
                          <span>{t.verifying}</span>
                        </>
                      ) : (
                        <>
                          <span>{t.verifyContinue}</span>
                          <ArrowRight className="h-4 w-4" />
                        </>
                      )}
                    </button>

                    <div className="pt-1 text-center">
                      <button
                        type="button"
                        onClick={() =>
                          onResendChannel
                            ? onResendChannel(channel === "whatsapp" ? "sms" : "whatsapp")
                            : onResend()
                        }
                        disabled={!canResend || isSendingOtp}
                        className={`inline-flex items-center gap-1.5 text-xs font-medium transition-colors ${
                          canResend && !isSendingOtp
                            ? "text-gray-600 dark:text-slate-300 hover:text-gray-900 dark:hover:text-white"
                            : "text-gray-400 dark:text-slate-500 cursor-not-allowed opacity-60"
                        }`}
                      >
                        <span>{channel === "whatsapp" ? t.didntReceiveWa : t.preferWa}</span>
                        <span className="font-semibold text-[#008080] dark:text-teal-300 underline inline-flex items-center gap-1">
                          {channel === "whatsapp" ? (
                            <>
                              <Smartphone className="h-3.5 w-3.5" />
                              {t.getOtpViaSms}
                            </>
                          ) : (
                            <>
                              <WhatsAppIcon size={14} />
                              {t.getOtpViaWa}
                            </>
                          )}
                        </span>
                      </button>
                    </div>
                  </div>
                ) : (
                  /* ================= PHONE INPUT FORM ================= */
                  <div className="space-y-3.5">
                    <div className="space-y-1">
                      <div className="flex items-center h-[52px] rounded-xl border border-[#D1D5DB] dark:border-slate-700 bg-[#F9FAFB] dark:bg-slate-900 px-3 shadow-xs focus-within:border-[#008080] focus-within:bg-white dark:focus-within:bg-slate-900 transition-all">
                        <div className="flex items-center gap-1.5 text-sm font-bold text-[#111827] dark:text-white pr-2.5 border-r border-[#D1D5DB] dark:border-slate-700 flex-shrink-0 select-none">
                          <span>🇮🇳</span>
                          <span>+91</span>
                        </div>

                        <input
                          type="tel"
                          inputMode="numeric"
                          maxLength={10}
                          value={phone}
                          onChange={(e) => onPhoneChange(e.target.value)}
                          onFocus={(e) => {
                            e.target.scrollIntoView({ behavior: "smooth", block: "center" });
                          }}
                          onKeyDown={(e) => {
                            if (e.key === "Enter" && canSubmitPhone && !isSendingOtp) {
                              e.preventDefault();
                              onSendOtp();
                            }
                          }}
                          placeholder={t.mobilePlaceholder}
                          className="w-full bg-transparent pl-3 text-sm font-semibold text-[#111827] dark:text-white placeholder:text-gray-400 dark:placeholder:text-slate-500 focus:outline-none tracking-wide"
                        />
                      </div>
                      {phoneError && (
                        <p className="text-xs text-red-600 dark:text-red-400 font-medium pt-0.5">{phoneError}</p>
                      )}
                    </div>

                    {/* Channel Selector */}
                    <div className="flex items-center justify-between text-xs px-0.5">
                      <span className="text-gray-500 dark:text-slate-400 font-medium">{t.receiveVia}</span>
                      <div className="flex items-center gap-1.5">
                        <button
                          type="button"
                          onClick={() => onChannel("whatsapp")}
                          className={`flex items-center gap-1.5 rounded-full px-3 py-1.5 text-xs transition-all ${
                            channel === "whatsapp"
                              ? "bg-emerald-50 dark:bg-emerald-950/50 text-emerald-800 dark:text-emerald-200 border border-emerald-400 font-semibold"
                              : "text-gray-500 dark:text-slate-400 hover:bg-gray-100 dark:hover:bg-slate-800 border border-transparent"
                          }`}
                        >
                          <WhatsAppIcon size={14} />
                          <span>WhatsApp</span>
                        </button>

                        <button
                          type="button"
                          onClick={() => onChannel("sms")}
                          className={`flex items-center gap-1.5 rounded-full px-3 py-1.5 text-xs transition-all ${
                            channel === "sms"
                              ? "bg-teal-50 dark:bg-teal-950/50 text-teal-800 dark:text-teal-200 border border-teal-400 font-semibold"
                              : "text-gray-500 dark:text-slate-400 hover:bg-gray-100 dark:hover:bg-slate-800 border border-transparent"
                          }`}
                        >
                          <Smartphone className="h-3.5 w-3.5 text-[#008080] dark:text-teal-300" />
                          <span>SMS</span>
                        </button>
                      </div>
                    </div>

                    <button
                      type="button"
                      onClick={onSendOtp}
                      disabled={!canSubmitPhone || isSendingOtp}
                      className="w-full h-[52px] flex items-center justify-center gap-2 rounded-xl bg-[#008080] text-sm font-semibold text-white shadow-sm hover:bg-[#006B6B] active:scale-[0.98] transition-all disabled:opacity-40 disabled:pointer-events-none"
                    >
                      {isSendingOtp ? (
                        <>
                          <Loader2 className="h-4 w-4 animate-spin text-white" />
                          <span>{t.sending}</span>
                        </>
                      ) : (
                        <>
                          <span>{t.getOtp}</span>
                          <ArrowRight className="h-4 w-4" />
                        </>
                      )}
                    </button>
                  </div>
                )}
              </div>

              {/* Customer Support Divider + Buttons */}
              <div className="mt-6 space-y-3">
                <div className="flex items-center gap-3">
                  <div className="h-px flex-1 bg-gray-200 dark:bg-slate-800" />
                  <span className="inline-flex items-center gap-1.5 text-[11px] font-semibold uppercase tracking-wider text-gray-500 dark:text-slate-400">
                    <Headphones className="h-3.5 w-3.5 text-[#008080] dark:text-teal-300" />
                    {t.customerSupport}
                  </span>
                  <div className="h-px flex-1 bg-gray-200 dark:bg-slate-800" />
                </div>

                <div className="grid grid-cols-2 gap-2.5">
                  <a
                    href={SUPPORT_PHONE_TEL}
                    className="h-10 rounded-xl border border-gray-200 dark:border-slate-700 bg-gray-50/70 dark:bg-slate-900 flex items-center justify-center gap-1.5 text-xs font-semibold text-gray-800 dark:text-slate-100 hover:border-[#008080] transition-colors"
                  >
                    <Phone className="h-3.5 w-3.5 text-[#008080] dark:text-teal-300" />
                    <span>{t.callUs}</span>
                  </a>

                  <button
                    type="button"
                    onClick={() =>
                      void openExternalUrl(
                        supportWhatsAppUrl("Hi, I need help logging in to PG Ease Manager.")
                      )
                    }
                    className="h-10 rounded-xl border border-gray-200 dark:border-slate-700 bg-gray-50/70 dark:bg-slate-900 flex items-center justify-center gap-1.5 text-xs font-semibold text-gray-800 dark:text-slate-100 hover:border-[#008080] transition-colors"
                  >
                    <WhatsAppIcon size={14} />
                    <span>{t.whatsappUs}</span>
                  </button>
                </div>

                {/* Are you a tenant? card */}
                {(() => {
                  const tenantLink = resolveTenantAppLink();
                  return (
                    <div className="rounded-xl border border-teal-200/80 dark:border-teal-800/60 bg-teal-50/60 dark:bg-teal-950/30 p-3 flex items-center justify-between gap-2.5">
                      <div className="min-w-0">
                        <p className="text-xs font-bold text-[#0F172A] dark:text-white">
                          {t.areYouTenant}
                        </p>
                        <p className="text-[11px] text-gray-600 dark:text-slate-300 leading-snug mt-0.5">
                          {t.tenantDesc}
                        </p>
                      </div>
                      <button
                        type="button"
                        onClick={() => void openExternalUrl(tenantLink.url)}
                        className="shrink-0 inline-flex items-center gap-1 rounded-lg bg-[#008080] px-2.5 py-1.5 text-[11px] font-semibold text-white hover:bg-[#006B6B] transition-colors"
                      >
                        <span>{tenantLink.kind === "play" ? t.playStore : t.openTenantApp}</span>
                        <ExternalLink className="h-3 w-3" />
                      </button>
                    </div>
                  );
                })()}
              </div>
            </>
          )}
        </div>

        {/* Footer Links & Safe Badge */}
        <div className="w-full max-w-md mx-auto text-center pt-5 space-y-2">
          <button
            type="button"
            onClick={() => void openExternalUrl(HELP_CENTER_URL)}
            className="inline-flex items-center gap-1.5 text-xs font-semibold text-[#008080] dark:text-teal-300 hover:underline"
          >
            <PlayCircle className="h-3.5 w-3.5" />
            <span>{t.watchHowItWorks}</span>
          </button>

          <div className="flex items-center justify-center gap-1 text-[11px] font-medium text-gray-400 dark:text-slate-500">
            <Lock className="h-3 w-3 text-emerald-600 dark:text-emerald-400" />
            <span>{t.safeBadge}</span>
          </div>

          <p className="text-[11px] text-gray-400 dark:text-slate-500 leading-tight">
            {t.termsPrefix}{" "}
            <a
              href="https://pgease.com/terms/owners"
              target="_blank"
              rel="noopener noreferrer"
              className="text-gray-600 dark:text-slate-300 underline font-medium"
            >
              {t.termsLink}
            </a>
            ,{" "}
            <a
              href="https://pgease.com/privacy-policy/owners"
              target="_blank"
              rel="noopener noreferrer"
              className="text-gray-600 dark:text-slate-300 underline font-medium"
            >
              {t.privacyLink}
            </a>{" "}
            {t.and}{" "}
            <a
              href="https://pgease.com/refund-policy/owners"
              target="_blank"
              rel="noopener noreferrer"
              className="text-gray-600 dark:text-slate-300 underline font-medium"
            >
              {t.refundLink}
            </a>
          </p>
        </div>
      </div>
    </div>
  );
}
