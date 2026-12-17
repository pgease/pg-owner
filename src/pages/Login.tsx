import { useEffect, useState, useCallback } from "react";
import { useNavigate, useLocation } from "react-router-dom";
import { MobileAuthSheet } from "@/components/auth/MobileAuthSheet";
import { ThemeToggle } from "@/components/common/ThemeToggle";

import { InputOTP, InputOTPGroup, InputOTPSlot } from "@/components/ui/input-otp";
import { toast, toastError } from "@/components/ui/use-toast";

import {
  requestOtp,
  verifyOtp,
  updateMe,
  type OtpChannel,
  type VerifyOtpResponse,
} from "@/api/propertyOwner";
import { authStorage, appPrefs } from "@/api/http";
import pgeaseLogo from "@/assets/pgease-logo.png";
import {
  HELP_CENTER_URL,
  SUPPORT_PHONE_DISPLAY,
  SUPPORT_PHONE_TEL,
  openExternalUrl,
  resolveTenantAppLink,
  supportWhatsAppUrl,
} from "@/config/links";
import {
  Lock,
  Pencil,
  MessageSquare,
  ArrowRight,
  Phone,
  PlayCircle,
  ExternalLink,
  Shield,
  ShieldCheck,
  Smartphone,
  Check,
  Globe,
  ChevronDown,
  Loader2,
  Banknote,
  LayoutGrid,
  User,
  Sparkles,
} from "lucide-react";

type Step = "phone" | "otp" | "first_time_name";
type Lang = "en" | "hi";

const LAST_PHONE_KEY = "pgEase_lastPhone";
const LANG_STORAGE_KEY = "pgEase_lang";

const clampDigits = (v: string, max: number) => v.replace(/\D/g, "").slice(0, max);
const cleanPhoneInput = (v: string): string => {
  const digits = v.replace(/\D/g, "");
  if (digits.length > 10) {
    if (digits.startsWith("91")) return digits.slice(2, 12);
    if (digits.startsWith("0")) return digits.slice(1, 11);
    return digits.slice(-10);
  }
  return digits.slice(0, 10);
};

/* ---------- Resend timer hook ---------- */
function useResendTimer(initialSeconds = 30) {
  const [secondsLeft, setSecondsLeft] = useState(0);
  useEffect(() => {
    if (secondsLeft <= 0) return;
    const t = setInterval(() => setSecondsLeft((s) => s - 1), 1000);
    return () => clearInterval(t);
  }, [secondsLeft]);
  const start = (sec = initialSeconds) => setSecondsLeft(sec);
  const reset = () => setSecondsLeft(0);
  return { secondsLeft, start, reset, canResend: secondsLeft <= 0 };
}

/* ---------- Circular countdown ---------- */
function CircularTimer({ seconds, total }: { seconds: number; total: number }) {
  const radius = 9;
  const circumference = 2 * Math.PI * radius;
  const progress = total > 0 ? (total - seconds) / total : 0;
  const strokeDashoffset = circumference * (1 - progress);

  return (
    <div className="relative inline-flex items-center justify-center">
      <svg className="w-5 h-5 -rotate-90 transform" viewBox="0 0 24 24">
        <circle
          cx="12"
          cy="12"
          r={radius}
          stroke="currentColor"
          strokeWidth="2.5"
          fill="transparent"
          className="text-gray-200"
        />
        <circle
          cx="12"
          cy="12"
          r={radius}
          stroke="currentColor"
          strokeWidth="2.5"
          fill="transparent"
          strokeDasharray={circumference}
          strokeDashoffset={strokeDashoffset}
          strokeLinecap="round"
          className="text-[#008080] transition-all duration-1000 ease-linear"
        />
      </svg>
      <span className="absolute text-[9px] font-semibold text-gray-500 tabular-nums">
        {seconds}
      </span>
    </div>
  );
}

/* ---------- Fixed-Dimension WhatsApp Logo (Never Overflows) ---------- */
function WhatsAppIcon({ size = 16, className = "" }: { size?: number; className?: string }) {
  return (
    <svg
      viewBox="0 0 24 24"
      width={size}
      height={size}
      style={{
        width: `${size}px`,
        height: `${size}px`,
        minWidth: `${size}px`,
        minHeight: `${size}px`,
        maxWidth: `${size}px`,
        maxHeight: `${size}px`,
        display: "inline-block",
        flexShrink: 0,
      }}
      className={`shrink-0 ${className}`}
      fill="none"
      aria-hidden="true"
    >
      <path
        fill="#25D366"
        d="M12.04 2C6.58 2 2.13 6.45 2.13 11.91C2.13 13.66 2.59 15.36 3.45 16.86L2.05 22L7.3 20.62C8.75 21.41 10.38 21.83 12.04 21.83C17.5 21.83 21.95 17.38 21.95 11.92C21.95 9.27 20.92 6.78 19.05 4.91C17.18 3.03 14.69 2 12.04 2Z"
      />
      <path
        fill="#FFFFFF"
        d="M17.53 14.39C17.23 14.24 15.77 13.52 15.5 13.42C15.23 13.32 15.03 13.27 14.83 13.57C14.63 13.87 14.06 14.54 13.89 14.74C13.72 14.94 13.54 14.96 13.25 14.81C12.95 14.66 12 14.35 10.86 13.34C9.98 12.55 9.38 11.58 9.21 11.28C9.03 10.98 9.19 10.82 9.34 10.67C9.47 10.54 9.64 10.33 9.79 10.15C9.93 9.98 9.98 9.85 10.08 9.66C10.18 9.46 10.13 9.28 10.06 9.14C9.98 8.99 9.38 7.53 9.14 6.93C8.89 6.35 8.65 6.43 8.47 6.42C8.3 6.41 8.1 6.41 7.9 6.41C7.7 6.41 7.38 6.48 7.11 6.78C6.83 7.08 6.06 7.8 6.06 9.26C6.06 10.72 7.13 12.13 7.27 12.33C7.42 12.53 9.37 15.53 12.35 16.82C13.06 17.13 13.61 17.31 14.04 17.45C14.75 17.67 15.4 17.64 15.91 17.57C16.48 17.48 17.67 16.85 17.92 16.15C18.16 15.46 18.16 14.86 18.09 14.74C18.02 14.61 17.82 14.54 17.53 14.39Z"
      />
    </svg>
  );
}

/* ---------- i18n Dictionary ---------- */
const TEXTS = {
  en: {
    trustedPill: "Dedicatedly made for Indian PGs / Hostel Owners",
    headlineLead: "Built exclusively for",
    headlineHighlight: "Indian PG & Hostel Owners",
    subHeadline: "Not for rentals, apartments, hotels or guest houses — PG Ease is dedicatedly made for Indian PGs & Hostels to manage beds, rent, Aadhaar KYC, and tenants effortlessly.",
    bullet1: "Rent collection with automatic reminders & instant receipts",
    bullet2: "Tenant onboarding, Aadhaar KYC & digital rent agreements",
    bullet3: "Rooms, beds & occupancy — always up to date",
    bullet4: "Clear reports on collections, dues & expenses",
    freeTenants: "Free for tenants",
    priceNote: "₹29 / bed / month",
    closingNote: "Run your PG business like a business, not a headache.",
    tabSignIn: "Sign In",
    tabSignUp: "New Owner Sign Up",
    titleSignIn: "Sign in to PG Ease",
    subtitleSignIn: "Log in to manage your PG",
    nameLabel: "Your Full Name",
    nameOptional: "Optional",
    namePlaceholder: "e.g. Rahul Sharma",
    nameHint: "Used on tenant rent receipts, invoices, and your owner profile.",
    signingUpAs: "Registering as",
    phoneLabel: "MOBILE NUMBER",
    otpNote: "We will send a 4-digit one-time password (OTP)",
    sendVia: "Send verification code via:",
    sendOtpWhatsapp: "Get OTP",
    sendOtpSms: "Get OTP",
    sending: "Sending code...",
    trialPill: "Transparent Pricing: ₹29/bed/month · 2 Months Free Yearly",
    verifyTitle: "Verify Mobile Number",
    verifySubWhatsapp: "Enter the code sent to WhatsApp",
    verifySubSms: "Enter the code sent via SMS",
    verifyBtn: "Verify & Enter Dashboard",
    verifying: "Verifying...",
    editNumber: "Change number",
    resendWhatsapp: "Resend on WhatsApp",
    resendSms: "Resend via SMS",
    resendIn: "Resend code in",
    switchChannelPrompt: "Didn't receive the code?",
    firstTimeTitle: "Welcome to PG Ease! 🎉",
    firstTimeSubtitle: "Please enter your name to complete your owner account setup.",
    firstTimeContinue: "Continue to Dashboard",
    firstTimeSaving: "Setting up your account...",
    footerTagline: "India's dedicated PG & hostel management software · Built only for PGs & hostels",
  },
  hi: {
    trustedPill: "सिर्फ़ पीजी और हॉस्टल के लिए · रेंटल या होटल के लिए नहीं",
    headlineLead: "भारत का पहला और इकलौता",
    headlineHighlight: "डेडिकेटेड पीजी और हॉस्टल मैनेजमेंट सॉफ़्टवेयर",
    subHeadline: "आम रेंटल ऐप पीजी के लिए नहीं बने। PG Ease खास तौर पर पीजी और हॉस्टल मालिकों के लिए बना है — बेड, शेयरिंग रूम, मासिक किराया और किरायेदार, ठीक वैसे जैसे आपका पीजी चलता है।",
    bullet1: "ऑटोमैटिक रिमाइंडर और तुरंत रसीद के साथ किराया वसूली",
    bullet2: "किरायेदार ऑनबोर्डिंग, आधार केवाईसी और डिजिटल रेंट एग्रीमेंट",
    bullet3: "कमरे, बेड और ऑक्यूपेंसी — हमेशा अपडेट",
    bullet4: "वसूली, बकाया और खर्चों की साफ़ रिपोर्ट",
    freeTenants: "किरायेदारों के लिए मुफ़्त",
    priceNote: "₹29 / बेड / माह",
    closingNote: "अपना पीजी बिज़नेस, बिज़नेस की तरह चलाइए — सिरदर्द की तरह नहीं।",
    tabSignIn: "साइन इन",
    tabSignUp: "नया खाता बनाएं",
    titleSignIn: "पीजी ईज़ में लॉगिन करें",
    subtitleSignIn: "अपने पीजी को मैनेज करने के लिए लॉगिन करें",
    nameLabel: "आपका पूरा नाम",
    nameOptional: "वैकल्पिक",
    namePlaceholder: "उदा. राहुल शर्मा",
    nameHint: "किरायेदार रसीदों और आपके ओनर प्रोफ़ाइल पर उपयोग किया जाता है।",
    signingUpAs: "रजिस्टर कर रहे हैं",
    phoneLabel: "मोबाइल नंबर",
    otpNote: "हम आपके नंबर पर 4-अंकीय ओटीपी कोड भेजेंगे",
    sendVia: "सत्यापन कोड माध्यम चुनें:",
    sendOtpWhatsapp: "ओटीपी पाएं",
    sendOtpSms: "ओटीपी पाएं",
    sending: "भेज रहे हैं...",
    trialPill: "पारदर्शी कीमत: ₹29/बेड/माह · सालाना प्लान में 2 महीने मुफ़्त",
    verifyTitle: "मोबाइल नंबर सत्यापित करें",
    verifySubWhatsapp: "व्हाट्सएप पर भेजा गया 4-अंकीय कोड दर्ज करें",
    verifySubSms: "एसएमएस द्वारा भेजा गया 4-अंकीय कोड दर्ज करें",
    verifyBtn: "सत्यापित करें और आगे बढ़ें",
    verifying: "सत्यापन जारी है...",
    editNumber: "नंबर बदलें",
    resendWhatsapp: "व्हाट्सएप पर पुनः भेजें",
    resendSms: "एसएमएस द्वारा पुनः भेजें",
    resendIn: "पुनः भेजें",
    switchChannelPrompt: "कोड प्राप्त नहीं हुआ?",
    firstTimeTitle: "पीजी ईज़ में आपका स्वागत है! 🎉",
    firstTimeSubtitle: "अपना ओनर खाता पूरा करने के लिए कृपया अपना नाम दर्ज करें।",
    firstTimeContinue: "डैशबोर्ड खोलें",
    firstTimeSaving: "खाता सेटअप हो रहा है...",
    footerTagline: "विशेष रूप से भारतीय पीजी मालिकों के लिए निर्मित · केवल पीजी और हॉस्टल को समर्पित",
  },
};

/* ==================== Main Component ==================== */
function isMdUp() {
  return typeof window !== "undefined" && window.matchMedia("(min-width: 768px)").matches;
}

export default function Login({ initialMode }: { initialMode?: string } = {}) {
  const navigate = useNavigate();
  const location = useLocation();
  const isSignup = initialMode === "signup" || location.pathname === "/signup";

  const [lang, setLang] = useState<Lang>(() => {
    try {
      return (localStorage.getItem(LANG_STORAGE_KEY) as Lang) || "en";
    } catch {
      return "en";
    }
  });

  const [step, setStep] = useState<Step>("phone");
  const [channel, setChannel] = useState<OtpChannel>("whatsapp");
  const [phone, setPhone] = useState(() => {
    try {
      return localStorage.getItem(LAST_PHONE_KEY) ?? "";
    } catch {
      return "";
    }
  });
  const [otp, setOtp] = useState("");
  const [otpError, setOtpError] = useState("");
  const [nameError, setNameError] = useState("");
  const [firstTimeOwnerEmail, setFirstTimeOwnerEmail] = useState("");
  const [phoneError, setPhoneError] = useState("");
  const [shaking, setShaking] = useState(false);

  const [isSendingOtp, setIsSendingOtp] = useState(false);
  const [isVerifyingOtp, setIsVerifyingOtp] = useState(false);
  const [isSavingName, setIsSavingName] = useState(false);
  const [showSuccess, setShowSuccess] = useState(false);

  const [verifiedAuthData, setVerifiedAuthData] = useState<VerifyOtpResponse | null>(null);
  const [firstTimeOwnerName, setFirstTimeOwnerName] = useState("");

  const { secondsLeft, start, reset, canResend } = useResendTimer(30);
  const phoneValid = /^[6-9]\d{9}$/.test(phone);
  const canSubmitPhone = phoneValid && (!isSignup || Boolean(firstTimeOwnerName.trim()));

  const T = TEXTS[lang];

  const handleLangToggle = () => {
    const nextLang = lang === "en" ? "hi" : "en";
    setLang(nextLang);
    try {
      localStorage.setItem(LANG_STORAGE_KEY, nextLang);
    } catch {}
  };

  const getPostLoginDestination = useCallback((defaultPath = "/dashboard"): string => {
    const queryRedirect = new URLSearchParams(location.search).get("redirect");
    const storedRedirect = sessionStorage.getItem("pgease_post_login_redirect");
    sessionStorage.removeItem("pgease_post_login_redirect");
    return queryRedirect || storedRedirect || defaultPath;
  }, [location.search]);

  // If already authenticated, redirect to destination or dashboard immediately
  useEffect(() => {
    const token = authStorage.getAccessToken();
    if (token) {
      navigate(getPostLoginDestination("/dashboard"), { replace: true });
    }
  }, [navigate, getPostLoginDestination]);

  // Remember last phone
  useEffect(() => {
    if (phone.length === 10) {
      try {
        localStorage.setItem(LAST_PHONE_KEY, phone);
      } catch {}
    }
  }, [phone]);

  // Autofocus OTP input when transitioning
  useEffect(() => {
    if (step === "otp") {
      const focusOtpInput = () => {
        const firstOtpSlot = document.querySelector<HTMLInputElement>(
          '[data-input-otp-slot="0"], input[autocomplete="one-time-code"]'
        );
        if (firstOtpSlot) {
          firstOtpSlot.focus();
        } else {
          const anyInput = document.querySelector<HTMLInputElement>("input[inputmode='numeric']");
          anyInput?.focus();
        }
      };

      const timer = setTimeout(focusOtpInput, 60);
      const timer2 = setTimeout(focusOtpInput, 200);
      return () => {
        clearTimeout(timer);
        clearTimeout(timer2);
      };
    }
  }, [step]);

  const triggerShake = useCallback(() => {
    setShaking(true);
    setTimeout(() => setShaking(false), 600);
  }, []);

  const handleSendOtp = async (targetChannel: OtpChannel = channel) => {
    if (isSignup && !firstTimeOwnerName.trim() && !isMdUp()) {
      setNameError("Please enter your name.");
      return;
    }
    if (!phoneValid) {
      setPhoneError("Please enter a valid 10-digit Indian mobile number (starting with 6–9).");
      toast({
        title: "Invalid phone number",
        description: "Please enter a valid 10-digit Indian mobile number starting with 6, 7, 8, or 9.",
        variant: "destructive",
      });
      return;
    }
    setNameError("");
    setPhoneError("");

    try {
      setIsSendingOtp(true);
      const res = await requestOtp(phone, targetChannel);
      setChannel(targetChannel);
      setOtpError("");
      setStep("otp");
      start(isMdUp() ? 30 : 60);

      toast({
        title: targetChannel === "whatsapp" ? "WhatsApp Code Sent" : "SMS Code Sent",
        description:
          targetChannel === "whatsapp"
            ? `A 4-digit code was sent to +91 ${phone} via WhatsApp.`
            : `A 4-digit code was sent to +91 ${phone} via SMS.`,
      });

      if (res?.devOtp) {
        toast({
          title: "Dev Mode OTP",
          description: `Use code: ${res.devOtp}`,
        });
      }
    } catch (error: any) {
      toastError(error, "Couldn't send OTP");
    } finally {
      setIsSendingOtp(false);
    }
  };

  const handleResend = (targetChannel: OtpChannel = channel) => {
    if (!canResend || isSendingOtp) return;
    setOtp("");
    handleSendOtp(targetChannel);
  };

  const handleVerifyOtp = useCallback(
    async (otpValue: string) => {
      if (otpValue.length !== 4) return;
      try {
        setIsVerifyingOtp(true);
        const data = await verifyOtp(phone, otpValue);

        // Check if this is a staff user
        const isStaffUser =
          (data as any).userType === "staff" ||
          Boolean((data as any).staff) ||
          authStorage.isStaff();

        if (isStaffUser) {
          const staffObj = (data as any).staff;
          if (staffObj) {
            authStorage.setPropertyOwner({
              id: staffObj.id,
              name: staffObj.name || "Staff",
              email: staffObj.email || "",
              mobileContactNumber: staffObj.mobileContactNumber || phone,
              ...staffObj,
            } as any);
            if (staffObj.propertyId) {
              appPrefs.setSelectedPgId(staffObj.propertyId);
            }
          }
          setShowSuccess(true);
          toast({
            title: "Authenticated Successfully",
            description: `Welcome back${staffObj?.name ? `, ${staffObj.name}` : ""}!`,
          });
          setTimeout(() => {
            navigate(getPostLoginDestination("/dashboard"), { replace: true });
          }, 500);
          return;
        }

        const currentName = data.propertyOwner?.name?.trim();
        const isPlaceholder =
          !currentName ||
          currentName.toLowerCase() === "owner" ||
          currentName.toLowerCase().startsWith("user_");
        const isFirstTime = Boolean(data.isNewUser || isPlaceholder);
        const collectedName = firstTimeOwnerName.trim();
        const mobileFlow = !isMdUp();

        // If the owner has no properties yet, route directly to /onboarding to set up their PG
        if (!data.hasProperties) {
          if (collectedName) {
            try {
              const updated = await updateMe({ name: collectedName });
              authStorage.setPropertyOwner({
                ...data.propertyOwner,
                name: updated?.name || collectedName,
              });
            } catch {
              authStorage.setPropertyOwner({
                ...data.propertyOwner,
                name: collectedName,
              });
            }
          }
          setShowSuccess(true);
          toast({
            title: "Authenticated Successfully",
            description: "Welcome to PG Ease! Let's set up your first PG.",
          });
          setTimeout(() => {
            navigate("/onboarding", { replace: true });
          }, 500);
          return;
        }

        if (mobileFlow || collectedName) {
          if (collectedName) {
            try {
              const updated = await updateMe({ name: collectedName });
              authStorage.setPropertyOwner({
                ...data.propertyOwner,
                name: updated?.name || collectedName,
              });
            } catch {
              authStorage.setPropertyOwner({
                ...data.propertyOwner,
                name: collectedName,
              });
            }
          }
          setShowSuccess(true);
          toast({
            title: "Authenticated Successfully",
            description: `Welcome${collectedName || currentName ? `, ${collectedName || currentName}` : ""}!`,
          });
          setTimeout(() => {
            navigate(getPostLoginDestination("/dashboard"), { replace: true });
          }, 700);
        } else if (isFirstTime) {
          // Desktop only: existing owner with properties but placeholder name enters name
          setVerifiedAuthData(data);
          setStep("first_time_name");
          toast({
            title: "Mobile Verified!",
            description: "Welcome to PG Ease! Please enter your name to complete your setup.",
          });
        } else {
          // Normal returning login: never ask for name, direct access
          setShowSuccess(true);
          toast({
            title: "Authenticated Successfully",
            description: `Welcome back${currentName ? `, ${currentName}` : ""}!`,
          });

          setTimeout(() => {
            navigate(getPostLoginDestination("/dashboard"), { replace: true });
          }, 500);
        }
      } catch (error: any) {
        triggerShake();
        setOtp("");
        const message = error?.message || "That code is not correct. Check the 4-digit code and try again.";
        setOtpError(message);
        toastError(error, "Wrong OTP");
      } finally {
        setIsVerifyingOtp(false);
      }
    },
    [phone, navigate, triggerShake, firstTimeOwnerName]
  );

  const handleSaveFirstTimeName = async (e?: React.FormEvent) => {
    if (e) e.preventDefault();
    const trimmed = firstTimeOwnerName.trim();
    if (!trimmed) {
      toast({
        title: "Name required",
        description: "Please enter your full name to proceed.",
        variant: "destructive",
      });
      return;
    }

    try {
      setIsSavingName(true);

      // 1. Immediately store the owner name in local storage session
      if (verifiedAuthData) {
        authStorage.setPropertyOwner({
          ...verifiedAuthData.propertyOwner,
          name: trimmed,
        });
      }

      // 2. Sync name & email with backend profile API (only for owners)
      if (!authStorage.isStaff()) {
        try {
          const updated = await updateMe({
            name: trimmed,
            email: firstTimeOwnerEmail.trim() || undefined,
          });
          if (updated?.name) {
            authStorage.setPropertyOwner({
              ...(verifiedAuthData?.propertyOwner || {}),
              ...updated,
              name: updated.name,
            });
          }
        } catch (err) {
          console.warn("[Login] Could not sync owner name to server immediately:", err);
        }
      }

      setShowSuccess(true);
      toast({
        title: `Welcome, ${trimmed}!`,
        description: "Your PG Ease account is ready.",
      });

      setTimeout(() => {
        if (!verifiedAuthData?.hasProperties) {
          navigate("/onboarding", { replace: true });
        } else {
          navigate(getPostLoginDestination("/dashboard"), { replace: true });
        }
      }, 500);
    } catch {
      if (verifiedAuthData) {
        authStorage.setPropertyOwner({
          ...verifiedAuthData.propertyOwner,
          name: trimmed,
        });
      }
      setShowSuccess(true);
      setTimeout(() => {
        if (!verifiedAuthData?.hasProperties) {
          navigate("/onboarding", { replace: true });
        } else {
          navigate(getPostLoginDestination("/dashboard"), { replace: true });
        }
      }, 500);
    } finally {
      setIsSavingName(false);
    }
  };

  const handleOtpChange = useCallback(
    (value: string) => {
      const cleaned = clampDigits(value, 4);
      setOtp(cleaned);
      setOtpError("");
      if (cleaned.length === 4) {
        handleVerifyOtp(cleaned);
      }
    },
    [handleVerifyOtp]
  );

  const handlePhoneKeyDown = (e: React.KeyboardEvent) => {
    if (e.key === "Enter" && phoneValid && !isSendingOtp) {
      e.preventDefault();
      handleSendOtp(channel);
    }
  };

  return (
    <>
    <MobileAuthSheet
      isSignup={isSignup}
      lang={lang}
      onLangToggle={handleLangToggle}
      step={step}
      showSuccess={showSuccess}
      ownerName={firstTimeOwnerName}
      onOwnerNameChange={(v) => {
        setFirstTimeOwnerName(v);
        setNameError("");
      }}
      nameError={nameError}
      ownerEmail={firstTimeOwnerEmail}
      onOwnerEmailChange={(v) => setFirstTimeOwnerEmail(v)}
      onSaveFirstTimeName={handleSaveFirstTimeName}
      isSavingName={isSavingName}
      phone={phone}
      onPhoneChange={(v) => {
        setPhone(cleanPhoneInput(v));
        setPhoneError("");
      }}
      phoneError={phoneError}
      channel={channel}
      onChannel={setChannel}
      onSendOtp={() => handleSendOtp(channel)}
      isSendingOtp={isSendingOtp}
      canSubmitPhone={canSubmitPhone}
      otp={otp}
      onOtpChange={handleOtpChange}
      otpError={otpError}
      onVerify={() => handleVerifyOtp(otp)}
      isVerifyingOtp={isVerifyingOtp}
      onChangeNumber={() => {
        setOtp("");
        setOtpError("");
        setStep("phone");
        reset();
      }}
      onResend={() => handleResend(channel)}
      onResendChannel={(ch) => handleSendOtp(ch)}
      secondsLeft={secondsLeft}
      canResend={canResend}
      shaking={shaking}
    />
    <div className="hidden md:flex min-h-dvh lg:h-dvh lg:max-h-dvh lg:overflow-hidden flex-col justify-between bg-[#F8FAFB] dark:bg-[#0B1220] text-[#18212B] dark:text-slate-100 select-none overflow-x-hidden">
      {/* ================= TOP NAVBAR ================= */}
      <header data-website-chrome className="shrink-0 w-full bg-white dark:bg-[#0F172A] border-b border-gray-100 dark:border-slate-800 px-3.5 sm:px-8 lg:px-10 py-2.5 sm:py-3 flex items-center justify-between gap-2">
        {/* Logo & Portal Badge (Never Wraps) */}
        <div className="flex items-center gap-2 sm:gap-3 min-w-0">
          <div className="flex items-center gap-1.5 sm:gap-2 shrink-0">
            <img
              src={pgeaseLogo}
              className="h-7 w-7 sm:h-8 sm:w-8 rounded-lg shadow-2xs object-cover shrink-0"
              alt="PG Ease"
            />
            <span className="font-extrabold text-[16px] sm:text-[17px] tracking-tight text-[#18212B] dark:text-white whitespace-nowrap">
              PG Ease
            </span>
          </div>
          <span className="hidden sm:inline-flex px-2.5 py-0.5 rounded-full border border-[#008080]/30 text-[#008080] bg-[#E8F4F4] text-[10px] sm:text-[11px] font-bold tracking-wider uppercase select-none shrink-0 whitespace-nowrap">
            OWNER & MANAGER PORTAL
          </span>
          <span className="sm:hidden px-2 py-0.5 rounded-full border border-[#008080]/30 text-[#008080] bg-[#E8F4F4] text-[9.5px] font-bold tracking-wider uppercase select-none shrink-0 whitespace-nowrap">
            OWNER PORTAL
          </span>
        </div>

        {/* Right Controls */}
        <div className="flex items-center gap-2 sm:gap-4 shrink-0">
          <ThemeToggle />
          {/* Language Selector */}
          <button
            type="button"
            onClick={handleLangToggle}
            className="flex items-center gap-1.5 px-2.5 py-1.5 rounded-lg border border-gray-200 dark:border-slate-700 bg-white dark:bg-slate-800 hover:bg-gray-50 dark:hover:bg-slate-700 text-xs font-semibold text-gray-700 dark:text-slate-100 shadow-2xs transition-colors shrink-0"
          >
            <Globe className="h-3.5 w-3.5 text-gray-500 dark:text-slate-300 shrink-0" />
            <span>{lang === "en" ? "English" : "हिन्दी"}</span>
            <ChevronDown className="h-3 w-3 text-gray-400 dark:text-slate-300 shrink-0" />
          </button>

          {/* Support Phone - Desktop/Tablet */}
          <div className="hidden md:flex items-center gap-1.5 text-xs text-gray-700 dark:text-slate-200 shrink-0">
            <WhatsAppIcon size={15} />
            <span className="text-gray-500 dark:text-slate-400 font-medium">Support:</span>
            <a
              href={supportWhatsAppUrl()}
              target="_blank"
              rel="noopener noreferrer"
              className="font-bold text-gray-900 dark:text-white hover:text-[#008080] dark:hover:text-teal-300 transition-colors tabular-nums"
            >
              {SUPPORT_PHONE_DISPLAY}
            </a>
          </div>
        </div>
      </header>

      {/* ================= MAIN CONTAINER ================= */}
      <main className="flex-1 min-h-0 flex items-center justify-center p-3 sm:p-5 lg:p-4 xl:p-6 w-full max-w-[1240px] mx-auto">
        {/* Centered Large Card Container */}
        <div className="w-full max-w-[440px] lg:max-w-none max-h-full bg-white dark:bg-[#0F172A] rounded-2xl sm:rounded-[24px] lg:rounded-[28px] shadow-xl border border-gray-100 dark:border-slate-800 flex flex-col lg:flex-row overflow-hidden">
          {/* ================= LEFT SHOWCASE PANEL (DESKTOP ONLY) ================= */}
          <div className="hidden lg:flex lg:w-[53%] xl:w-[54%] bg-gradient-to-br from-[#064245] via-[#043336] to-[#022426] text-white p-5 sm:p-7 lg:p-6 xl:p-8 flex-col justify-between relative overflow-y-auto lg:overflow-visible select-none">
            {/* Subtle micro dot grid background */}
            <div
              className="absolute inset-0 opacity-[0.06] pointer-events-none"
              style={{
                backgroundImage: "radial-gradient(circle at 1px 1px, #ffffff 1px, transparent 0)",
                backgroundSize: "22px 22px",
              }}
            />

            {/* Content Area */}
            <div className="relative z-10 space-y-3.5 sm:space-y-5 lg:space-y-4 xl:space-y-5">
              {/* Pill Badge */}
              <div className="inline-flex items-center gap-2 px-3 py-1 rounded-full bg-white/10 border border-white/15 text-white/90 text-xs font-medium backdrop-blur-sm">
                <span className="h-2 w-2 rounded-full bg-emerald-400 animate-pulse shrink-0" />
                <span className="text-[11px] sm:text-xs leading-tight">{T.trustedPill}</span>
              </div>

              {/* Main Heading */}
              <div className="space-y-2">
                <h1 className="text-2xl sm:text-3xl lg:text-[27px] xl:text-[32px] font-extrabold tracking-tight leading-[1.18] text-white">
                  {T.headlineLead}{" "}
                  <span className="text-[#5CE1E6]">{T.headlineHighlight}</span>
                </h1>
                <p className="text-xs sm:text-[13px] text-white/75 max-w-lg leading-relaxed">
                  {T.subHeadline}
                </p>
              </div>

              {/* 4 Benefit Points */}
              <div className="space-y-2 sm:space-y-2.5">
                {[
                  { icon: Banknote, text: T.bullet1 },
                  { icon: ShieldCheck, text: T.bullet2 },
                  { icon: LayoutGrid, text: T.bullet3 },
                  { icon: Check, text: T.bullet4 },
                ].map(({ icon: Icon, text }, i) => (
                  <div key={i} className="flex items-center gap-2.5 sm:gap-3">
                    <div className="h-6 w-6 sm:h-7 sm:w-7 rounded-full bg-[#5CE1E6]/15 border border-[#5CE1E6]/30 flex items-center justify-center shrink-0 text-[#5CE1E6]">
                      <Icon className="h-3 w-3 sm:h-3.5 sm:w-3.5" />
                    </div>
                    <span className="text-xs sm:text-[13px] text-white/90 font-medium leading-snug">{text}</span>
                  </div>
                ))}
              </div>

              {/* Price + Free for tenants */}
              <div className="flex flex-wrap items-center gap-2 pt-1">
                <span className="px-3 py-1 rounded-full border border-emerald-400/40 bg-emerald-400/10 text-emerald-300 text-[11px] sm:text-xs font-bold tracking-wide">
                  {T.freeTenants}
                </span>
                <span className="px-3 py-1 rounded-full border border-white/15 bg-white/5 text-white/85 text-[11px] sm:text-xs font-semibold">
                  {T.priceNote}
                </span>
              </div>

              <p className="text-[12px] sm:text-[13px] font-semibold text-[#5CE1E6]/90 pt-0.5">
                {T.closingNote}
              </p>
            </div>
          </div>

          {/* ================= RIGHT AUTHENTICATION PANEL ================= */}
          <div className="w-full lg:w-[47%] xl:w-[46%] p-5 sm:p-7 lg:p-6 xl:p-8 flex flex-col justify-center bg-white dark:bg-[#0F172A] overflow-y-auto">
            {showSuccess ? (
              <div className="flex flex-col items-center gap-3 py-10 text-center">
                <div className="h-13 w-13 rounded-full bg-[#ECFAF1] border border-[#B4E5C5] flex items-center justify-center text-[#157F3D]">
                  <Check className="h-7 w-7 stroke-[2.5]" />
                </div>
                <div>
                  <h3 className="text-lg font-bold text-[#18212B]">
                    Authenticated Successfully
                  </h3>
                  <p className="text-xs text-gray-500 mt-1">
                    Connecting to your property portfolio...
                  </p>
                </div>
              </div>
            ) : step === "first_time_name" ? (
              /* First-Time Sign Up: Prompt for PG Owner Name */
              <form
                onSubmit={handleSaveFirstTimeName}
                className="space-y-4 max-w-[390px] sm:max-w-[420px] mx-auto w-full animate-in fade-in duration-300"
              >
                <div className="space-y-1.5">
                  <div className="inline-flex items-center gap-1.5 px-2.5 py-1 rounded-full bg-[#E8F4F4] text-[#008080] text-xs font-bold">
                    <Sparkles className="h-3.5 w-3.5 text-[#008080]" />
                    <span>First-Time Setup</span>
                  </div>
                  <h2 className="text-2xl sm:text-[25px] font-extrabold text-[#18212B] tracking-tight">
                    {T.firstTimeTitle}
                  </h2>
                  <p className="text-xs text-gray-500 leading-relaxed">
                    {T.firstTimeSubtitle}
                  </p>
                </div>

                <div className="space-y-1 pt-1">
                  <label className="text-[11px] font-bold text-gray-600 uppercase tracking-wider flex items-center gap-1.5">
                    <User className="h-3.5 w-3.5 text-[#008080]" />
                    <span>{T.nameLabel}</span>
                  </label>
                  <div className="flex rounded-lg border border-gray-300 bg-white overflow-hidden focus-within:border-[#008080] focus-within:ring-2 focus-within:ring-[#CCE6E6] h-11 sm:h-12 transition-all">
                    <input
                      autoFocus
                      maxLength={100}
                      value={firstTimeOwnerName}
                      onChange={(e) => setFirstTimeOwnerName(e.target.value.slice(0, 100))}
                      onPaste={(e) => {
                        const paste = e.clipboardData.getData("text");
                        if (firstTimeOwnerName.length + paste.length > 100) {
                          e.preventDefault();
                          const allowed = 100 - firstTimeOwnerName.length;
                          setFirstTimeOwnerName((prev) => (prev + paste.slice(0, Math.max(0, allowed))).slice(0, 100));
                        }
                      }}
                      placeholder={T.namePlaceholder}
                      autoComplete="name"
                      className="flex-1 h-full px-3 text-sm font-semibold text-gray-900 placeholder:text-gray-400 outline-none"
                    />
                  </div>
                  <div className="flex justify-between items-center text-[10.5px] sm:text-[11px] text-gray-400">
                    <span>{T.nameHint}</span>
                    <span className={`font-mono tabular-nums ${firstTimeOwnerName.length >= 100 ? "text-red-500 font-semibold" : "text-gray-400"}`}>
                      {firstTimeOwnerName.length}/100
                    </span>
                  </div>
                </div>

                <div className="space-y-1 pt-1">
                  <label className="text-[11px] font-bold text-gray-600 uppercase tracking-wider flex items-center gap-1.5">
                    <span>Email Address (Optional · for receipts &amp; Easebuzz)</span>
                  </label>
                  <div className="flex rounded-lg border border-gray-300 bg-white overflow-hidden focus-within:border-[#008080] focus-within:ring-2 focus-within:ring-[#CCE6E6] h-11 sm:h-12 transition-all">
                    <input
                      type="email"
                      maxLength={150}
                      value={firstTimeOwnerEmail}
                      onChange={(e) => setFirstTimeOwnerEmail(e.target.value)}
                      placeholder="owner@example.com"
                      autoComplete="email"
                      className="flex-1 h-full px-3 text-sm font-semibold text-gray-900 placeholder:text-gray-400 outline-none"
                    />
                  </div>
                </div>

                <button
                  type="submit"
                  disabled={!firstTimeOwnerName.trim() || isSavingName}
                  className="w-full h-11 sm:h-12 rounded-lg bg-[#007A78] hover:bg-[#006866] active:bg-[#005755] text-white font-bold text-sm flex items-center justify-center gap-2 shadow-xs transition-all disabled:opacity-50 disabled:cursor-not-allowed mt-2"
                >
                  {isSavingName ? (
                    <>
                      <Loader2 className="h-4 w-4 animate-spin text-white" />
                      <span>{T.firstTimeSaving}</span>
                    </>
                  ) : (
                    <>
                      <span>{T.firstTimeContinue}</span>
                      <ArrowRight className="h-4 w-4" />
                    </>
                  )}
                </button>
              </form>
            ) : step === "phone" ? (
              <div className="space-y-3.5 sm:space-y-4 max-w-[390px] sm:max-w-[420px] mx-auto w-full">
                {/* Mobile Social Proof Strip */}
                <div className="lg:hidden flex items-center justify-between p-2.5 rounded-xl bg-gradient-to-r from-[#064245] to-[#043336] text-white shadow-2xs">
                  <div className="flex items-center gap-1.5 min-w-0">
                    <span className="h-2 w-2 rounded-full bg-emerald-400 animate-pulse shrink-0" />
                    <span className="text-[11px] font-bold text-white truncate">
                      Smart Operating System for PGs
                    </span>
                  </div>
                  <span className="text-[10px] text-[#5CE1E6] font-bold shrink-0 bg-white/10 px-2 py-0.5 rounded-full">
                    ★ PG Ease
                  </span>
                </div>

                <div className="space-y-1">
                  <h2 className="text-2xl sm:text-[25px] font-extrabold text-[#18212B] dark:text-white tracking-tight">
                    {T.titleSignIn}
                  </h2>
                  <p className="text-xs text-gray-500 dark:text-slate-400">
                    {T.subtitleSignIn}
                  </p>
                </div>

                {/* Phone Input Box */}
                <div className="flex items-center rounded-2xl border border-gray-200 dark:border-slate-700 bg-white dark:bg-slate-900 px-3 py-2 shadow-sm focus-within:border-[#008080] focus-within:ring-2 focus-within:ring-[#008080]/10 transition-all">
                  {/* Flag + Country Code Pill */}
                  <div className="flex items-center gap-1.5 rounded-xl bg-gray-50 dark:bg-slate-800 border border-gray-200/80 dark:border-slate-700 px-2.5 py-1.5 text-xs font-bold text-gray-800 dark:text-slate-100 mr-2.5 flex-shrink-0">
                    <span className="text-sm">🇮🇳</span>
                    <span>+91</span>
                  </div>

                  <input
                    value={phone}
                    onChange={(e) => setPhone(cleanPhoneInput(e.target.value))}
                    onKeyDown={handlePhoneKeyDown}
                    placeholder="Enter 10-digit number"
                    inputMode="numeric"
                    autoComplete="tel"
                    className="w-full bg-transparent text-sm font-semibold text-gray-900 dark:text-white placeholder:text-gray-400 dark:placeholder:text-slate-400 focus:outline-none tracking-wide"
                  />
                </div>

                {/* Channel Selector with Official WhatsApp Logo */}
                <div className="flex items-center justify-between text-xs pt-0.5 px-0.5">
                  <span className="text-gray-400 dark:text-slate-300 font-medium">Receive OTP via:</span>
                  <div className="flex items-center gap-1.5">
                    <button
                      type="button"
                      onClick={() => setChannel("whatsapp")}
                      className={`flex items-center gap-1.5 rounded-full px-3 py-1.5 text-xs font-semibold transition-all ${
                        channel === "whatsapp"
                          ? "bg-emerald-50 dark:bg-emerald-950/60 text-emerald-800 dark:text-emerald-200 border border-emerald-400 font-bold shadow-xs"
                          : "text-gray-500 dark:text-slate-200 hover:bg-gray-100 dark:hover:bg-slate-800 border border-transparent"
                      }`}
                    >
                      <WhatsAppIcon className="h-3.5 w-3.5" size={14} />
                      <span>WhatsApp</span>
                    </button>

                    <button
                      type="button"
                      onClick={() => setChannel("sms")}
                      className={`flex items-center gap-1.5 rounded-full px-3 py-1.5 text-xs font-semibold transition-all ${
                        channel === "sms"
                          ? "bg-teal-50 dark:bg-teal-950/60 text-teal-800 dark:text-teal-200 border border-teal-400 font-bold shadow-xs"
                          : "text-gray-500 dark:text-slate-200 hover:bg-gray-100 dark:hover:bg-slate-800 border border-transparent"
                      }`}
                    >
                      <Smartphone className="h-3.5 w-3.5 text-[#008080] dark:text-teal-300" />
                      <span>SMS</span>
                    </button>
                  </div>
                </div>

                {/* Primary Button */}
                <button
                  type="button"
                  disabled={!phoneValid || isSendingOtp}
                  onClick={() => handleSendOtp(channel)}
                  className="w-full flex items-center justify-center gap-2 rounded-2xl bg-[#008080] py-3.5 text-sm font-bold text-white shadow-md shadow-[#008080]/25 hover:bg-[#006b6b] active:scale-[0.98] transition-all disabled:opacity-50 disabled:pointer-events-none tap-target"
                >
                  {isSendingOtp ? (
                    <>
                      <Loader2 className="h-4 w-4 animate-spin text-white" />
                      <span>{T.sending}</span>
                    </>
                  ) : (
                    <>
                      {channel === "whatsapp" ? (
                        <WhatsAppIcon size={16} />
                      ) : (
                        <Smartphone className="h-4 w-4 text-white" />
                      )}
                      <span>{channel === "whatsapp" ? T.sendOtpWhatsapp : T.sendOtpSms}</span>
                      <ArrowRight className="h-4 w-4" />
                    </>
                  )}
                </button>

                {/* Customer Support + Tenant App Card + Footer Tutorial */}
                <div className="space-y-2.5 pt-2">
                  <div className="flex items-center gap-3">
                    <div className="h-px flex-1 bg-gray-200 dark:bg-slate-800" />
                    <span className="text-[10.5px] font-semibold uppercase tracking-wider text-gray-400 dark:text-slate-400">
                      Customer support
                    </span>
                    <div className="h-px flex-1 bg-gray-200 dark:bg-slate-800" />
                  </div>

                  <div className="grid grid-cols-2 gap-2">
                    <a
                      href={SUPPORT_PHONE_TEL}
                      className="h-9 rounded-xl border border-gray-200 dark:border-slate-700 bg-gray-50/70 dark:bg-slate-900 flex items-center justify-center gap-1.5 text-xs font-semibold text-gray-800 dark:text-slate-100 hover:border-[#008080] transition-colors"
                    >
                      <Phone className="h-3.5 w-3.5 text-[#008080] dark:text-teal-300" />
                      <span>Call us</span>
                    </a>
                    <button
                      type="button"
                      onClick={() =>
                        void openExternalUrl(
                          supportWhatsAppUrl("Hi, I need help logging in to PG Ease Manager.")
                        )
                      }
                      className="h-9 rounded-xl border border-gray-200 dark:border-slate-700 bg-gray-50/70 dark:bg-slate-900 flex items-center justify-center gap-1.5 text-xs font-semibold text-gray-800 dark:text-slate-100 hover:border-[#008080] transition-colors"
                    >
                      <WhatsAppIcon size={14} />
                      <span>WhatsApp</span>
                    </button>
                  </div>

                  {(() => {
                    const tenantLink = resolveTenantAppLink();
                    return (
                      <div className="rounded-xl border border-teal-200/80 dark:border-teal-800/60 bg-teal-50/60 dark:bg-teal-950/30 p-2.5 flex items-center justify-between gap-2">
                        <div className="min-w-0">
                          <p className="text-[11.5px] font-bold text-[#18212B] dark:text-white">
                            Are you a tenant?
                          </p>
                          <p className="text-[10.5px] text-gray-600 dark:text-slate-300 leading-snug">
                            Use the PG Ease tenant app to see your dues and pay rent
                          </p>
                        </div>
                        <button
                          type="button"
                          onClick={() => void openExternalUrl(tenantLink.url)}
                          className="shrink-0 inline-flex items-center gap-1 rounded-lg bg-[#008080] px-2.5 py-1.5 text-[11px] font-semibold text-white hover:bg-[#006B6B] transition-colors"
                        >
                          <span>{tenantLink.kind === "play" ? "Play Store" : "Open app"}</span>
                          <ExternalLink className="h-3 w-3" />
                        </button>
                      </div>
                    );
                  })()}

                  <div className="flex flex-col items-center gap-1 pt-0.5 text-[10.5px] text-gray-400">
                    <button
                      type="button"
                      onClick={() => void openExternalUrl(HELP_CENTER_URL)}
                      className="inline-flex items-center gap-1 font-semibold text-[#008080] dark:text-teal-300 hover:underline"
                    >
                      <PlayCircle className="h-3.5 w-3.5" />
                      <span>Watch how PG Ease works</span>
                    </button>
                    <p>
                      By continuing, you agree to PG Ease&apos;s{" "}
                      <a
                        href="https://pgease.com/terms/owners"
                        target="_blank"
                        rel="noopener noreferrer"
                        className="underline hover:text-gray-700"
                      >
                        Terms of Service
                      </a>
                      ,{" "}
                      <a
                        href="https://pgease.com/privacy-policy/owners"
                        target="_blank"
                        rel="noopener noreferrer"
                        className="underline hover:text-gray-700"
                      >
                        Privacy Policy
                      </a>{" "}
                      and{" "}
                      <a
                        href="https://pgease.com/refund-policy/owners"
                        target="_blank"
                        rel="noopener noreferrer"
                        className="underline hover:text-gray-700"
                      >
                        Refund Policy
                      </a>
                      .
                    </p>
                  </div>
                </div>
              </div>
            ) : (
              /* Step 2: OTP Verification */
              <div className={`space-y-4 max-w-[390px] sm:max-w-[420px] mx-auto w-full ${shaking ? "animate-shake" : ""}`}>
                <div className="space-y-1">
                  <span className="text-[11px] font-bold uppercase tracking-wider text-[#008080]">
                    Security Verification
                  </span>
                  <h2 className="text-2xl font-bold text-[#18212B] dark:text-white tracking-tight">
                    {T.verifyTitle}
                  </h2>
                  <div className="text-xs text-gray-500 dark:text-slate-400 leading-normal flex items-center flex-wrap gap-1">
                    <span>{channel === "whatsapp" ? T.verifySubWhatsapp : T.verifySubSms}</span>
                    <span className="font-bold text-gray-900 dark:text-white tabular-nums">+91 {phone}</span>
                    <button
                      type="button"
                      onClick={() => {
                        setOtp("");
                        setStep("phone");
                        reset();
                      }}
                      className="ml-1 inline-flex items-center gap-0.5 text-[#008080] text-[11px] hover:underline font-semibold"
                    >
                      <Pencil className="h-3 w-3" /> {T.editNumber}
                    </button>
                  </div>
                </div>

                {/* 4-Slot OTP Inputs */}
                <div className="space-y-2 py-1">
                  <label className="text-[11px] font-semibold text-gray-600 uppercase tracking-wider block">
                    Enter 4-Digit Security Code
                  </label>
                  <InputOTP
                    autoFocus
                    maxLength={4}
                    value={otp}
                    onChange={handleOtpChange}
                    onKeyDown={(e) => {
                      if (e.key === "Enter" && otp.length === 4 && !isVerifyingOtp) {
                        e.preventDefault();
                        handleVerifyOtp(otp);
                      }
                    }}
                    containerClassName="w-full justify-center"
                    autoComplete="one-time-code"
                  >
                    <InputOTPGroup className="flex gap-2 sm:gap-3 justify-center">
                      {[0, 1, 2, 3].map((i) => (
                        <InputOTPSlot
                          key={i}
                          index={i}
                          className="h-11 w-11 sm:h-12 sm:w-12 rounded-lg border border-gray-300 bg-white text-[19px] sm:text-[20px] font-bold text-gray-900 tabular-nums shadow-2xs focus:border-[#008080] focus:ring-2 focus:ring-[#CCE6E6]"
                        />
                      ))}
                    </InputOTPGroup>
                  </InputOTP>
                  {otpError ? (
                    <p className="text-center text-sm font-medium text-red-600" role="alert">
                      {otpError}
                    </p>
                  ) : null}
                </div>

                <button
                  type="button"
                  disabled={otp.length !== 4 || isVerifyingOtp}
                  onClick={() => handleVerifyOtp(otp)}
                  className="w-full h-11 sm:h-12 rounded-lg bg-[#007A78] hover:bg-[#006866] active:bg-[#005755] text-white font-bold text-sm flex items-center justify-center gap-2 shadow-xs transition-all disabled:opacity-50 disabled:cursor-not-allowed"
                >
                  {isVerifyingOtp ? (
                    <>
                      <Loader2 className="h-4 w-4 animate-spin text-white" />
                      <span>{T.verifying}</span>
                    </>
                  ) : (
                    <>
                      <span>{T.verifyBtn}</span>
                      <ArrowRight className="h-4 w-4" />
                    </>
                  )}
                </button>

                {/* Resend Options */}
                <div className="space-y-2 pt-2 border-t border-gray-100">
                  <div className="flex items-center justify-between text-xs">
                    <div className="flex items-center gap-1.5 text-gray-500">
                      {!canResend && <CircularTimer seconds={secondsLeft} total={30} />}
                      <span className="text-[11px] tabular-nums">
                        {canResend ? "" : `${T.resendIn} ${secondsLeft}s`}
                      </span>
                    </div>

                    <button
                      type="button"
                      onClick={() => handleResend(channel)}
                      disabled={!canResend || isSendingOtp}
                      className={`font-semibold inline-flex items-center gap-1.5 transition ${
                        canResend && !isSendingOtp
                          ? "text-[#008080] hover:underline"
                          : "text-gray-400 cursor-not-allowed"
                      }`}
                    >
                      {channel === "whatsapp" ? (
                        <WhatsAppIcon size={15} />
                      ) : (
                        <MessageSquare className="h-3.5 w-3.5 text-[#008080]" />
                      )}
                      <span>{channel === "whatsapp" ? T.resendWhatsapp : T.resendSms}</span>
                    </button>
                  </div>

                  <div className="text-center pt-1">
                    <button
                      type="button"
                      onClick={() => handleSendOtp(channel === "whatsapp" ? "sms" : "whatsapp")}
                      disabled={!canResend || isSendingOtp}
                      className={`text-[11px] transition-colors inline-flex items-center gap-1 font-medium ${
                        canResend && !isSendingOtp
                          ? "text-gray-500 hover:text-gray-800"
                          : "text-gray-400 cursor-not-allowed opacity-60"
                      }`}
                    >
                      <span>{T.switchChannelPrompt}</span>
                      <span className="text-[#008080] underline font-semibold inline-flex items-center gap-1">
                        {channel === "whatsapp" ? (
                          <>
                            <MessageSquare className="h-3 w-3" />
                            {T.resendSms}
                          </>
                        ) : (
                          <>
                            <WhatsAppIcon size={13} />
                            {T.resendWhatsapp}
                          </>
                        )}
                      </span>
                    </button>
                  </div>
                </div>
              </div>
            )}
          </div>
        </div>
      </main>

      {/* ================= BOTTOM FOOTER BAR ================= */}
      <footer data-website-chrome className="shrink-0 w-full py-2.5 px-4 text-center border-t border-gray-100 dark:border-slate-800 bg-[#F4F6F8]/80 dark:bg-[#0F172A] select-none">
        <div className="max-w-[1240px] mx-auto flex flex-col sm:flex-row items-center justify-between gap-1.5 sm:gap-3 text-center sm:text-left">
          <div className="flex items-center justify-center sm:justify-start gap-2 text-xs font-semibold text-gray-700 dark:text-slate-200">
            <span className="h-2 w-2 rounded-full bg-[#008080] shrink-0" />
            <span>{T.footerTagline}</span>
          </div>
          <div className="text-[11px] text-gray-400 dark:text-slate-400">
            © 2026 PG Ease Solutions
          </div>
        </div>
      </footer>
    </div>
    </>
  );
}
