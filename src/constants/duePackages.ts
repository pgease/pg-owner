export interface DuePackageItem {
  key: string;
  name: string;
  category: string;
  amountType: "fixed" | "variable" | "per_unit";
  defaultAmount?: number;
  unitRate?: number;
  description: string;
}

export const SYSTEM_DUE_PACKAGES: DuePackageItem[] = [
  { key: "rent", name: "Monthly Rent", category: "rent", amountType: "variable", description: "Recurring monthly bed or room rent" },
  { key: "security_deposit", name: "Security Deposit", category: "security_deposit", amountType: "variable", description: "Refundable stay security deposit" },
  { key: "electricity", name: "Electricity Bill", category: "electricity", amountType: "per_unit", unitRate: 5, description: "Metered or fixed electricity charge" },
  { key: "mess", name: "Mess / Food Charge", category: "mess", amountType: "variable", description: "Monthly dining and meal charges" },
  { key: "wifi", name: "WiFi / Internet", category: "wifi", amountType: "fixed", defaultAmount: 300, description: "High-speed broadband fee" },
  { key: "maintenance", name: "Maintenance Bill", category: "maintenance", amountType: "fixed", defaultAmount: 500, description: "Common area upkeep & cleaning" },
  { key: "laundry", name: "Laundry", category: "laundry", amountType: "fixed", defaultAmount: 400, description: "Washing & ironing service" },
  { key: "late_fine", name: "Manual Late Fine", category: "late_fine", amountType: "variable", description: "Overdue rent late fee" },
  { key: "kyc_charge", name: "KYC Charge", category: "kyc", amountType: "fixed", defaultAmount: 49, description: "Digital Aadhaar KYC verification fee" },
  { key: "agreement_charge", name: "Agreement Charges", category: "agreement", amountType: "fixed", defaultAmount: 199, description: "Digital rental agreement & eSign" },
  { key: "joining_fee", name: "Joining Fee", category: "joining_fee", amountType: "variable", description: "One-time onboarding fee" },
  { key: "water", name: "Water Charges", category: "water", amountType: "fixed", defaultAmount: 200, description: "RO drinking & utility water" },
  { key: "parking", name: "Parking Fee", category: "parking", amountType: "fixed", defaultAmount: 500, description: "Two-wheeler / four-wheeler parking" },
  { key: "ac_charge", name: "AC Usage Charge", category: "ac", amountType: "variable", description: "Air conditioning usage fee" },
  { key: "guest_stay", name: "Guest Stay Fee", category: "guest", amountType: "variable", description: "Visitor / extra bed charge" },
  { key: "damage", name: "Damage / Repair", category: "damage", amountType: "variable", description: "Room or asset damage recovery" },
  { key: "police_verification", name: "Police Verification", category: "police_verification", amountType: "fixed", defaultAmount: 100, description: "Local verification filing fee" },
  { key: "other", name: "Other / Custom", category: "other", amountType: "variable", description: "Any custom miscellaneous charge" },
];
