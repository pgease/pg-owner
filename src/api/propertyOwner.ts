import { authStorage, httpRequest } from "./http";

export const PROPERTY_OWNER_BASE = "/property-owners";
export const TENANT_BASE = "/tenants";

/**
 * Property id is **only** in the URL path (not repeated in the body).
 * `POST /api/property-owners/add-tenant/:propertyId`
 */
function propertyOwnerAddTenantPath(propertyId: string): string {
  return `${PROPERTY_OWNER_BASE}/add-tenant/${propertyId}`;
}

export type OtpChannel = "whatsapp" | "sms";

export interface RequestOtpPayload {
  mobileNumber: string;
  channel?: OtpChannel;
  name?: string;
  pgOwnerName?: string;
}

export interface RequestOtpResponse {
  message: string;
  expiresIn: number;
  devOtp?: string;
}

export interface PropertyOwner {
  id: string;
  name: string;
  email: string | null;
  mobileContactNumber: string;
  countryCode: string | null;
  kycInfo: unknown | null;
  language: string;
  bankDetails: unknown | null;
  createdBy: string;
  referralCode?: string;
  referredByCode?: string | null;
  profilePhotoUrl?: string | null;
  profilePhotoKey?: string | null;
  photoUrl?: string | null;
  imageUrl?: string | null;
  createdAt: string;
}

export interface VerifyOtpResponse {
  accessToken: string;
  refreshToken: string;
  propertyOwner: PropertyOwner;
  isNewUser: boolean;
  hasProperties: boolean;
  propertyCount: number;
}

export async function requestOtp(
  mobileOrPayload: string | RequestOtpPayload,
  channel?: OtpChannel
) {
  let mobileNumber: string;
  let ch: OtpChannel | undefined = channel;

  if (typeof mobileOrPayload === "string") {
    mobileNumber = mobileOrPayload;
  } else {
    mobileNumber = mobileOrPayload.mobileNumber;
    ch = mobileOrPayload.channel ?? channel;
  }

  const body: RequestOtpPayload = { mobileNumber };
  if (ch === "whatsapp") {
    body.channel = "whatsapp";
  } else if (ch === "sms") {
    body.channel = "sms";
  }

  return httpRequest<RequestOtpResponse>(`${PROPERTY_OWNER_BASE}/otp/request`, {
    method: "POST",
    body,
  });
}

export const requestOwnerOtp = requestOtp;

export async function requestTenantOtp(
  mobileOrPayload: string | RequestOtpPayload,
  channel?: OtpChannel
) {
  let mobileNumber: string;
  let ch: OtpChannel | undefined = channel;

  if (typeof mobileOrPayload === "string") {
    mobileNumber = mobileOrPayload;
  } else {
    mobileNumber = mobileOrPayload.mobileNumber;
    ch = mobileOrPayload.channel ?? channel;
  }

  const body: RequestOtpPayload = { mobileNumber };
  if (ch === "whatsapp") {
    body.channel = "whatsapp";
  } else if (ch === "sms") {
    body.channel = "sms";
  }

  return httpRequest<RequestOtpResponse>(`${TENANT_BASE}/otp/request`, {
    method: "POST",
    body,
  });
}

export async function verifyOtp(mobileNumber: string, otp: string, name?: string, location?: string) {
  const body: Record<string, unknown> = { mobileNumber, otp };
  if (name?.trim()) {
    body.name = name.trim();
    body.pgOwnerName = name.trim();
    body.ownerName = name.trim();
  }
  if (location?.trim()) {
    body.location = location.trim();
  }
  const isNative = typeof window !== "undefined" && Boolean((window as any).Capacitor?.isNativePlatform?.());
  const data = await httpRequest<VerifyOtpResponse>(`${PROPERTY_OWNER_BASE}/otp/verify`, {
    method: "POST",
    headers: { "x-client-surface": isNative ? "owner_app" : "owner_web" },
    body,
  });

  authStorage.set({
    accessToken: data.accessToken,
    refreshToken: data.refreshToken,
    propertyOwner: data.propertyOwner || (data as any).staff,
  });

  return data;
}

export type SupportedLanguage = "hi-IN" | "en-US";

export async function updateLanguage(language: SupportedLanguage) {
  return httpRequest<unknown>(`${PROPERTY_OWNER_BASE}/language`, {
    method: "POST",
    auth: true,
    body: { language },
  });
}

export interface CreatePropertyPayload {
  name: string;
  address: string;
  latitude: number;
  longitude: number;
  locationPin: string;
  bedRange: string;
  propertyTypeId: string;
  cityId?: string;
  totalRooms?: number;
  totalBeds?: number;
  singleSharingPrice?: number;
  doubleSharingPrice?: number;
  tripleSharingPrice?: number;
  fourSharingPrice?: number;
  securityDepositCycle?: number;
  facilities?: string[];
  nearbyPlaces?: string[];
  photos?: Array<{ url: string; key?: string; order?: number } | string>;
  active?: boolean;
  status?: string;
  isPublishedListing?: boolean;
}

export interface PropertyResponse {
  id: string;
  propertyCode: string;
  propertyTypeId: string;
  propertyOwnerId: string;
  name: string;
  address: string;
  latitude: string;
  longitude: string;
  locationPin: string;
  /** Present when API returns it (edit-properties / GET properties). */
  bedRange?: string;
  journeyCompletionPercentage: number;
  status: string;
  active: boolean;
  createdAt: string;
  updatedAt: string;
  photos?: Array<{ url: string; key?: string; order?: number } | string>;
  facilities?: string[];
  nearbyPlaces?: string[];
  cityId?: string;
  cityName?: string;
  city?: { id: string; name: string } | string;
  yearOfConstruction?: number | null;
  contactNumber?: string;
  mobileContactNumber?: string;
  description?: string;
}

// NOTE: propertyTypeId is currently fixed based on backend configuration.
export const DEFAULT_PROPERTY_TYPE_ID = "064a5796-04c0-42df-b0f1-1baa487cfd67";

export async function createProperty(payload: CreatePropertyPayload) {
  return httpRequest<PropertyResponse>(`${PROPERTY_OWNER_BASE}/properties`, {
    method: "POST",
    auth: true,
    body: payload,
  });
}

export interface GetPropertiesResponse {
  properties: PropertyResponse[];
  total: number;
}

export async function getProperties() {
  return httpRequest<GetPropertiesResponse | PropertyResponse[]>(`${PROPERTY_OWNER_BASE}/properties`, {
    method: "GET",
    auth: true,
  });
}

/** PUT /property-owners/properties/:propertyId — Postman "edit-properties" */
export interface UpdatePropertyPayload {
  name?: string;
  address?: string;
  latitude?: number;
  longitude?: number;
  locationPin?: string;
  bedRange?: string;
  propertyTypeId?: string;
  cityId?: string;
  totalRooms?: number;
  totalBeds?: number;
  singleSharingPrice?: number;
  doubleSharingPrice?: number;
  tripleSharingPrice?: number;
  fourSharingPrice?: number;
  securityDepositCycle?: number;
  facilities?: string[];
  nearbyPlaces?: string[];
  photos?: Array<{ url: string; key?: string; order?: number } | string>;
  active?: boolean;
  status?: string;
  isPublishedListing?: boolean;
}

export async function updateProperty(propertyId: string, payload: UpdatePropertyPayload) {
  return httpRequest<PropertyResponse>(`${PROPERTY_OWNER_BASE}/properties/${propertyId}`, {
    method: "PUT",
    auth: true,
    body: payload,
  });
}

/**
 * Permanently delete a single PG property/building.
 * DELETE /property-owners/properties/:propertyId
 */
export async function deleteProperty(propertyId: string): Promise<void> {
  return httpRequest<void>(`${PROPERTY_OWNER_BASE}/properties/${propertyId}`, {
    method: "DELETE",
    auth: true,
  });
}

/** Payload for POST /properties (Public PG Search Registry) */
export interface PostPropertyToSearchPayload {
  propertyTypeId: string;
  propertyOwnerId: string;
  name: string;
  displayNameI18n: {
    en: string;
    hi?: string;
  };
  address: {
    street: string;
    area: string;
    city: string;
    pincode: string;
  };
  geoLocation: string;
  mobileContactNumber: string;
  countryCode: string;
  cityId: string;
  email: string;
  descriptionI18n: {
    en: string;
    hi?: string;
  };
  languagesSpoken: string[];
  status: "active" | "inactive" | string;
  active: boolean;
  yearOfConstruction: number;
}

export async function postPropertyToSearch(payload: PostPropertyToSearchPayload) {
  return httpRequest<any>("/properties", {
    method: "POST",
    auth: true,
    body: payload,
  });
}

// Refresh Token
export interface RefreshTokenRequest {
  refreshToken: string;
}

export interface RefreshTokenResponse {
  accessToken: string;
  refreshToken: string;
}

export async function refreshToken(refreshTokenValue: string) {
  const data = await httpRequest<RefreshTokenResponse>(`${PROPERTY_OWNER_BASE}/refresh-token`, {
    method: "POST",
    body: { refreshToken: refreshTokenValue },
  });

  authStorage.set({
    accessToken: data.accessToken,
    refreshToken: data.refreshToken,
  });

  return data;
}

// Get Current User (Me)
export async function getMe() {
  return httpRequest<PropertyOwner>(`${PROPERTY_OWNER_BASE}/me`, {
    method: "GET",
    auth: true,
  });
}

export interface UpdatePropertyOwnerPayload {
  name?: string;
  email?: string | null;
  mobileContactNumber?: string;
  phone?: string;
  countryCode?: string;
  language?: "en-US" | "hi-IN";
  profilePhotoUrl?: string;
  profilePhotoKey?: string;
  photoUrl?: string;
  bankDetails?: Record<string, unknown>;
  kycInfo?: Record<string, unknown>;
}

// Update Current User Profile (Me)
export async function updateMe(payload: UpdatePropertyOwnerPayload) {
  return httpRequest<PropertyOwner>(`${PROPERTY_OWNER_BASE}/me`, {
    method: "PUT",
    auth: true,
    skipForceLogout: true,
    body: payload,
  });
}

export interface UploadPhotoResponse {
  success?: boolean;
  photo?: {
    key?: string;
    url?: string;
    suffix?: string;
    size?: number;
    mimetype?: string;
  };
  url?: string;
  data?: {
    url?: string;
  };
}

// Upload Photo
export async function uploadPhoto(file: File) {
  const formData = new FormData();
  formData.append("photo", file);

  return httpRequest<UploadPhotoResponse>(`${PROPERTY_OWNER_BASE}/upload-photo`, {
    method: "POST",
    auth: true,
    body: formData,
  });
}

// Presigned Upload
export async function getPresignedUploadUrl(fileName: string, mimeType?: string, folder?: string) {
  return httpRequest<{ uploadUrl: string; presignedUrl: string; publicUrl: string; key: string }>(
    `${PROPERTY_OWNER_BASE}/uploads/presign`,
    {
      method: "POST",
      auth: true,
      body: JSON.stringify({ fileName, mimeType, folder }),
    }
  );
}

export async function uploadFilePresigned(file: File, folder = "tenant-documents"): Promise<string> {
  try {
    const presign = await getPresignedUploadUrl(file.name, file.type, folder);
    const targetUrl = presign?.uploadUrl || presign?.presignedUrl;
    if (targetUrl) {
      const uploadRes = await fetch(targetUrl, {
        method: "PUT",
        headers: { "Content-Type": file.type || "application/octet-stream" },
        body: file,
      });
      if (uploadRes.ok) {
        return presign.publicUrl || presign.key;
      }
    }
  } catch (err) {
    console.warn("Presigned upload failed, falling back to uploadPhoto:", err);
  }
  const res = await uploadPhoto(file);
  return res.url || (res as any).photoUrl || "";
}

// Upload Owner Profile Photo
export async function uploadOwnerProfilePhoto(file: File) {
  const formData = new FormData();
  formData.append("photo", file);

  return httpRequest<UploadPhotoResponse & { profilePhotoUrl?: string; profilePhotoKey?: string; photoUrl?: string }>(
    `${PROPERTY_OWNER_BASE}/me/profile-photo`,
    {
      method: "POST",
      auth: true,
      body: formData,
    }
  );
}

// Delete Owner Profile Photo
export async function deleteOwnerProfilePhoto() {
  return httpRequest<{ success: boolean; message: string }>(
    `${PROPERTY_OWNER_BASE}/me/profile-photo`,
    {
      method: "DELETE",
      auth: true,
    }
  );
}

// Property Types and Amenities
export interface PropertyType {
  id: string;
  name: string;
  description: string | null;
  imageUrl: string | null;
}

export interface Amenity {
  id: string;
  name: string;
  scope: string;
}

export interface PropertyTypeAndAmenitiesResponse {
  propertyTypes: PropertyType[];
  amenities: Amenity[];
}

export async function getPropertyTypesAndAmenities() {
  return httpRequest<PropertyTypeAndAmenitiesResponse>(`${PROPERTY_OWNER_BASE}/property-type-and-amenities`, {
    method: "GET",
    auth: true,
  });
}

// My Features (plan + features list)
export interface PlanFeature {
  id: string;
  featureKey: string;
  featureName: string;
  featureDescription: string;
  category: string;
  limit: number | null;
}

export interface UnifiedSubscription {
  status: 'TRIAL' | 'LITE' | 'PRO' | 'EXPIRED';
  planId: string | null;
  planName: string;
  planDisplayName: string;
  pricePerBed: number;
  trial: boolean;
  daysRemaining: number;
  trialEndsAt: string | null;
  isExpired: boolean;
}

export interface MyFeaturesResponse {
  planName: string;
  planDisplayName: string;
  isDefault: boolean;
  features: PlanFeature[];
  featuresMap?: Record<string, boolean>;
  subscription?: UnifiedSubscription;
}

export async function getMyFeatures(propertyId?: string | null): Promise<MyFeaturesResponse> {
  const isStaff = authStorage.isStaff?.() ?? false;
  const params = new URLSearchParams();
  if (isStaff) params.set("userType", "staff");
  if (propertyId) params.set("propertyId", propertyId);
  const qs = params.toString();
  const path = `${PROPERTY_OWNER_BASE}/my-features${qs ? `?${qs}` : ""}`;
  const res = await httpRequest<any>(path, {
    method: "GET",
    auth: true,
  });
  if (res && typeof res === "object" && "data" in res && res.data) {
    return res.data as MyFeaturesResponse;
  }
  return res as MyFeaturesResponse;
}

// Legacy alias if code expects Feature[]
export interface Feature {
  id: string;
  featureKey: string;
  name: string;
  description: string;
  category: string;
  displayOrder?: number;
  active?: boolean;
}

// Tenant APIs — add-tenant only (no separate check-room call).

/**
 * Body for `POST …/property-owners/add-tenant/:propertyId`.
 * `propertyId` goes in the URL only; this payload includes `floorId`, `blockId`, `roomId`.
 */
export interface AddTenantPayload {
  name: string;
  phone: string;
  floorId: string;
  blockId: string;
  roomId: string;
  bedNumber: number;
  monthlyRent: number;
  securityDeposit: number;
  rentDueDate: number;
  joiningDate?: string;
  electricityBill?: number;
  email?: string;
  gender?: string;
  dob?: string;
  alternateNumber?: string;
  alternatePhone?: string;
  tenantType?: string;
  bloodGroup?: string;
  courseName?: string;
  courseYear?: string;
  officeCollegeName?: string;
  permanentAddress?: string;
  currentAddress?: string;
  nationality?: string;
  motherTongue?: string;
  govtId?: string;
  officeInstituteId?: string;
  biometricId?: string;
  vehicleNumber?: string;
  foodPreferences?: string;
  foodPreference?: string;
  remarks?: string;
  fatherName?: string;
  fatherContact?: string;
  fatherPhone?: string;
  fatherOccupation?: string;
  motherName?: string;
  motherContact?: string;
  motherPhone?: string;
  motherOccupation?: string;
  guardianName?: string;
  guardianContact?: string;
  guardianPhone?: string;
  guardianRelation?: string;
  guardianAddress?: string;
  guardianEmail?: string;
  stayType?: string;
  lockinPeriodMonths?: number;
  noticePeriodDays?: number;
  agreementPeriodMonths?: number;
  referredBy?: string;
  bookedBy?: string;
  checkinTime?: string;
  checkoutTime?: string;
  lastMeterReading?: number;
  lastReadingDate?: string;
  rentingType?: string;
  collectOnlinePayments?: boolean;
  gstApplicable?: boolean;
  gstPercentage?: number;
  gstin?: string;
  businessName?: string;
  bankAccountId?: string;
  bankAccountHolderName?: string;
  bankAccountNumber?: string;
  bankIfscCode?: string;
  bankName?: string;
  bankUpiId?: string;
  billingStartDate?: string;
  gracePeriodDays?: number;
  rentDisabled?: boolean;
  permHouseNumber?: string;
  permStreet?: string;
  permLocality?: string;
  permCity?: string;
  permDistrict?: string;
  permState?: string;
  permCountry?: string;
  permPincode?: string;
  currHouseNumber?: string;
  currStreet?: string;
  currLocality?: string;
  currCity?: string;
  currDistrict?: string;
  currState?: string;
  currCountry?: string;
  currPincode?: string;
  tenantCode?: string;
  photoUrl?: string;
  photo?: string;
  occupation?: string;
  officeOrCollegeName?: string;
  companyName?: string;
  companyAddress?: string;
  panNumber?: string;
  businessOwnerName?: string;
  permAddress?: any;
  currAddress?: any;
  companyAddress6?: any;
  guardianAddress6?: any;
  emergencyContactName?: string;
  emergencyContactPhone?: string;
  emergencyContactRelation?: string;
  idType?: string;
  idNumber?: string;
  idFrontUrl?: string;
  idBackUrl?: string;
  meterNumber?: string;
  openingMeterReading?: number;
  meterReadingDate?: string;
  electricityRatePerUnit?: number;
  electricityBillingMode?: string;
  paymentDetails?: {
    openingBalance?: Array<{ dueType: string; dueFor?: string; dueAmount: number; collection: number }>;
    otherDues?: Array<{ dueType: string; mode: string; amount?: number | null }>;
  };
}

export interface TenantResponse {
  id: string;
  name: string;
  email: string;
  phone: string;
  propertyId: string;
  roomId: string;
  roomNumber: number;
  bedNumber: number;
  monthlyRent: number;
  rentDueDate: number;
  createdAt: string;
}

/** JSON body: includes floorId, blockId, roomId and all passed profile/stay/bank/payment fields. */
function serializeAddTenantBody(payload: AddTenantPayload): Record<string, unknown> {
  const floorId = String(payload.floorId ?? "").trim();
  const blockId = String(payload.blockId ?? "").trim();
  const roomId = String(payload.roomId ?? "").trim();
  if (!roomId) {
    throw new Error("roomId is required in the add-tenant body");
  }

  const bed = Math.trunc(Number(payload.bedNumber));
  if (!Number.isFinite(bed) || bed < 1) {
    throw new Error("Invalid bed number for add-tenant");
  }

  const monthlyRent = Number(payload.monthlyRent);
  const securityDeposit = Number(payload.securityDeposit);
  const rentDue = Math.trunc(Number(payload.rentDueDate));

  const body: Record<string, unknown> = {
    name: String(payload.name).trim(),
    phone: String(payload.phone).trim(),
    roomId,
    bedNumber: bed,
    monthlyRent: Number.isFinite(monthlyRent) ? monthlyRent : 0,
    securityDeposit: Number.isFinite(securityDeposit) ? securityDeposit : 0,
    rentDueDate: Number.isFinite(rentDue) ? rentDue : 5,
  };

  if (floorId) body.floorId = floorId;
  if (blockId) body.blockId = blockId;

  // Optional string & number fields
  const optionalFields: (keyof AddTenantPayload)[] = [
    "joiningDate", "electricityBill", "email", "gender", "dob",
    "alternateNumber", "tenantType", "bloodGroup", "courseName", "courseYear",
    "officeCollegeName", "permanentAddress", "currentAddress", "nationality",
    "motherTongue", "govtId", "officeInstituteId", "biometricId", "vehicleNumber",
    "foodPreferences", "remarks", "fatherName", "fatherContact", "fatherOccupation",
    "motherName", "motherContact", "motherOccupation", "guardianName",
    "guardianContact", "guardianRelation", "guardianAddress", "guardianEmail",
    "stayType", "lockinPeriodMonths", "noticePeriodDays", "agreementPeriodMonths",
    "referredBy", "bookedBy", "checkinTime", "checkoutTime", "lastMeterReading",
    "lastReadingDate", "rentingType", "collectOnlinePayments", "gstApplicable",
    "gstPercentage", "gstin", "businessName", "bankAccountId", "bankAccountHolderName",
    "bankAccountNumber", "bankIfscCode", "bankName", "bankUpiId", "paymentDetails",
    "billingStartDate", "gracePeriodDays", "rentDisabled",
    "permHouseNumber", "permStreet", "permLocality", "permCity", "permDistrict", "permState", "permCountry", "permPincode",
    "currHouseNumber", "currStreet", "currLocality", "currCity", "currDistrict", "currState", "currCountry", "currPincode",
    "tenantCode", "photoUrl", "photo", "occupation", "officeOrCollegeName", "emergencyContactName",
    "emergencyContactPhone", "emergencyContactRelation", "idType", "idNumber", "idFrontUrl", "idBackUrl",
    "meterNumber", "openingMeterReading", "meterReadingDate", "electricityRatePerUnit", "electricityBillingMode"
  ];

  for (const key of optionalFields) {
    const val = payload[key];
    if (val !== undefined && val !== null && val !== "") {
      body[key] = val;
    }
  }

  // Fallback aliases for duplicate names in spec
  if (payload.alternatePhone && !body.alternateNumber) body.alternateNumber = payload.alternatePhone;
  if (payload.foodPreference && !body.foodPreferences) body.foodPreferences = payload.foodPreference;
  if (payload.fatherPhone && !body.fatherContact) body.fatherContact = payload.fatherPhone;
  if (payload.motherPhone && !body.motherContact) body.motherContact = payload.motherPhone;
  if (payload.guardianPhone && !body.guardianContact) body.guardianContact = payload.guardianPhone;

  return body;
}

/** `propertyId` = selected PG id in the URL; `payload` must include `floorId`, `blockId`, `roomId`. */
export async function addTenant(propertyId: string, payload: AddTenantPayload) {
  return httpRequest<TenantResponse>(propertyOwnerAddTenantPath(propertyId), {
    method: "POST",
    auth: true,
    body: serializeAddTenantBody(payload),
  });
}

/** Nested shapes from `GET …/properties/:propertyId/tenants` (`{ tenants: [...] }`). */
export interface PropertyTenantRoomAssignment {
  id: string;
  rentAmount?: string;
  securityDeposit?: string;
  startDate?: string;
  status?: string;
  bedNumberOnAssignment?: number;
}

export interface PropertyTenantRoomInfo {
  id: string;
  name?: string;
  roomNumber?: string;
}

export interface PropertyTenantFloorInfo {
  id: string;
  name?: string;
  displayOrder?: number;
}

export interface PropertyTenantBlockInfo {
  id: string;
  name?: string;
  displayOrder?: number;
}

export interface PropertyTenantBedInfo {
  id: string;
  bedNumber?: string;
  isOccupied?: boolean;
}

export interface PropertyTenantNotice {
  isOnNotice?: boolean;
  noticeStartedAt?: string | null;
  vacateOn?: string | null;
  daysUntilVacate?: number | null;
}

export interface PropertyTenant {
  id: string;
  name?: string;
  phone?: string;
  email?: string;
  roomTenant?: PropertyTenantRoomAssignment;
  room?: PropertyTenantRoomInfo;
  floor?: PropertyTenantFloorInfo;
  block?: PropertyTenantBlockInfo;
  bed?: PropertyTenantBedInfo;
  notice?: PropertyTenantNotice;
  isOnNotice?: boolean;
  roomTenantId?: string;
  roomNumber?: string;
  roomNo?: string;
  bedNo?: string;
  /** KYC / Aadhaar — set when API sends it */
  kycVerified?: boolean;
  aadhaarVerified?: boolean;
  mobileNumber?: string;
  emergencyContact?: string;
  workAddress?: string;
  monthlyRent?: number | string;
  securityDeposit?: number | string;
  moveInDate?: string;
  createdAt?: string;
  noticeGivenAt?: string;
  expectedMoveOutDate?: string;
  isKycVerified?: boolean;
  kycInfo?: any;
  kycStatus?: string;
  // Flattened stay / room assignment details
  roomId?: string;
  bedNumber?: number | string;
  rentDueDate?: number | string;
  joiningDate?: string;
  rentalFrequency?: string;
  stayType?: string;
  lockinPeriodMonths?: number | string;
  noticePeriodDays?: number | string;
  agreementPeriodMonths?: number | string;
  referredBy?: string;
  bookedBy?: string;
  checkinTime?: string;
  checkoutTime?: string;
  rentingType?: string;
  collectOnlinePayments?: boolean;
  gstApplicable?: boolean;
  gstPercentage?: number | string;
  lastMeterReading?: string;
  lastReadingDate?: string;
  electricityBill?: number;
  sharingType?: string;
  // Personal & Guardian & GST & Bank fields
  alternatePhone?: string;
  alternateNumber?: string;
  dob?: string;
  gender?: string;
  tenantType?: string;
  bloodGroup?: string;
  foodPreference?: string;
  foodPreferences?: string;
  remarks?: string;
  nationality?: string;
  officeOrCollegeName?: string;
  currentAddress?: string;
  permanentAddress?: string;
  address?: string;
  fatherName?: string;
  fatherPhone?: string;
  fatherContact?: string;
  fatherOccupation?: string;
  motherName?: string;
  motherPhone?: string;
  motherContact?: string;
  motherOccupation?: string;
  guardianName?: string;
  guardianPhone?: string;
  guardianContact?: string;
  guardianAddress?: string;
  localGuardianAddress?: string;
  gstNumber?: string;
  gstin?: string;
  panNumber?: string;
  companyName?: string;
  businessOwnerName?: string;
  companyAddress?: string;
  accountNumber?: string;
  bankAccountNumber?: string;
  ifscCode?: string;
  bankIfscCode?: string;
  upiId?: string;
  bankUpiId?: string;
  accountHolderName?: string;
  bankAccountHolderName?: string;
  isKycRequested?: boolean;
  personalDetails?: any;
  guardianDetails?: any;
  gstDetails?: any;
  bankDetails?: any;
  currentStay?: any;
  paymentDetails?: any;
  recentPayments?: any[];
  staysHistory?: any[];
  complaints?: any[];
  agreements?: any[];
  [key: string]: any;
}

/** @deprecated use PropertyTenant */
export type PropertyTenantListItem = PropertyTenant;

export function normalizeSingleTenant(raw: any): PropertyTenant {
  if (!raw) return raw;

  const root = raw && typeof raw === "object" && raw.data ? raw.data : raw;
  const t = (root && root.tenant) ? root.tenant : root;
  const stay = (root && root.currentStay) ? root.currentStay : (t.roomTenant || {});
  const personal = t.personalDetails || {};
  const guardian = t.guardianDetails || {};
  const gst = t.gstDetails || {};
  const bank = t.bankDetails || {};
  const kyc = t.kyc || t.kycInfo || {};

  const monthlyRent =
    Number(
      [stay.rentAmount, t.monthlyRent, stay.monthlyRent, t.roomTenant?.rentAmount, t.roomTenant?.monthlyRent, t.rentAmount, t.rent, t.fixedRent]
        .map((v) => Number(v))
        .find((n) => Number.isFinite(n) && n > 0)
    ) || undefined;
  const securityDeposit =
    Number(
      [stay.securityDeposit, t.securityDeposit, t.roomTenant?.securityDeposit, t.deposit, t.fixedDeposit]
        .map((v) => Number(v))
        .find((n) => Number.isFinite(n) && n > 0)
    ) || undefined;
  const moveInDate = stay.startDate ?? t.moveInDate ?? stay.moveInDate ?? t.roomTenant?.startDate ?? t.roomTenant?.moveInDate ?? t.createdAt ?? "";

  const noticeGivenAt = stay.notice?.noticeStartedAt ?? t.noticeGivenAt ?? t.notice?.noticeStartedAt ?? null;
  const expectedMoveOutDate = stay.notice?.vacateOn ?? t.expectedMoveOutDate ?? t.notice?.vacateOn ?? null;
  const isOnNotice = Boolean(
    t.notice?.isOnNotice ||
    t.isOnNotice ||
    stay.notice?.isOnNotice ||
    stay.isOnNotice ||
    (t.roomTenant && (t.roomTenant.isOnNotice || t.roomTenant.is_on_notice)) ||
    (stay && (stay.isOnNotice || stay.is_on_notice)) ||
    String(stay.status ?? t.roomTenant?.status ?? t.status ?? "").toUpperCase() === "UNDER_NOTICE" ||
    noticeGivenAt ||
    expectedMoveOutDate
  );

  const phone = t.phone ?? t.mobileNumber ?? "";
  const mobileNumber = t.mobileNumber ?? t.phone ?? "";

  const roomNo = String(stay.roomNumber ?? t.roomNo ?? t.room?.roomNumber ?? "");
  const roomNumber = String(stay.roomNumber ?? t.roomNumber ?? t.room?.roomNumber ?? "");
  const bedNo = String(stay.bedNumber ?? t.bedNo ?? t.bed?.bedNumber ?? "");
  const floor = stay.floor ?? t.floor?.name ?? t.floor ?? "";
  const block = stay.block ?? t.block?.name ?? t.block ?? "";
  const sharingType = stay.stayType ?? t.sharingType ?? "2 Bed Sharing";

  const isKycVerified = Boolean(
    kyc.isVerified ||
    t.isKycVerified ||
    t.is_kyc_verified ||
    kyc.status === "completed" ||
    kyc.status === "verified" ||
    kyc.verified
  );

  const isKycRequested = Boolean(
    kyc.status === "requested" ||
    kyc.status === "pending_verification" ||
    kyc.requestedAt ||
    (t.kycInfo && t.kycInfo.status === "requested")
  );

  return {
    ...t,
    ...personal,
    ...guardian,
    ...gst,
    ...bank,
    id: t.id || root.id,
    roomTenantId: stay.roomTenantId || t.roomTenantId || t.roomTenant?.id || t.id,
    phone,
    mobileNumber,
    monthlyRent,
    securityDeposit,
    moveInDate,
    noticeGivenAt,
    expectedMoveOutDate,
    isOnNotice,
    notice: {
      isOnNotice,
      noticeStartedAt: noticeGivenAt,
      vacateOn: expectedMoveOutDate,
      daysUntilVacate: expectedMoveOutDate ? Math.ceil((new Date(expectedMoveOutDate).getTime() - Date.now()) / (24 * 60 * 60 * 1000)) : null,
      reason: stay.notice?.reason ?? t.notice?.reason ?? stay.reason ?? t.reason ?? (stay as any).vacateReason ?? (t as any).vacateReason ?? "",
      remarks: stay.notice?.remarks ?? t.notice?.remarks ?? stay.remarks ?? t.remarks ?? (stay as any).vacateRemarks ?? (t as any).vacateRemarks ?? "",
    },
    roomNo,
    roomNumber,
    bedNo,
    floor,
    block,
    sharingType,
    // Stay & Agreement Settings
    rentDueDate: Number(stay.rentDueDate ?? t.rentDueDate ?? t.roomTenant?.rentDueDate ?? 1),
    joiningDate: stay.startDate ?? t.joiningDate ?? moveInDate ?? "",
    rentalFrequency: stay.rentalFrequency ?? t.rentalFrequency ?? t.roomTenant?.rentalFrequency ?? "Monthly",
    stayType: stay.stayType ?? t.stayType ?? t.roomTenant?.stayType ?? "Long Stay",
    lockinPeriodMonths: Number(stay.lockinPeriodMonths ?? t.lockinPeriodMonths ?? t.roomTenant?.lockinPeriodMonths ?? 0),
    noticePeriodDays: Number(stay.noticePeriodDays ?? t.noticePeriodDays ?? t.roomTenant?.noticePeriodDays ?? 30),
    agreementPeriodMonths: Number(stay.agreementPeriodMonths ?? t.agreementPeriodMonths ?? t.roomTenant?.agreementPeriodMonths ?? 11),
    referredBy: stay.referredBy ?? t.referredBy ?? t.roomTenant?.referredBy ?? "",
    bookedBy: stay.bookedBy ?? t.bookedBy ?? t.roomTenant?.bookedBy ?? "",
    checkinTime: stay.checkinTime ?? t.checkinTime ?? t.roomTenant?.checkinTime ?? "12:00 PM",
    checkoutTime: stay.checkoutTime ?? t.checkoutTime ?? t.roomTenant?.checkoutTime ?? "11:00 AM",
    rentingType: stay.rentingType ?? t.rentingType ?? t.roomTenant?.rentingType ?? "Bed",
    collectOnlinePayments: stay.collectOnlinePayments !== undefined ? Boolean(stay.collectOnlinePayments) : t.collectOnlinePayments !== undefined ? Boolean(t.collectOnlinePayments) : true,
    gstApplicable: stay.gstApplicable !== undefined ? Boolean(stay.gstApplicable) : t.gstApplicable !== undefined ? Boolean(t.gstApplicable) : false,
    gstPercentage: Number(stay.gstPercentage ?? t.gstPercentage ?? 18),
    lastMeterReading: String(stay.lastMeterReading ?? t.lastMeterReading ?? ""),
    lastReadingDate: stay.lastReadingDate ?? t.lastReadingDate ?? "",
    electricityBill: Number(stay.electricityBill ?? t.electricityBill ?? 0),
    // Personal details
    alternatePhone: personal.alternatePhone ?? t.alternatePhone ?? (t as any).alternateNumber ?? "",
    alternateNumber: personal.alternatePhone ?? t.alternatePhone ?? (t as any).alternateNumber ?? "",
    dob: personal.dob ?? t.dob ?? "",
    gender: personal.gender ?? t.gender ?? "",
    tenantType: personal.tenantType ?? t.tenantType ?? "",
    bloodGroup: personal.bloodGroup ?? t.bloodGroup ?? "",
    foodPreference: personal.foodPreferences ?? personal.foodPreference ?? t.foodPreferences ?? t.foodPreference ?? "",
    foodPreferences: personal.foodPreferences ?? personal.foodPreference ?? t.foodPreferences ?? t.foodPreference ?? "",
    remarks: personal.remarks ?? t.remarks ?? "",
    nationality: personal.nationality ?? t.nationality ?? "Indian",
    workAddress: personal.officeOrCollegeName ?? personal.workAddress ?? t.officeOrCollegeName ?? t.workAddress ?? "",
    officeOrCollegeName: personal.officeOrCollegeName ?? personal.workAddress ?? t.officeOrCollegeName ?? t.workAddress ?? "",
    currentAddress: personal.currentAddress ?? t.currentAddress ?? "",
    permanentAddress: personal.permanentAddress ?? t.permanentAddress ?? t.address ?? "",
    emergencyContact: personal.emergencyContact ?? t.emergencyContact ?? "",
    // Guardian details
    fatherName: guardian.fatherName ?? t.fatherName ?? "",
    fatherPhone: guardian.fatherPhone ?? t.fatherPhone ?? (t as any).fatherContact ?? "",
    fatherContact: guardian.fatherPhone ?? t.fatherPhone ?? (t as any).fatherContact ?? "",
    fatherOccupation: guardian.fatherOccupation ?? t.fatherOccupation ?? "",
    motherName: guardian.motherName ?? t.motherName ?? "",
    motherPhone: guardian.motherPhone ?? t.motherPhone ?? (t as any).motherContact ?? "",
    motherContact: guardian.motherPhone ?? t.motherPhone ?? (t as any).motherContact ?? "",
    motherOccupation: guardian.motherOccupation ?? t.motherOccupation ?? "",
    guardianName: guardian.localGuardianName ?? guardian.guardianName ?? t.guardianName ?? "",
    guardianPhone: guardian.localGuardianPhone ?? guardian.guardianPhone ?? t.guardianPhone ?? (t as any).guardianContact ?? "",
    guardianContact: guardian.localGuardianPhone ?? guardian.guardianPhone ?? t.guardianPhone ?? (t as any).guardianContact ?? "",
    guardianAddress: guardian.localGuardianAddress ?? guardian.guardianAddress ?? t.localGuardianAddress ?? t.guardianAddress ?? "",
    localGuardianAddress: guardian.localGuardianAddress ?? guardian.guardianAddress ?? t.localGuardianAddress ?? t.guardianAddress ?? "",
    // GST
    gstNumber: gst.gstNumber ?? t.gstNumber ?? (t as any).gstin ?? "",
    gstin: gst.gstNumber ?? t.gstNumber ?? (t as any).gstin ?? "",
    panNumber: gst.panNumber ?? t.panNumber ?? "",
    companyName: gst.companyName ?? t.companyName ?? "",
    businessOwnerName: gst.businessOwnerName ?? t.businessOwnerName ?? "",
    companyAddress: gst.companyAddress ?? t.companyAddress ?? "",
    // Bank
    accountNumber: bank.bankAccountNumber ?? bank.accountNumber ?? t.bankAccountNumber ?? t.accountNumber ?? "",
    bankAccountNumber: bank.bankAccountNumber ?? bank.accountNumber ?? t.bankAccountNumber ?? t.accountNumber ?? "",
    ifscCode: bank.bankIfscCode ?? bank.ifscCode ?? t.bankIfscCode ?? t.ifscCode ?? "",
    bankIfscCode: bank.bankIfscCode ?? bank.ifscCode ?? t.bankIfscCode ?? t.ifscCode ?? "",
    upiId: bank.bankUpiId ?? bank.upiId ?? t.bankUpiId ?? t.upiId ?? "",
    bankUpiId: bank.bankUpiId ?? bank.upiId ?? t.bankUpiId ?? t.upiId ?? "",
    accountHolderName: bank.bankAccountHolderName ?? bank.accountHolderName ?? t.bankAccountHolderName ?? t.name ?? "",
    bankAccountHolderName: bank.bankAccountHolderName ?? bank.accountHolderName ?? t.bankAccountHolderName ?? t.name ?? "",
    // KYC
    isKycVerified,
    isKycRequested,
    kycInfo: kyc,
    kycStatus: kyc.status ?? (isKycVerified ? "completed" : isKycRequested ? "requested" : "pending"),
    // Full nested references
    personalDetails: personal,
    guardianDetails: guardian,
    gstDetails: gst,
    bankDetails: bank,
    currentStay: stay,
    paymentDetails: root.paymentDetails,
    recentPayments: root.recentPayments || [],
    staysHistory: root.staysHistory || [],
    complaints: root.complaints || [],
    agreements: root.agreements || [],
  };
}

export function normalizePropertyTenantsList(raw: unknown): PropertyTenant[] {
  let list: any[] = [];
  if (Array.isArray(raw)) {
    list = raw;
  } else if (raw && typeof raw === "object") {
    const o = raw as Record<string, unknown>;
    if (Array.isArray(o.data)) list = o.data;
    else if (Array.isArray(o.tenants)) list = o.tenants;
    else if (Array.isArray(o.items)) list = o.items;
    else if (o.data && typeof o.data === "object") {
      const inner = o.data as Record<string, unknown>;
      if (Array.isArray(inner.tenants)) list = inner.tenants;
    }
  }
  return list.map(normalizeSingleTenant);
}

export interface UpdatePropertyTenantPayload {
  // Renting Details
  roomId?: string;
  bedNumber?: number;
  electricityBill?: number;
  monthlyRent?: number;
  securityDeposit?: number;
  rentDueDate?: number;
  rentalFrequency?: string;
  stayType?: string;
  lockinPeriodMonths?: number;
  noticePeriodDays?: number;
  agreementPeriodMonths?: number;
  joiningDate?: string;
  expectedMoveOutDate?: string;
  referredBy?: string;
  bookedBy?: string;
  checkinTime?: string;
  checkoutTime?: string;
  rentingType?: string;
  collectOnlinePayments?: boolean;
  gstApplicable?: boolean;
  gstPercentage?: number;
  lastMeterReading?: string;
  lastReadingDate?: string;
  miscellaneousFees?: number;

  // Personal Details
  name?: string;
  phone?: string;
  email?: string;
  remarks?: string;
  alternatePhone?: string;
  alternateNumber?: string;
  officeOrCollegeName?: string;
  foodPreference?: string;
  dob?: string;
  dateOfBirth?: string;
  gender?: string;
  tenantType?: string;
  bloodGroup?: string;
  currentAddress?: string;
  permanentAddress?: string;
  address?: string;
  nationality?: string;
  govtIdNumber?: string;
  emergencyContact?: string;
  workAddress?: string;
  foodPreferences?: string;

  // GST Details
  gstNumber?: string;
  gstin?: string;
  panNumber?: string;
  companyName?: string;
  companyAddress?: string;
  businessOwnerName?: string;

  // Guardian Details
  fatherName?: string;
  fatherPhone?: string;
  fatherContact?: string;
  fatherOccupation?: string;
  motherName?: string;
  motherPhone?: string;
  motherContact?: string;
  motherOccupation?: string;
  guardianName?: string;
  guardianPhone?: string;
  guardianContact?: string;
  guardianAddress?: string;
  localGuardianAddress?: string;

  // Bank Details
  bankAccountId?: string;
  accountHolderName?: string;
  bankAccountHolderName?: string;
  accountNumber?: string;
  bankAccountNumber?: string;
  ifscCode?: string;
  bankIfscCode?: string;
  bankName?: string;
  upiId?: string;
  bankUpiId?: string;

  // Rent Engine Invoicing Rules
  billingStartDate?: string;
  gracePeriodDays?: number;
  rentDisabled?: boolean;

  // Normalized Permanent Address (8 parts)
  permHouseNumber?: string;
  permStreet?: string;
  permLocality?: string;
  permCity?: string;
  permDistrict?: string;
  permState?: string;
  permCountry?: string;
  permPincode?: string;

  // Normalized Current Address (8 parts)
  currHouseNumber?: string;
  currStreet?: string;
  currLocality?: string;
  currCity?: string;
  currDistrict?: string;
  currState?: string;
  currCountry?: string;
  currPincode?: string;

  tenantCode?: string;
  [key: string]: any;
}

export async function updatePropertyTenant(
  propertyId: string,
  tenantId: string,
  payload: UpdatePropertyTenantPayload,
) {
  return httpRequest<unknown>(
    `${PROPERTY_OWNER_BASE}/properties/${propertyId}/tenants/${tenantId}`,
    {
      method: "PATCH",
      auth: true,
      body: payload,
    },
  );
}

export async function getPropertyTenantById(propertyId: string, tenantId: string) {
  try {
    const full = await httpRequest<unknown>(
      `${PROPERTY_OWNER_BASE}/properties/${propertyId}/tenants/${tenantId}/full-profile`,
      {
        method: "GET",
        auth: true,
      }
    );
    if (full) return normalizeSingleTenant(full);
  } catch (err) {
    // Graceful fallback to regular tenant-detail endpoint (OW-04)
  }

  const raw = await httpRequest<unknown>(
    `${PROPERTY_OWNER_BASE}/properties/${propertyId}/tenants/${tenantId}`,
    {
      method: "GET",
      auth: true,
    }
  );
  return normalizeSingleTenant(raw);
}

/** GET `/api/property-owners/properties/:propertyId/tenants/:tenantId/notice-history` (OW-14) */
export async function getNoticeHistory(propertyId: string, tenantId: string) {
  return httpRequest<{ success: boolean; data: any[] }>(
    `${PROPERTY_OWNER_BASE}/properties/${propertyId}/tenants/${tenantId}/notice-history`,
    {
      method: "GET",
      auth: true,
    }
  );
}

/** POST `/api/property-owners/properties/:propertyId/night-out-requests/:requestId/inform-parent` (OW-13) */
export async function informParentNightOut(propertyId: string, requestId: string) {
  return httpRequest<{ success: boolean; message: string }>(
    `${PROPERTY_OWNER_BASE}/properties/${propertyId}/night-out-requests/${requestId}/inform-parent`,
    {
      method: "POST",
      auth: true,
    }
  );
}

/** GET `/api/property-owners/properties/:propertyId/tenants` */
export async function getPropertyTenants(propertyId: string) {
  const raw = await httpRequest<unknown>(
    `${PROPERTY_OWNER_BASE}/properties/${propertyId}/tenants`,
    {
      method: "GET",
      auth: true,
    }
  );
  return normalizePropertyTenantsList(raw);
}

export interface RoomAndCount {
  roomId: string;
  roomNumber: number;
  floorNumber: number;
  block: string;
  totalBeds: number;
  occupiedBeds: number;
  availableBeds: number;
}

export async function getAllRoomsAndCounts(propertyId: string) {
  return httpRequest<RoomAndCount[]>(`${PROPERTY_OWNER_BASE}/all-rooms-and-counts/${propertyId}`, {
    method: "GET",
    auth: true,
  });
}

// ─── Staff APIs (property-owner) ───────────────────────────────────────────

export interface CreateStaffPayload {
  propertyId: string;
  name: string;
  email?: string;
  mobileContactNumber: string;
  countryCode?: string;
  designation?: string;
  staffPermissionTierId?: string;
}

export interface StaffMember {
  id: string;
  name: string;
  email: string;
  mobileContactNumber: string;
  countryCode: string | null;
  designation: string | null;
  propertyId: string;
  staffPermissionTierId: string | null;
  createdAt: string;
}

export async function createStaff(payload: CreateStaffPayload) {
  return httpRequest<StaffMember>(`${PROPERTY_OWNER_BASE}/create-staff`, {
    method: "POST",
    auth: true,
    body: payload,
  });
}

export interface StaffPermissionsAssignPayload {
  permissions: string[];
  permissionTierName: string;
}

export async function staffPermissionsAssign(staffId: string, payload: StaffPermissionsAssignPayload) {
  return httpRequest<unknown>(`${PROPERTY_OWNER_BASE}/staff/permissions/assign/${staffId}`, {
    method: "POST",
    auth: true,
    body: payload,
  });
}

export interface PermissionItem {
  id: string;
  name?: string;
  featureKey?: string;
}

export async function getStaffPermissions() {
  return httpRequest<PermissionItem[]>(`${PROPERTY_OWNER_BASE}/staff/permissions`, {
    method: "GET",
    auth: true,
  });
}

export async function getStaffPermissionsById(staffId: string) {
  return httpRequest<PermissionItem[]>(`${PROPERTY_OWNER_BASE}/staff/${staffId}/permissions`, {
    method: "GET",
    auth: true,
  });
}

export interface Designation {
  id: string;
  name: string;
  description?: string;
}

export async function getDesignations() {
  return httpRequest<Designation[]>(`${PROPERTY_OWNER_BASE}/designations`, {
    method: "GET",
    auth: true,
  });
}

export interface StaffWithPermissions extends StaffMember {
  permissions?: PermissionItem[];
  permissionTierName?: string;
}

export async function getAllStaffWithPermissions(propertyId: string) {
  return httpRequest<StaffWithPermissions[]>(`${PROPERTY_OWNER_BASE}/get-all-staff-with-permissions/${propertyId}`, {
    method: "GET",
    auth: true,
  });
}

export interface UpdateStaffPermissionsPayload {
  permissions: string[];
}

export async function updateStaffPermissions(staffId: string, payload: UpdateStaffPermissionsPayload) {
  return httpRequest<unknown>(`${PROPERTY_OWNER_BASE}/update-staff-permissions/${staffId}`, {
    method: "POST",
    auth: true,
    body: payload,
  });
}

// ─── Complaints APIs ────────────────────────────────────────────────────────

export interface Complaint {
  id: string;
  propertyId: string;
  tenantId?: string;
  subject?: string;
  description?: string;
  category?: string;
  priority?: string;
  status: string;
  remarks?: string;
  createdAt: string;
  updatedAt?: string;
}

export async function getComplaintsByProperty(
  propertyId: string,
  params?: { priority?: string }
) {
  const query = new URLSearchParams();
  if (params?.priority) query.append("priority", params.priority);
  const qs = query.toString();
  const url = `${PROPERTY_OWNER_BASE}/properties/${propertyId}/complaints${qs ? `?${qs}` : ""}`;
  return httpRequest<Complaint[]>(url, {
    method: "GET",
    auth: true,
  });
}

export interface UpdateComplaintStatusPayload {
  status: string;
  remarks?: string;
}

export async function updateComplaintStatus(
  complaintId: string,
  payload: UpdateComplaintStatusPayload
) {
  return httpRequest<Complaint>(`${PROPERTY_OWNER_BASE}/complaints/${complaintId}`, {
    method: "PUT",
    auth: true,
    body: payload,
  });
}

// ─── Structure APIs (blocks/floors/rooms) ───────────────────────────────────

export interface BlockItem {
  id: string;
  name: string;
  propertyId: string;
  createdAt?: string;
}

export interface FloorItem {
  id: string;
  name: string;
  blockId: string;
  propertyId: string;
  createdAt?: string;
}

export interface SharingWisePricingItem {
  sharingCount: number;
  monthlyRent: number;
  securityDeposit: number;
}

export interface RoomItem {
  id: string;
  propertyId: string;
  floorId: string;
  blockId?: string;
  /** Some list APIs return label as `name` instead of `roomNumber`. */
  name?: string;
  roomNumber: string;
  /** Backend may send bed count as `capacity` instead of `numberOfBeds`. */
  numberOfBeds: number;
  capacity?: number;
  sharingWisePricing?: SharingWisePricingItem[];
  occupiedBeds?: number;
  /** When omitted, derive from capacity/numberOfBeds − occupiedBeds in the client. */
  availableBeds?: number;
  isVacant?: boolean;
  status?: string;
  /** Denormalized labels from API (e.g. floor "1", block "2"). */
  floor?: string;
  block?: string;
  createdAt?: string;
  beds?: any[];
  electricityBill?: number;
  meterNumber?: string;
}

/** POST /properties/:id/rooms often returns `{ room, beds }` instead of a bare room. */
export type CreateRoomResponse = RoomItem | { room: RoomItem; beds?: unknown[] };

/** True if the room can be chosen when adding a tenant (free bed, or vacant with unknown counts from API). */
export function roomHasVacancyForAllocation(r: RoomItem): boolean {
  const avail = Number(r.availableBeds) || 0;
  if (avail > 0) return true;
  const total = Number(r.numberOfBeds) || Number(r.capacity) || 0;
  const occupied = Number(r.occupiedBeds) || 0;
  if (total > 0) return occupied < total;
  if (r.isVacant === true || String(r.status ?? "").toLowerCase() === "vacant") return true;
  // List responses often omit bed counts entirely; allow selection and let add-tenant validate.
  if (r.id && r.isVacant !== false && total === 0 && occupied === 0) return true;
  return false;
}

export async function getBlocks(propertyId: string) {
  return httpRequest<BlockItem[]>(`${PROPERTY_OWNER_BASE}/properties/${propertyId}/blocks`, {
    method: "GET",
    auth: true,
  });
}

export async function createBlock(propertyId: string, payload: { name: string }) {
  return httpRequest<BlockItem>(`${PROPERTY_OWNER_BASE}/properties/${propertyId}/blocks`, {
    method: "POST",
    auth: true,
    body: payload,
  });
}

export async function getFloors(propertyId: string, blockId: string) {
  return httpRequest<FloorItem[]>(
    `${PROPERTY_OWNER_BASE}/properties/${propertyId}/blocks/${blockId}/floors`,
    {
      method: "GET",
      auth: true,
    }
  );
}

export async function createFloor(propertyId: string, blockId: string, payload: { name: string }) {
  return httpRequest<FloorItem>(
    `${PROPERTY_OWNER_BASE}/properties/${propertyId}/blocks/${blockId}/floors`,
    {
      method: "POST",
      auth: true,
      body: payload,
    }
  );
}

export interface GetRoomsParams {
  page?: number;
  limit?: number;
  blockId?: string;
  floorId?: string;
}

/** GET …/properties/{propertyId}/rooms?page=&limit=&blockId=&floorId= */
export async function getRooms(propertyId: string, params?: GetRoomsParams) {
  const query = new URLSearchParams();
  if (params?.page) query.append("page", String(params.page));
  if (params?.limit) query.append("limit", String(params.limit));
  if (params?.blockId) query.append("blockId", params.blockId);
  if (params?.floorId) query.append("floorId", params.floorId);
  const qs = query.toString();

  return httpRequest<RoomItem[] | { data?: RoomItem[] }>(
    `${PROPERTY_OWNER_BASE}/properties/${propertyId}/rooms${qs ? `?${qs}` : ""}`,
    {
      method: "GET",
      auth: true,
    }
  );
}

/** GET …/properties/{propertyId}/rooms/list?blockId=&floorId= */
export async function getRoomsList(propertyId: string, params?: { blockId?: string; floorId?: string }) {
  const query = new URLSearchParams();
  if (params?.blockId) query.append("blockId", params.blockId);
  if (params?.floorId) query.append("floorId", params.floorId);
  const qs = query.toString();

  return httpRequest<RoomItem[] | { data?: RoomItem[] }>(
    `${PROPERTY_OWNER_BASE}/properties/${propertyId}/rooms/list${qs ? `?${qs}` : ""}`,
    {
      method: "GET",
      auth: true,
    }
  );
}

export interface CreateRoomPayload {
  floorId: string;
  roomNumber: string;
  numberOfBeds: number;
  sharingWisePricing?: SharingWisePricingItem[];
  roomType?: string;
  rentPerBed?: number;
  acType?: "AC" | "NON_AC" | string;
  hasAttachedBathroom?: boolean;
  hasBalcony?: boolean;
  hasElectricityMeter?: boolean;
  meterNumber?: string;
  amenities?: string[];
  notes?: string;
  beds?: Array<{
    bedNumber: number;
    label?: string;
    rentOverride?: number;
    status?: "VACANT" | "RESERVED" | "MAINTENANCE";
  }>;
}

/** POST …/properties/{propertyId}/rooms — body includes floorId (not in URL path). */
export async function createRoom(propertyId: string, payload: CreateRoomPayload) {
  const raw = await httpRequest<CreateRoomResponse>(
    `${PROPERTY_OWNER_BASE}/properties/${propertyId}/rooms`,
    {
      method: "POST",
      auth: true,
      body: payload,
    }
  );
  if (raw && typeof raw === "object" && "room" in raw && raw.room) {
    return raw.room;
  }
  return raw as RoomItem;
}

/** PUT /properties/{propertyId}/rooms/{roomId} */
export async function updateRoom(propertyId: string, roomId: string, payload: Partial<CreateRoomPayload>) {
  try {
    return await httpRequest<RoomItem>(
      `${PROPERTY_OWNER_BASE}/properties/${propertyId}/rooms/${roomId}`,
      {
        method: "PUT",
        auth: true,
        body: payload,
      }
    );
  } catch {
    return await httpRequest<RoomItem>(
      `${PROPERTY_OWNER_BASE}/properties/${propertyId}/rooms/${roomId}`,
      {
        method: "PATCH",
        auth: true,
        body: payload,
      }
    );
  }
}

/** PUT /properties/{propertyId}/blocks/{blockId} */
export async function updateBlock(propertyId: string, blockId: string, payload: { name?: string; displayOrder?: number }) {
  return httpRequest<BlockItem>(
    `${PROPERTY_OWNER_BASE}/properties/${propertyId}/blocks/${blockId}`,
    {
      method: "PUT",
      auth: true,
      body: payload,
    }
  );
}

/** DELETE /properties/{propertyId}/blocks/{blockId} */
export async function deleteBlock(propertyId: string, blockId: string) {
  return httpRequest<unknown>(
    `${PROPERTY_OWNER_BASE}/properties/${propertyId}/blocks/${blockId}`,
    {
      method: "DELETE",
      auth: true,
    }
  );
}

/** PUT /properties/{propertyId}/floors/{floorId} */
export async function updateFloor(propertyId: string, floorId: string, payload: { name?: string; displayOrder?: number; blockId?: string }) {
  return httpRequest<FloorItem>(
    `${PROPERTY_OWNER_BASE}/properties/${propertyId}/floors/${floorId}`,
    {
      method: "PUT",
      auth: true,
      body: payload,
    }
  );
}

/** DELETE /properties/{propertyId}/floors/{floorId} */
export async function deleteFloor(propertyId: string, floorId: string) {
  return httpRequest<unknown>(
    `${PROPERTY_OWNER_BASE}/properties/${propertyId}/floors/${floorId}`,
    {
      method: "DELETE",
      auth: true,
    }
  );
}

/** DELETE /properties/{propertyId}/rooms/{roomId} */
export async function deleteRoom(propertyId: string, roomId: string) {
  return httpRequest<unknown>(
    `${PROPERTY_OWNER_BASE}/properties/${propertyId}/rooms/${roomId}`,
    {
      method: "DELETE",
      auth: true,
    }
  );
}

// ─── Amenities/Restrictions APIs ─────────────────────────────────────────────

export interface PropertyAmenity {
  id: string;
  name: string;
  scope?: string;
}

export interface PropertyRestriction {
  id: string;
  name: string;
}

export async function getPropertyAmenities(propertyId: string) {
  return httpRequest<PropertyAmenity[]>(`${PROPERTY_OWNER_BASE}/properties/${propertyId}/amenities`, {
    method: "GET",
    auth: true,
  });
}

export async function createCustomAmenity(propertyId: string, payload: { name: string }) {
  return httpRequest<PropertyAmenity>(`${PROPERTY_OWNER_BASE}/properties/${propertyId}/amenities/custom`, {
    method: "POST",
    auth: true,
    body: payload,
  });
}

export async function linkAmenities(propertyId: string, payload: { amenityIds: string[] }) {
  return httpRequest<unknown>(`${PROPERTY_OWNER_BASE}/properties/${propertyId}/amenities`, {
    method: "PUT",
    auth: true,
    body: payload,
  });
}

export async function getPropertyRestrictions(propertyId: string) {
  return httpRequest<PropertyRestriction[]>(`${PROPERTY_OWNER_BASE}/properties/${propertyId}/restrictions`, {
    method: "GET",
    auth: true,
  });
}

export async function createCustomRestriction(propertyId: string, payload: { name: string }) {
  return httpRequest<PropertyRestriction>(
    `${PROPERTY_OWNER_BASE}/properties/${propertyId}/restrictions/custom`,
    {
      method: "POST",
      auth: true,
      body: payload,
    }
  );
}

export async function linkRestrictions(propertyId: string, payload: { restrictionIds: string[] }) {
  return httpRequest<unknown>(`${PROPERTY_OWNER_BASE}/properties/${propertyId}/restrictions`, {
    method: "PUT",
    auth: true,
    body: payload,
  });
}

// ─── Dining schedule APIs ────────────────────────────────────────────────────

export interface DiningSlot {
  menu: string;
  startTime: string;
  endTime: string;
}

export interface DiningDaySchedule {
  dayOfWeek: number;
  breakfast?: DiningSlot;
  lunch?: DiningSlot;
  dinner?: DiningSlot;
}

export async function getDiningSchedule(propertyId: string) {
  return httpRequest<DiningDaySchedule[] | { schedule?: DiningDaySchedule[] }>(
    `${PROPERTY_OWNER_BASE}/properties/${propertyId}/dining-schedule`,
    {
      method: "GET",
      auth: true,
    }
  );
}

export async function updateDiningSchedule(propertyId: string, payload: { schedule: DiningDaySchedule[] }) {
  return httpRequest<unknown>(`${PROPERTY_OWNER_BASE}/properties/${propertyId}/dining-schedule`, {
    method: "PUT",
    auth: true,
    body: payload,
  });
}

// ─── Dashboard (property-owner) ─────────────────────────────────────────────

export async function getDashboardDetails(propertyId: string) {
  return httpRequest<unknown>(`${PROPERTY_OWNER_BASE}/dashboard-details/${propertyId}`, {
    method: "GET",
    auth: true,
  });
}

export async function getDashboardKpis() {
  return httpRequest<unknown>(`${PROPERTY_OWNER_BASE}/dashboard/kpis`, {
    method: "GET",
    auth: true,
  });
}

export interface MonthlyKpisResponse {
  period: {
    month: number;
    year: number;
    monthName: string;
    daysInMonth: number;
  };
  propertyId: string | null;
  propertyName: string;
  headlineNumbers: {
    collected: {
      value: number;
      formatted: string;
      label: string;
      formula: string;
    };
    pendingThisMonth: {
      value: number;
      formatted: string;
      label: string;
      formula: string;
    };
    collectionPercentage: {
      value: number;
      formatted: string;
      label: string;
      formula: string;
    };
    totalOutstanding: {
      value: number;
      formatted: string;
      activeTenantsAmount: number;
      exitedTenantsAmount: number;
      label: string;
      formula: string;
    };
    occupancy: {
      totalBeds: number;
      occupiedBeds: number;
      vacantBeds: number;
      occupancyPct: number;
      formattedPct: string;
      label: string;
      formula: string;
    };
    underNotice: {
      count: number;
      label: string;
      formula: string;
    };
    openComplaints: {
      count: number;
      open: number;
      inProgress: number;
      label: string;
      formula: string;
    };
    depositsHeld: {
      value: number;
      formatted: string;
      label: string;
      formula: string;
    };
    moveIns: {
      count: number;
      label: string;
      formula?: string;
    };
    moveOuts: {
      count: number;
      label: string;
      formula?: string;
    };
  };
  actionItems: Array<{
    id: string;
    title: string;
    count: number;
    tone: "danger" | "warning" | "info";
    to: string;
  }>;
  proAnalytics: {
    overdueAgeing: {
      zeroTo15: { count: number; amount: number };
      sixteenTo30: { count: number; amount: number };
      thirtyOneTo60: { count: number; amount: number };
      sixtyPlus: { count: number; amount: number };
    };
    defaultersCount: number;
    revenueLostToVacancy: {
      amount: number;
      formatted: string;
      vacantBeds: number;
      formula: string;
    };
    paymentModeSplit: {
      upi: number;
      cash: number;
      bankTransfer: number;
      gateway: number;
    };
    collectionsByType: {
      rent: number;
      electricity: number;
      deposit: number;
      other: number;
    };
    trends: {
      collectionTrend: Array<{ month: string; collected: number; paymentCount: number }>;
      occupancyTrend: Array<{ month: string; occupancyPct: number; occupiedBeds: number; totalBeds: number }>;
    };
  };
}

export async function getMonthlyOwnerKpis(
  propertyId?: string | null,
  month?: number,
  year?: number,
) {
  const query = new URLSearchParams();
  if (propertyId) query.set("propertyId", propertyId);
  if (month) query.set("month", String(month));
  if (year) query.set("year", String(year));
  const queryString = query.toString() ? `?${query.toString()}` : "";
  return httpRequest<MonthlyKpisResponse>(
    `${PROPERTY_OWNER_BASE}/kpis/monthly${queryString}`,
    {
      method: "GET",
      auth: true,
    },
  );
}

// ─── KYC ───────────────────────────────────────────────────────────────────

export async function getKycApplications() {
  return httpRequest<unknown>(`${PROPERTY_OWNER_BASE}/kyc/applications`, {
    method: "GET",
    auth: true,
  });
}

export async function getKycByRoomTenantId(roomTenantId: string) {
  return httpRequest<unknown>(`${PROPERTY_OWNER_BASE}/kyc/${roomTenantId}`, {
    method: "GET",
    auth: true,
  });
}

export async function approveKycApplication(roomTenantId: string) {
  return httpRequest<unknown>(`${PROPERTY_OWNER_BASE}/kyc/${roomTenantId}/approve`, {
    method: "PATCH",
    auth: true,
  });
}

export async function rejectKycApplication(roomTenantId: string, reason: string) {
  return httpRequest<unknown>(`${PROPERTY_OWNER_BASE}/kyc/${roomTenantId}/reject`, {
    method: "PATCH",
    auth: true,
    body: { reason },
  });
}

// ─── Rent collections ─────────────────────────────────────────────────────

export interface ManualRentCollectionPayload {
  roomTenantId: string;
  tenantId?: string;
  periodMonth?: number;
  periodYear?: number;
  amountPaid: number;
  paymentMethod?: "cash" | "upi" | "bank_transfer" | "cheque" | "card" | string;
  reference?: string;
  notes?: string;
  status?: "paid" | "partial" | "pending";
  paidAt?: string;
  dueType?: string;
}

export async function postManualRentCollection(propertyId: string, payload: ManualRentCollectionPayload) {
  return httpRequest<unknown>(`${PROPERTY_OWNER_BASE}/properties/${propertyId}/rent-collections/manual`, {
    method: "POST",
    auth: true,
    body: payload,
  });
}

export const recordManualRentCollection = postManualRentCollection;

/** Row shape may include extra fields from the API; camelCase or snake_case accepted in helpers. */
export interface RentDashboardTenantRow {
  roomTenantId?: string;
  tenantId?: string;
  room_tenant_id?: string;
  tenant_id?: string;
  tenantName?: string;
  name?: string;
  tenant_name?: string;
  amount?: number;
  amountDue?: number;
  amount_due?: number;
  amountPaid?: number;
  amount_paid?: number;
  pendingAmount?: number;
  roomNumber?: string | number;
  room_number?: string | number;
  [key: string]: unknown;
}

export interface RentCollectionDashboardResponse {
  period?: { month: number; year: number };
  emptyBedsCount?: number;
  totalCollectedThisPeriod?: number;
  totalRevenueAllTime?: number;
  paidCount?: number;
  unpaidCount?: number;
  paidTenants?: RentDashboardTenantRow[];
  unpaidTenants?: RentDashboardTenantRow[];
}

export async function getRentCollectionDashboard(
  propertyId: string,
  periodMonth: number,
  periodYear: number
) {
  const q = new URLSearchParams({
    periodMonth: String(periodMonth),
    periodYear: String(periodYear),
  });
  return httpRequest<RentCollectionDashboardResponse>(
    `${PROPERTY_OWNER_BASE}/properties/${propertyId}/rent-collections/dashboard?${q}`,
    {
      method: "GET",
      auth: true,
    }
  );
}

export interface RentCollectionHistoryItem {
  id: string;
  roomTenantId: string;
  tenantId: string;
  tenantName: string;
  tenantPhone: string;
  roomId: string | null;
  roomNumber: string;
  rentAmount: string;
  amountPaid: string;
  periodMonth: number;
  periodYear: number;
  paidAt: string;
  status: "paid" | "partial" | "pending" | string;
  paymentMethod: string | null;
  reference: string | null;
  notes: Record<string, any> | string | null;
  createdAt: string;
}

export interface RentCollectionHistoryParams {
  page?: number;
  limit?: number;
  sortOrder?: "asc" | "desc";
  sortBy?: "paidAt" | "createdAt" | "periodMonth";
  roomTenantId?: string;
  tenantId?: string;
  status?: "paid" | "partial" | "pending";
  periodMonth?: number;
  periodYear?: number;
  startDate?: string;
  endDate?: string;
  search?: string;
}

export interface RentCollectionHistoryResponse {
  data: RentCollectionHistoryItem[];
  pagination: {
    total: number;
    page: number;
    limit: number;
    totalPages: number;
  };
  summary: {
    totalAmountCollected: number;
  };
}

export async function getRentCollectionHistory(
  propertyId: string,
  params: RentCollectionHistoryParams = {}
) {
  const q = new URLSearchParams();
  if (params.page !== undefined) q.set("page", String(params.page));
  if (params.limit !== undefined) q.set("limit", String(params.limit));
  if (params.sortOrder) q.set("sortOrder", params.sortOrder);
  if (params.sortBy) q.set("sortBy", params.sortBy);
  if (params.roomTenantId) q.set("roomTenantId", params.roomTenantId);
  if (params.tenantId) q.set("tenantId", params.tenantId);
  if (params.status) q.set("status", params.status);
  if (params.periodMonth !== undefined) q.set("periodMonth", String(params.periodMonth));
  if (params.periodYear !== undefined) q.set("periodYear", String(params.periodYear));
  if (params.startDate) q.set("startDate", params.startDate);
  if (params.endDate) q.set("endDate", params.endDate);
  if (params.search) q.set("search", params.search);

  const queryStr = q.toString();
  const url = `${PROPERTY_OWNER_BASE}/properties/${propertyId}/rent-collections/history${
    queryStr ? `?${queryStr}` : ""
  }`;

  return httpRequest<RentCollectionHistoryResponse>(url, {
    method: "GET",
    auth: true,
  });
}
// ─── Analytics ──────────────────────────────────────────────────────────────

export async function getAnalyticsPgGrowth(propertyId?: string) {
  const url = propertyId
    ? `${PROPERTY_OWNER_BASE}/analytics/pg-growth?propertyId=${encodeURIComponent(propertyId)}`
    : `${PROPERTY_OWNER_BASE}/analytics/pg-growth`;
  return httpRequest<unknown>(url, {
    method: "GET",
    auth: true,
  });
}

export async function getAnalyticsRevenue(propertyId: string) {
  return httpRequest<unknown>(
    `${PROPERTY_OWNER_BASE}/analytics/revenue?propertyId=${encodeURIComponent(propertyId)}`,
    {
      method: "GET",
      auth: true,
    }
  );
}

export async function getAnalyticsOccupancy(propertyId: string) {
  return httpRequest<unknown>(
    `${PROPERTY_OWNER_BASE}/analytics/occupancy?propertyId=${encodeURIComponent(propertyId)}`,
    {
      method: "GET",
      auth: true,
    }
  );
}

// ─── Staff: permission tiers & roles (Postman “Temp” + extended) ────────────

export interface StaffPermissionTierPayload {
  name: string;
  description?: string;
  active?: boolean;
}

export async function createStaffPermissionTier(payload: StaffPermissionTierPayload) {
  return httpRequest<unknown>(`${PROPERTY_OWNER_BASE}/staff/permission-tiers`, {
    method: "POST",
    auth: true,
    body: payload,
  });
}

export async function getStaffPermissionTiers() {
  return httpRequest<unknown>(`${PROPERTY_OWNER_BASE}/staff/permission-tiers`, {
    method: "GET",
    auth: true,
  });
}

export async function linkPermissionToStaffTier(tierId: string, permissionId: string) {
  return httpRequest<unknown>(
    `${PROPERTY_OWNER_BASE}/staff/permission-tiers/${tierId}/permissions/${permissionId}`,
    {
      method: "POST",
      auth: true,
    }
  );
}

export async function assignStaffRole(payload: { staffId: string; permissionTierId: string }) {
  return httpRequest<unknown>(`${PROPERTY_OWNER_BASE}/staff/roles/assign`, {
    method: "POST",
    auth: true,
    body: payload,
  });
}

export async function getStaffMemberRoles(staffId: string) {
  return httpRequest<unknown>(`${PROPERTY_OWNER_BASE}/staff/${staffId}/roles`, {
    method: "GET",
    auth: true,
  });
}

export interface CreateStaffPermissionDefinitionPayload {
  featureKey: string;
  featureId: string;
  action: string;
  description?: string;
  active?: boolean;
}

/** Creates a staff-scoped permission definition (admin-style; exposed for completeness). */
export async function createStaffPermissionDefinition(payload: CreateStaffPermissionDefinitionPayload) {
  return httpRequest<unknown>(`${PROPERTY_OWNER_BASE}/staff/permissions`, {
    method: "POST",
    auth: true,
    body: payload,
  });
}

// ==========================================================
// VERIFICATION CREDITS & TOP-UPS (RAZORPAY)
// ==========================================================

export interface CreditTransaction {
  id: string;
  propertyOwnerId?: string;
  type: 'admin_adjustment' | 'usage' | 'purchase' | 'refund' | string;
  credits: number;
  balanceAfter: number;
  referenceType?: string;
  referenceId?: string;
  amountPaid?: string;
  paymentInfo?: any;
  notes?: string;
  createdAt: string;
}

export interface CreditBalanceResponse {
  freeCreditsGiven?: number;
  freeCreditsUsed?: number;
  freeCreditsRemaining?: number;
  paidCreditsBalance?: number;
  totalCreditsAvailable?: number;
  totalCreditsUsed?: number;
  recentTransactions?: CreditTransaction[];

  // Legacy & normalized aliases
  totalCredits?: number;
  freeCreditsAllocated?: number;
  topupCreditsRemaining?: number;
  remainingCredits?: number;
  kycCreditsBalance?: number;
  kycAgreementCreditsBalance?: number;
  agreementCreditsBalance?: number;
  isBlocked?: boolean;
}

export interface CreditPack {
  id: string;
  name: string;
  credits: number;
  price: number;
  discountPercentage?: number;
  popular?: boolean;
}

export interface RazorpayOrderResponse {
  orderId: string;
  amount: number;
  currency: string;
  keyId: string;
  notes?: Record<string, any>;
  gateway?: 'razorpay' | 'easebuzz';
  access_key?: string;
  txnid?: string;
  key?: string;
  env?: 'test' | 'prod';
}

export type PaymentOrderResponse = RazorpayOrderResponse;

export async function getCreditBalance() {
  const data = await httpRequest<CreditBalanceResponse>(`${PROPERTY_OWNER_BASE}/credits/balance`, {
    auth: true,
  });
  if (data) {
    const freeRem = Number(data.freeCreditsRemaining ?? data.freeCreditsAllocated ?? 0);
    const paidBal = Number(data.paidCreditsBalance ?? data.topupCreditsRemaining ?? 0);
    const totalAvail = Number(data.totalCreditsAvailable ?? data.remainingCredits ?? (freeRem + paidBal));
    return {
      ...data,
      totalCreditsAvailable: totalAvail,
      remainingCredits: totalAvail,
      kycCreditsBalance: Number(data.kycCreditsBalance ?? totalAvail),
      kycAgreementCreditsBalance: Number(data.kycAgreementCreditsBalance ?? data.agreementCreditsBalance ?? 0),
      freeCreditsGiven: Number(data.freeCreditsGiven ?? data.freeCreditsAllocated ?? 0),
      freeCreditsUsed: Number(data.freeCreditsUsed ?? 0),
      freeCreditsRemaining: freeRem,
      paidCreditsBalance: paidBal,
      totalCreditsUsed: Number(data.totalCreditsUsed ?? 0),
      recentTransactions: Array.isArray(data.recentTransactions) ? data.recentTransactions : [],
    };
  }
  return data;
}

export async function getCreditPacks() {
  return httpRequest<{ creditPacks: CreditPack[] }>(`${PROPERTY_OWNER_BASE}/credit-packs`, {
    auth: true,
  });
}

export async function createCreditTopupOrder(
  creditPackId: string,
  gateway: 'easebuzz' = 'easebuzz',
  quantity: number = 1,
) {
  return httpRequest<RazorpayOrderResponse>(`${PROPERTY_OWNER_BASE}/credits/${creditPackId}/checkout-order`, {
    method: 'POST',
    body: { gateway, quantity },
    auth: true,
  });
}


export async function verifyCreditPayment(body: {
  gateway?: 'razorpay' | 'easebuzz';
  razorpayOrderId?: string;
  razorpayPaymentId?: string;
  razorpaySignature?: string;
  razorpay_order_id?: string;
  razorpay_payment_id?: string;
  razorpay_signature?: string;
  txnid?: string;
  easebuzz_id?: string;
  hash?: string;
  status?: string;
  easebuzz_response?: Record<string, any>;
  creditPackId?: string;
  packId?: string;
  quantity?: number;
}) {
  const payload = {
    packId: body.packId || body.creditPackId,
    gateway: body.gateway,
    quantity: body.quantity,
    razorpay_order_id: body.razorpay_order_id || body.razorpayOrderId,
    razorpay_payment_id: body.razorpay_payment_id || body.razorpayPaymentId,
    razorpay_signature: body.razorpay_signature || body.razorpaySignature,
    txnid: body.txnid,
    easebuzz_id: body.easebuzz_id,
    hash: body.hash,
    status: body.status,
    easebuzz_response: body.easebuzz_response,
  };

  return httpRequest<{ success: boolean; message: string; newBalance: number }>(`${PROPERTY_OWNER_BASE}/credits/verify-payment`, {
    method: 'POST',
    body: payload,
    auth: true,
  });
}

export async function requestTenantKyc(roomTenantId: string) {
  return httpRequest<{
    success: boolean;
    message: string;
    kycApplicationId: string;
    digioKycId?: string;
    kycDirectUrl?: string;
    remainingCredits: number;
  }>(`${PROPERTY_OWNER_BASE}/tenants/${roomTenantId}/request-kyc`, {
    method: 'POST',
    auth: true,
  });
}

// ==========================================================
// PLANS & SUBSCRIPTION UPGRADES (RAZORPAY)
// ==========================================================

export interface SubscriptionPlan {
  id: string;
  name: string;
  code: string;
  pricePerBed?: number;
  priceMonthly: number;
  priceAnnual: number;
  features: string[];
  maxProperties: number;
  maxTenants?: number;
  maxBeds?: number;
  isPopular?: boolean;
}

export interface CurrentPlanResponse {
  currentPlan: SubscriptionPlan | null;
  subscriptionStatus: 'active' | 'trial' | 'expired' | 'free' | 'lite' | 'pro';
  subscription?: UnifiedSubscription;
  expiresAt: string | null;
  daysRemaining: number | null;
  propertiesUsage?: { used: number; max: number };
  tenantsUsage?: { used: number; max: number };
  bedsUsage?: { used: number; max: number };
}

export interface ProPlanCycle {
  cycle: "monthly" | "yearly";
  pricePerBed: number;
  strikePerBed: number | null;
  period: string;
  note?: string;
}

export interface ProPlanCatalog {
  name: string;
  gstPercent: number;
  offer: { enabled: boolean; badge: string | null };
  features: string[];
  cycles: ProPlanCycle[];
}

function cycleFromApi(key: "monthly" | "yearly", raw: any): ProPlanCycle | null {
  if (!raw || typeof raw !== "object" || raw.pricePerBed == null) return null;
  return {
    cycle: key,
    pricePerBed: Number(raw.pricePerBed),
    strikePerBed: raw.strikePerBed == null ? null : Number(raw.strikePerBed),
    period: raw.unit || raw.period || (key === "monthly" ? "per bed / month" : "per bed / year"),
    note: raw.description || raw.note,
  };
}

export function normalizeProCatalog(json: any): ProPlanCatalog | null {
  const source = json?.catalog?.name || json?.catalog?.cycles ? json.catalog : json;
  if (!source) return null;
  let cycles: ProPlanCycle[] = [];
  if (Array.isArray(source.cycles)) {
    cycles = source.cycles
      .map((item: any) => cycleFromApi(item?.cycle === "yearly" ? "yearly" : "monthly", item))
      .filter(Boolean) as ProPlanCycle[];
  } else if (source.cycles && typeof source.cycles === "object") {
    cycles = [cycleFromApi("monthly", source.cycles.monthly), cycleFromApi("yearly", source.cycles.yearly)].filter(
      Boolean,
    ) as ProPlanCycle[];
  }
  if (!cycles.length) return null;
  const enabled = Boolean(source.offer?.enabled);
  return {
    name: source.name || "PG Ease Plan",
    gstPercent: Number(source.gstPercent ?? 18),
    offer: { enabled, badge: enabled ? source.offer?.badge || null : null },
    features: Array.isArray(source.features) ? source.features : [],
    cycles,
  };
}

export async function getPlans() {
  const data = await httpRequest<{ plans: SubscriptionPlan[]; catalog?: ProPlanCatalog }>(`${PROPERTY_OWNER_BASE}/plans`, {
    auth: false,
  });
  const catalog = normalizeProCatalog(data);
  return catalog ? { ...data, catalog } : data;
}

export interface EasebuzzSubmerchantDetails {
  id: string;
  submerchantId: string;
  status: 'NOT_STARTED' | 'KYC_PENDING' | 'ACTIVE' | 'REJECTED' | 'SUSPENDED' | string;
  kycDashboardUrl?: string;
  bankLast4?: string;
  bankName?: string;
  ifsc?: string;
  onlinePaymentsEnabled: boolean;
  easebuzzStatus?: 'ACTIVE' | 'BLOCKED' | 'PENDING' | 'UNKNOWN' | string | null;
  easebuzzStatusMessage?: string | null;
  easebuzzCheckedAt?: string | null;
}

export interface PaymentSettings {
  success?: boolean;
  paymentMode: "MANUAL" | "GATEWAY";
  activeMode?: "MANUAL" | "GATEWAY";
  /** Manual collection UPI for the requested PG. Easebuzz `submerchant` stays owner-level. */
  upiId: string | null;
  propertyId?: string | null;
  isKycActive?: boolean;
  kycStatus: string;
  canUseGateway?: boolean;
  isProPlan?: boolean;
  submerchant?: EasebuzzSubmerchantDetails | null;
  message?: string;
}

export async function getPaymentSettings(propertyId?: string | null) {
  const qs = propertyId ? `?propertyId=${encodeURIComponent(propertyId)}` : "";
  return httpRequest<PaymentSettings>(`/owner/payment-settings${qs}`, { auth: true });
}

export async function updatePaymentSettings(body: {
  paymentMode: "MANUAL" | "GATEWAY";
  upiId?: string;
  /** Saves `upiId` on this PG. Omit to keep the legacy owner-level write. */
  propertyId?: string | null;
}) {
  const propertyId = body.propertyId?.trim();
  const payload: { paymentMode: "MANUAL" | "GATEWAY"; upiId?: string; propertyId?: string } = {
    paymentMode: body.paymentMode,
  };
  if (body.upiId !== undefined) payload.upiId = body.upiId;
  if (propertyId) payload.propertyId = propertyId;
  return httpRequest<PaymentSettings>("/owner/payment-settings", {
    method: "PATCH",
    body: payload,
    auth: true,
  });
}

export async function startEasebuzzKyc(): Promise<{ success: boolean; kycUrl?: string; submerchant?: EasebuzzSubmerchantDetails }> {
  return httpRequest("/owner/easebuzz/submerchant", {
    method: "POST",
    auth: true,
  });
}

export interface InitiateSubmerchantOnboardingParams {
  businessName: string;
  entityType: string;
  panNumber?: string;
  aadhaarNumber?: string;
  accountHolderName: string;
  bankName: string;
  accountNumber: string;
  ifsc: string;
  branch?: string;
}

export async function initiateEasebuzzOnboarding(params: InitiateSubmerchantOnboardingParams): Promise<{
  success: boolean;
  status: string;
  submerchantId: string;
  mobileLast4?: string;
  kycUrl?: string;
  kycDashboardUrl?: string;
  message: string;
  testHint?: string;
}> {
  return httpRequest("/owner/easebuzz/submerchant/initiate-onboarding", {
    method: "POST",
    body: params,
    auth: true,
  });
}

export async function verifyEasebuzzKycOtp(data: { otp: string }): Promise<{
  success: boolean;
  status: string;
  submerchantId: string;
  message: string;
  onlinePaymentsEnabled: boolean;
}> {
  return httpRequest("/owner/easebuzz/submerchant/verify-kyc-otp", {
    method: "POST",
    body: data,
    auth: true,
  });
}

export async function resendEasebuzzKycOtp(): Promise<{
  success: boolean;
  message: string;
  testHint?: string;
}> {
  return httpRequest("/owner/easebuzz/submerchant/resend-kyc-otp", {
    method: "POST",
    auth: true,
  });
}

export async function resetEasebuzzSubmerchant(): Promise<{
  success: boolean;
  message: string;
}> {
  return httpRequest("/owner/easebuzz/submerchant/reset", {
    method: "POST",
    auth: true,
  });
}

export async function getEasebuzzTestPaymentLink(): Promise<{
  success: boolean;
  tenantName: string;
  roomNumber: string;
  propertyName: string;
  amount: string;
  paymentUrl: string;
  txnid: string;
  submerchantId: string;
}> {
  return httpRequest("/owner/easebuzz/submerchant/test-payment-link", {
    method: "GET",
    auth: true,
  });
}

export async function refreshEasebuzzKycLink(): Promise<{
  success: boolean;
  status: string;
  submerchantId: string;
  kycUrl?: string;
  kycDashboardUrl?: string;
  message?: string;
}> {
  return httpRequest("/owner/easebuzz/submerchant/kyc-link", {
    method: "POST",
    auth: true,
  });
}

export async function syncEasebuzzStatus(): Promise<{
  success: boolean;
  status: string;
  submerchantId: string;
  easebuzzStatus?: string;
  easebuzzStatusMessage?: string;
  easebuzzCheckedAt?: string;
  kycUrl?: string;
  kycDashboardUrl?: string;
  message?: string;
}> {
  return httpRequest("/owner/easebuzz/submerchant/sync-status", {
    method: "POST",
    auth: true,
  });
}

export async function toggleEasebuzzOnline(enabled: boolean): Promise<{ success: boolean; onlinePaymentsEnabled: boolean }> {
  return httpRequest("/owner/easebuzz/toggle-online", {
    method: "PATCH",
    body: { enabled },
    auth: true,
  });
}

export async function getCurrentPlan(propertyId?: string | null) {
  const qs = propertyId ? `?propertyId=${encodeURIComponent(propertyId)}` : "";
  return httpRequest<CurrentPlanResponse>(`${PROPERTY_OWNER_BASE}/plans/current${qs}`, {
    auth: true,
  });
}

export async function createPlanCheckoutOrder(
  planId: string,
  payload?: {
    propertyId?: string;
    numberOfBeds?: number;
    durationMonths?: number;
    billingCycle?: 'monthly' | 'annual';
    gateway?: 'easebuzz';
    enableAutopay?: boolean;
    authType?: 'upi_autopay' | 'enach';
  } | 'monthly' | 'annual'
) {
  const body = typeof payload === 'object' ? { ...payload, gateway: 'easebuzz' } : { billingCycle: payload || 'monthly', gateway: 'easebuzz' };
  return httpRequest<RazorpayOrderResponse>(`${PROPERTY_OWNER_BASE}/plans/${planId}/checkout-order`, {
    method: 'POST',
    body,
    auth: true,
  });
}

export async function getPlanAutopayStatus(propertyId?: string | null) {
  const qs = propertyId ? `?propertyId=${encodeURIComponent(propertyId)}` : '';
  return httpRequest<{
    success: boolean;
    hasAutopay: boolean;
    mandate: {
      id: string;
      status: string;
      authType: string;
      billingCycle: string;
      numberOfBeds: number;
      maxAmountPaise: number;
      nextDebitAt: string | null;
      lastDebitAt: string | null;
      lastDebitStatus: string | null;
      customerAuthenticationId: string;
    } | null;
  }>(`${PROPERTY_OWNER_BASE}/plans/autopay-status${qs}`, {
    auth: true,
  });
}

export async function cancelPlanAutopay(propertyId?: string | null) {
  return httpRequest<{ success: boolean; message: string }>(`${PROPERTY_OWNER_BASE}/plans/cancel-autopay`, {
    method: 'POST',
    body: propertyId ? { propertyId } : {},
    auth: true,
  });
}


export async function verifyPlanPayment(body: {
  propertyId?: string;
  gateway?: 'razorpay' | 'easebuzz';
  razorpayOrderId?: string;
  razorpayPaymentId?: string;
  razorpaySignature?: string;
  razorpay_order_id?: string;
  razorpay_payment_id?: string;
  razorpay_signature?: string;
  txnid?: string;
  easebuzz_id?: string;
  hash?: string;
  status?: string;
  easebuzz_response?: Record<string, any>;
  planId: string;
  numberOfBeds?: number;
  durationMonths?: number;
  billingCycle?: 'monthly' | 'annual';
}) {
  return httpRequest<{ success: boolean; message: string; plan: SubscriptionPlan }>(`${PROPERTY_OWNER_BASE}/plans/verify-payment`, {
    method: 'POST',
    body,
    auth: true,
  });
}

// ==========================================================
// RENTAL AGREEMENTS (DIGIO eSIGN)
// ==========================================================

export interface RentalAgreement {
  id: string;
  propertyId: string;
  roomTenantId: string;
  tenantName: string;
  tenantPhone: string;
  roomNumber: string;
  monthlyRent: number;
  securityDeposit: number;
  noticePeriodDays: number;
  lockInPeriodMonths: number;
  agreementStartDate: string;
  agreementEndDate: string;
  status: 'draft' | 'sent_for_esign' | 'partially_signed' | 'signed' | 'rejected' | 'expired';
  agreementPdfUrl?: string;
  signedPdfUrl?: string;
  digioDocumentId?: string;
  signingDirectUrl?: string;
  createdAt: string;
}

export async function getPropertyAgreements(propertyId: string) {
  const data = await httpRequest<RentalAgreement[] | { agreements?: RentalAgreement[] }>(
    `${PROPERTY_OWNER_BASE}/properties/${propertyId}/agreements`,
    { auth: true },
  );
  const agreements = Array.isArray(data) ? data : data?.agreements || [];
  return { agreements };
}

export async function createRentalAgreement(
  propertyId: string,
  body: {
    roomTenantId: string;
    monthlyRent: number;
    securityDeposit: number;
    noticePeriodDays: number;
    lockInPeriodMonths?: number;
    /** YYYY-MM-DD. Backend field name is moveInDate. */
    moveInDate?: string;
    customRules?: string[];
  }
) {
  return httpRequest<{
    success: boolean;
    message: string;
    agreement: RentalAgreement;
    signingUrl?: string;
  }>(`${PROPERTY_OWNER_BASE}/properties/${propertyId}/agreements/create`, {
    method: 'POST',
    body,
    auth: true,
  });
}

export async function sendAgreementForEsign(agreementId: string) {
  return httpRequest<{
    success: boolean;
    message: string;
    signingUrl?: string;
  }>(`${PROPERTY_OWNER_BASE}/agreements/${agreementId}/send-esign`, {
    method: 'POST',
    auth: true,
  });
}

// ==========================================================
// NOTICE PERIOD MANAGEMENT
// ==========================================================

export interface NoticePeriodResponse {
  success: boolean;
  message: string;
  noticeGivenAt: string;
  expectedMoveOutDate: string;
}

export async function setTenantNotice(
  propertyId: string,
  roomTenantId: string,
  body: { noticeGivenAt: string; expectedMoveOutDate: string; reason?: string }
) {
  return httpRequest<NoticePeriodResponse>(
    `${PROPERTY_OWNER_BASE}/properties/${propertyId}/room-tenants/${roomTenantId}/notice`,
    {
      method: "POST",
      auth: true,
      body: {
        vacateOn: body.expectedMoveOutDate,
        expectedMoveOutDate: body.expectedMoveOutDate,
        noticeGivenAt: body.noticeGivenAt,
        reason: body.reason,
      },
    }
  );
}

export async function clearTenantNotice(propertyId: string, roomTenantId: string) {
  return httpRequest<{ success: boolean; message: string }>(
    `${PROPERTY_OWNER_BASE}/properties/${propertyId}/room-tenants/${roomTenantId}/notice`,
    {
      method: "DELETE",
      auth: true,
    }
  );
}

export async function cancelTenantNotice(propertyId: string, roomTenantId: string) {
  return httpRequest<{ success: boolean; message: string }>(
    `${PROPERTY_OWNER_BASE}/properties/${propertyId}/room-tenants/${roomTenantId}/cancel-notice`,
    {
      method: "POST",
      auth: true,
    }
  );
}

export interface MoveOutTenantBody {
  moveOutDate: string;
  reason: string;
  remarks?: string;
}

export async function moveOutTenant(
  propertyId: string,
  roomTenantId: string,
  body: MoveOutTenantBody
) {
  return httpRequest<{ success: boolean; message: string; status: string }>(
    `${PROPERTY_OWNER_BASE}/properties/${propertyId}/room-tenants/${roomTenantId}/move-out`,
    {
      method: "POST",
      auth: true,
      body,
    }
  );
}

// ==========================================================
// ELECTRICITY METER DUES MANAGEMENT
// ==========================================================

export interface ElectricityMeterDue {
  id: string;
  propertyId: string;
  roomTenantId: string;
  previousReading: number;
  currentReading: number;
  unitsConsumed: number;
  ratePerUnit: number;
  totalAmount: number;
  billingMonth: number;
  billingYear: number;
  readingDate: string;
  dueDate: string;
  isPaid: boolean;
  notes?: string;
  createdAt: string;
}

export interface TenantDuesSummaryResponse {
  success: boolean;
  periodMonth: number;
  periodYear: number;
  roomTenantId: string;
  monthlyRent: number;
  securityDeposit: number;
  totalDues: number;
  byType: Record<string, { amount: number; status: "due" | "clear"; count: number }>;
  charges: Array<{
    id: string;
    chargeType: string;
    title?: string | null;
    amount: string | number;
    periodMonth: number;
    periodYear: number;
    status: string;
    notes?: string | null;
    createdAt: string;
  }>;
}

export async function getTenantDuesSummary(
  propertyId: string,
  roomTenantId: string,
  params?: { periodMonth?: number; periodYear?: number },
): Promise<TenantDuesSummaryResponse> {
  const qs = new URLSearchParams();
  if (params?.periodMonth) qs.set("periodMonth", String(params.periodMonth));
  if (params?.periodYear) qs.set("periodYear", String(params.periodYear));
  const query = qs.toString() ? `?${qs.toString()}` : "";
  return httpRequest<TenantDuesSummaryResponse>(
    `${PROPERTY_OWNER_BASE}/properties/${propertyId}/room-tenants/${roomTenantId}/dues-summary${query}`,
    { auth: true },
  );
}

export async function createTenantCharge(
  propertyId: string,
  roomTenantId: string,
  payload: {
    chargeType: string;
    title?: string;
    amount: number;
    periodMonth?: number;
    periodYear?: number;
    notes?: string;
  },
) {
  return httpRequest<{ success: boolean; charge: any }>(
    `${PROPERTY_OWNER_BASE}/properties/${propertyId}/room-tenants/${roomTenantId}/charges`,
    {
      method: "POST",
      auth: true,
      body: payload,
    },
  );
}

export async function getElectricityDues(propertyId: string, roomTenantId: string) {
  const raw = await httpRequest<any>(
    `${PROPERTY_OWNER_BASE}/properties/${propertyId}/room-tenants/${roomTenantId}/electricity-meter-dues`,
    {
      auth: true,
    }
  );
  const duesList: any[] = Array.isArray(raw?.dues)
    ? raw.dues
    : Array.isArray(raw?.electricityMeterDues)
    ? raw.electricityMeterDues
    : [];

  const normalized: ElectricityMeterDue[] = duesList.map((d: any) => ({
    ...d,
    id: d.id,
    propertyId: d.propertyId || d.property_id || propertyId,
    roomTenantId: d.roomTenantId || d.room_tenant_id || roomTenantId,
    previousReading: Number(d.initialReading ?? d.previousReading ?? 0),
    currentReading: Number(d.finalReading ?? d.currentReading ?? 0),
    unitsConsumed: Number(d.unitsConsumed ?? d.units_consumed ?? 0),
    ratePerUnit: Number(d.amountPerUnit ?? d.ratePerUnit ?? 0),
    totalAmount: Number(d.totalAmount ?? d.total_amount ?? 0),
    readingDate: d.finalReadingDate || d.final_reading_date || d.createdAt || d.created_at || "",
    dueDate: d.dueDate || d.due_date || "",
    billingMonth: d.billingMonth ?? (d.finalReadingDate ? new Date(d.finalReadingDate).getMonth() + 1 : new Date().getMonth() + 1),
    billingYear: d.billingYear ?? (d.finalReadingDate ? new Date(d.finalReadingDate).getFullYear() : new Date().getFullYear()),
    isPaid: Boolean(d.isPaid ?? d.is_paid ?? false),
    notes: d.description || d.notes || "",
    createdAt: d.createdAt || d.created_at || "",
  }));

  return { dues: normalized };
}

export async function addElectricityDues(
  propertyId: string,
  roomTenantId: string,
  body: {
    previousReading: number;
    currentReading: number;
    ratePerUnit: number;
    billingMonth?: number;
    billingYear?: number;
    periodStart?: string;
    periodEnd?: string;
    initialReadingDate?: string;
    finalReadingDate?: string;
    dueDate?: string;
    notes?: string;
  }
) {
  const payload = {
    initialReading: Number(body.previousReading),
    finalReading: Number(body.currentReading),
    amountPerUnit: Number(body.ratePerUnit),
    previousReading: Number(body.previousReading),
    currentReading: Number(body.currentReading),
    ratePerUnit: Number(body.ratePerUnit),
    billingMonth: body.billingMonth,
    billingYear: body.billingYear,
    periodStart: body.periodStart,
    periodEnd: body.periodEnd,
    initialReadingDate: body.periodStart || body.initialReadingDate || new Date(Date.now() - 30 * 24 * 60 * 60 * 1000).toISOString(),
    finalReadingDate: body.periodEnd || body.finalReadingDate || new Date().toISOString(),
    dueDate: body.dueDate || undefined,
    description: body.notes || undefined,
    notes: body.notes || undefined,
  };

  return httpRequest<{ success: boolean; message: string; due: ElectricityMeterDue }>(
    `${PROPERTY_OWNER_BASE}/properties/${propertyId}/room-tenants/${roomTenantId}/electricity-meter-dues`,
    {
      method: "POST",
      body: payload,
      auth: true,
    }
  );
}

export async function updateElectricityDues(
  propertyId: string,
  roomTenantId: string,
  duesId: string,
  body: Partial<{
    previousReading: number;
    currentReading: number;
    ratePerUnit: number;
    isPaid: boolean;
    dueDate: string;
    notes: string;
  }>
) {
  return httpRequest<{ success: boolean; message: string; due: ElectricityMeterDue }>(
    `${PROPERTY_OWNER_BASE}/properties/${propertyId}/room-tenants/${roomTenantId}/electricity-meter-dues/${duesId}`,
    {
      method: 'PATCH',
      body,
      auth: true,
    }
  );
}

export async function deleteElectricityDues(propertyId: string, roomTenantId: string, duesId: string) {
  return httpRequest<{ success: boolean; message: string }>(
    `${PROPERTY_OWNER_BASE}/properties/${propertyId}/room-tenants/${roomTenantId}/electricity-meter-dues/${duesId}`,
    {
      method: 'DELETE',
      auth: true,
    }
  );
}

// ==========================================================
// WIFI MANAGEMENT HIERARCHY
// ==========================================================

export interface FloorWifiHierarchyItem {
  floorId: string;
  floorName: string;
  displayOrder: number;
  wifiSsid: string;
  wifiPassword: string;
  wifiDetails?: {
    speedMbps?: number;
    routerModel?: string;
    band?: string;
    location?: string;
    notes?: string;
    [key: string]: any;
  };
}

export interface BlockWifiHierarchyItem {
  blockId: string;
  blockName: string;
  displayOrder: number;
  wifiSsid: string;
  wifiPassword: string;
  floors: FloorWifiHierarchyItem[];
}

export interface PropertyWifiHierarchyData {
  propertyId: string;
  propertyName: string;
  totalBlocks: number;
  totalFloors: number;
  blocks: BlockWifiHierarchyItem[];
}

export interface PropertyWifiHierarchyResponse {
  success: boolean;
  data: PropertyWifiHierarchyData;
}

export async function getWifiHierarchy(propertyId: string) {
  return httpRequest<PropertyWifiHierarchyResponse>(`${PROPERTY_OWNER_BASE}/properties/${propertyId}/wifi-details`, {
    auth: true,
  });
}

export async function updateFloorWifi(
  propertyId: string,
  floorId: string,
  payload: {
    wifiSsid?: string;
    wifiPassword?: string;
    wifiDetails?: {
      speedMbps?: number;
      routerModel?: string;
      band?: string;
      location?: string;
      notes?: string;
      [key: string]: any;
    };
  }
) {
  return httpRequest<unknown>(`${PROPERTY_OWNER_BASE}/properties/${propertyId}/floors/${floorId}/wifi`, {
    method: "PUT",
    body: payload,
    auth: true,
  });
}

export async function updateBlockWifi(
  propertyId: string,
  blockId: string,
  payload: { wifiSsid?: string; wifiPassword?: string }
) {
  return httpRequest<unknown>(`${PROPERTY_OWNER_BASE}/properties/${propertyId}/blocks/${blockId}/wifi`, {
    method: "PUT",
    body: payload,
    auth: true,
  });
}

export async function updatePropertyWifiHierarchy(
  propertyId: string,
  payload: {
    blocks: Array<{
      blockId: string;
      wifiSsid?: string;
      wifiPassword?: string;
      floors?: Array<{
        floorId: string;
        wifiSsid?: string;
        wifiPassword?: string;
        wifiDetails?: Record<string, any>;
      }>;
    }>;
  }
) {
  return httpRequest<PropertyWifiHierarchyResponse>(`${PROPERTY_OWNER_BASE}/properties/${propertyId}/wifi-details`, {
    method: "PUT",
    body: payload,
    auth: true,
  });
}

// ==========================================================
// GUEST ARRIVAL REQUESTS
// ==========================================================

export interface GuestDetailItem {
  name: string;
  phone?: string;
  gender?: "Male" | "Female" | "Other" | string;
  relationship?: string;
  idProofUrl?: string;
}

export interface CreateGuestRequestPayload {
  tenantId?: string;
  roomTenantId?: string;
  guestName: string;
  guestPhone?: string;
  guestGender?: "Male" | "Female" | "Other" | string;
  relationship?: string;
  expectedArrival: string;
  expectedDeparture?: string;
  numberOfGuests?: number;
  guests?: GuestDetailItem[];
  purpose?: string;
  idProofUrl?: string;
}

export interface GuestRequestItem {
  id: string;
  propertyId: string;
  tenantId: string;
  roomTenantId?: string;
  guestName: string;
  guestPhone?: string;
  guestGender?: string;
  relationship?: string;
  expectedArrival: string;
  expectedDeparture?: string;
  numberOfGuests?: number;
  guests?: GuestDetailItem[];
  purpose?: string;
  idProofUrl?: string;

  status: "pending" | "approved" | "rejected" | string;
  ownerRemarks?: string;
  actionTakenAt?: string;
  actionTakenBy?: string;
  createdAt: string;
  updatedAt: string;
  tenant?: {
    id: string;
    numericId?: string;
    name: string;
    phone: string;
  };
  room?: {
    id: string;
    roomNumber: string;
    name?: string;
    floor?: string;
    block?: string;
  };
}

export async function createGuestRequest(propertyId: string, payload: CreateGuestRequestPayload) {
  return httpRequest<{ success: boolean; data: GuestRequestItem; message: string }>(
    `${PROPERTY_OWNER_BASE}/properties/${propertyId}/guest-requests`,
    {
      method: "POST",
      body: payload,
      auth: true,
    }
  );
}

export async function getGuestRequests(propertyId: string, status?: string) {
  const qs = status && status !== "all" ? `?status=${encodeURIComponent(status)}` : "";
  return httpRequest<{ success: boolean; total: number; data: GuestRequestItem[] }>(
    `${PROPERTY_OWNER_BASE}/properties/${propertyId}/guest-requests${qs}`,
    {
      auth: true,
    }
  );
}

export async function updateGuestRequestStatus(
  propertyId: string,
  requestId: string,
  statusOrPayload: "approved" | "rejected" | { status: "approved" | "rejected"; remarks?: string },
  remarks?: string
) {
  const body = typeof statusOrPayload === "object" ? statusOrPayload : { status: statusOrPayload, remarks };
  return httpRequest<unknown>(`${PROPERTY_OWNER_BASE}/properties/${propertyId}/guest-requests/${requestId}/status`, {
    method: "PATCH",
    body,
    auth: true,
  });
}

// ==========================================================
// NIGHT OUT / LATE PASS REQUESTS
// ==========================================================

export async function createNightOutRequest(propertyId: string, payload: {
  tenantId?: string;
  leaveDate: string;
  returnDate: string;
  reason?: string;
  destinationAddress?: string;
  contactDuringStay?: string;
  parentConsentConfirmed?: boolean;
}) {
  return httpRequest<unknown>(`${PROPERTY_OWNER_BASE}/properties/${propertyId}/night-out-requests`, {
    method: "POST",
    body: payload,
    auth: true,
  });
}

export async function getNightOutRequests(propertyId: string, status?: string) {
  const qs = status && status !== "all" ? `?status=${encodeURIComponent(status)}` : "";
  return httpRequest<unknown>(`${PROPERTY_OWNER_BASE}/properties/${propertyId}/night-out-requests${qs}`, {
    auth: true,
  });
}

export async function updateNightOutRequestStatus(
  propertyId: string,
  requestId: string,
  statusOrPayload: "approved" | "rejected" | { status: "approved" | "rejected"; remarks?: string },
  remarks?: string
) {
  const body = typeof statusOrPayload === "object" ? statusOrPayload : { status: statusOrPayload, remarks };
  return httpRequest<unknown>(`${PROPERTY_OWNER_BASE}/properties/${propertyId}/night-out-requests/${requestId}/status`, {
    method: "PATCH",
    body,
    auth: true,
  });
}

// ==========================================================
// PROPERTY NOTICES & ANNOUNCEMENTS
// ==========================================================

export interface CreateNoticePayload {
  title: string;
  message: string;
  category?: string;
  priority?: string;
  targetType?: string;
  targetTenantIds?: string[];
  sendOnWhatsApp?: boolean;
  attachmentUrl?: string;
  expiresAt?: string;
}

export async function createPropertyNotice(propertyId: string, payload: CreateNoticePayload) {
  return httpRequest<unknown>(`${PROPERTY_OWNER_BASE}/properties/${propertyId}/notices`, {
    method: "POST",
    body: payload,
    auth: true,
  });
}

export async function getPropertyNotices(propertyId: string) {
  return httpRequest<unknown>(`${PROPERTY_OWNER_BASE}/properties/${propertyId}/notices`, {
    auth: true,
  });
}

export async function deletePropertyNotice(propertyId: string, noticeId: string) {
  return httpRequest<unknown>(`${PROPERTY_OWNER_BASE}/properties/${propertyId}/notices/${noticeId}`, {
    method: "DELETE",
    auth: true,
  });
}

// ==========================================================
// MOVE / TRANSFER TENANT
// ==========================================================

export interface MoveTenantPayload {
  roomTenantId: string;
  targetPropertyId: string;
  targetRoomId: string;
  targetBedNumber: number;
  transferDate: string;
  newMonthlyRent?: number;
  newSecurityDeposit?: number;
  transferSecurityDeposit?: boolean;
  remarks?: string;
  notes?: string;
  securityDeposit?: number;
}

export async function moveTenant(propertyId: string, payload: MoveTenantPayload) {
  const targetId = payload.roomTenantId || (payload as any).tenantId;
  const body = {
    targetPropertyId: payload.targetPropertyId,
    targetRoomId: payload.targetRoomId,
    targetBedNumber: payload.targetBedNumber,
    transferDate: payload.transferDate,
    newMonthlyRent: payload.newMonthlyRent,
    securityDeposit: payload.newSecurityDeposit ?? payload.securityDeposit,
    notes: payload.remarks || payload.notes,
  };

  // Try room-tenants/:id/move first. If 404, fallback to tenants/:id/move.
  try {
    return await httpRequest<unknown>(
      `${PROPERTY_OWNER_BASE}/properties/${propertyId}/room-tenants/${targetId}/move`,
      {
        method: "POST",
        body,
        auth: true,
      }
    );
  } catch (err: any) {
    const isNotFound =
      err?.status === 404 ||
      err?.statusCode === 404 ||
      (typeof err?.message === "string" && err.message.includes("404"));
    if (isNotFound && targetId) {
      return await httpRequest<unknown>(
        `${PROPERTY_OWNER_BASE}/properties/${propertyId}/tenants/${targetId}/move`,
        {
          method: "POST",
          body,
          auth: true,
        }
      );
    }
    throw err;
  }
}

// ==========================================================
// ACTIVITY LOGS & AUDIT TRAIL
// ==========================================================

export interface ActivityLogItem {
  id: string;
  propertyId: string | null;
  propertyOwnerId: string;
  actorType: "property_owner" | "staff" | "tenant";
  actorId: string;
  actorSnapshot: Record<string, any> | null;
  httpMethod: string;
  routePattern: string;
  category: string;
  summary: string;
  metadata: Record<string, any> | null;
  createdAt: string;
}

export interface ActivityLogsResponse {
  items: ActivityLogItem[];
  total: number;
  page: number;
  limit: number;
  totalPages: number;
}

export async function getActivityLogs(params?: {
  page?: number;
  limit?: number;
  propertyId?: string;
  category?: string;
  actorType?: string;
  httpMethod?: string;
}) {
  const q = new URLSearchParams();
  if (params?.page) q.set("page", String(params.page));
  if (params?.limit) q.set("limit", String(params.limit));
  if (params?.propertyId && params.propertyId !== "all") q.set("propertyId", params.propertyId);
  if (params?.category && params.category !== "all") q.set("category", params.category);
  if (params?.actorType && params.actorType !== "all") q.set("actorType", params.actorType);
  if (params?.httpMethod && params.httpMethod !== "all") q.set("httpMethod", params.httpMethod);

  return httpRequest<ActivityLogsResponse>(`${PROPERTY_OWNER_BASE}/activity-logs?${q.toString()}`, {
    auth: true,
  });
}

export async function getActivityLogModules() {
  return httpRequest<unknown>(`${PROPERTY_OWNER_BASE}/activity-logs/modules`, {
    auth: true,
  });
}

/* ─── Per-Tenant Activity & Audit Logs ─────────────────────────────────────── */

export interface TenantActivityLogItem {
  id: string;
  category: "tenant" | "room" | "rent" | "kyc" | "agreement" | "payment" | "notice" | string;
  action: string;
  description: string;
  actorType: "property_owner" | "staff" | "tenant" | string;
  actorId?: string;
  tenantId?: string;
  roomTenantId?: string;
  metadata?: Record<string, any>;
  createdAt: string;
}

export interface TenantActivityLogsResponse {
  items: TenantActivityLogItem[];
  total: number;
  page: number;
  limit: number;
  totalPages: number;
}

export async function getTenantActivityLogs(
  propertyId: string,
  tenantId: string,
  params?: {
    page?: number;
    limit?: number;
    category?: string;
    actorType?: string;
  }
) {
  const q = new URLSearchParams();
  if (params?.page) q.set("page", String(params.page));
  if (params?.limit) q.set("limit", String(params.limit));
  if (params?.category && params.category !== "all") q.set("category", params.category);
  if (params?.actorType && params.actorType !== "all") q.set("actorType", params.actorType);

  const queryStr = q.toString() ? `?${q.toString()}` : "";
  const res = await httpRequest<{ success?: boolean; data?: TenantActivityLogsResponse } | TenantActivityLogsResponse>(
    `${PROPERTY_OWNER_BASE}/properties/${propertyId}/tenants/${tenantId}/activity-logs${queryStr}`,
    { auth: true }
  );
  if (res && "data" in res && res.data) {
    return res.data;
  }
  return res as TenantActivityLogsResponse;
}

/* ─── Referral Program APIs ───────────────────────────────────────────────── */

export interface ReferralCodeInfo {
  referralCode: string;
  shareUrl: string;
  userType: string;
  referredBy: string | null;
}

export interface ReferralStats {
  totalReferees: number;
  qualifiedReferees: number;
  totalRewardAmount: number;
  pendingRewardAmount: number;
  referralCode: string;
}

export interface ReferralItem {
  id: string;
  refereeName: string;
  refereePhone: string;
  refereeType: string;
  rewardAmount: number;
  rewardStatus: "credited" | "pending" | string;
  planName: string | null;
  joinedAt: string;
  creditedAt: string | null;
}

export interface ReferralsListResponse {
  items: ReferralItem[];
  total: number;
  page: number;
  limit: number;
  totalPages: number;
}

export async function getMyReferralCode() {
  const res = await httpRequest<{ success?: boolean; data?: ReferralCodeInfo } | ReferralCodeInfo>(
    `/referrals/my-code`,
    { auth: true }
  );
  if (res && "data" in res && res.data) return res.data;
  return res as ReferralCodeInfo;
}

export async function getReferralStats() {
  const res = await httpRequest<{ success?: boolean; data?: ReferralStats } | ReferralStats>(
    `/referrals/stats`,
    { auth: true }
  );
  if (res && "data" in res && res.data) return res.data;
  return res as ReferralStats;
}

export async function getReferralsList(params?: { page?: number; limit?: number }) {
  const q = new URLSearchParams();
  if (params?.page) q.set("page", String(params.page));
  if (params?.limit) q.set("limit", String(params.limit));
  const queryStr = q.toString() ? `?${q.toString()}` : "";

  const res = await httpRequest<{ success?: boolean; data?: ReferralsListResponse } | ReferralsListResponse>(
    `/referrals/list${queryStr}`,
    { auth: true }
  );
  if (res && "data" in res && res.data) return res.data;
  return res as ReferralsListResponse;
}

export async function applyReferralCode(referralCode: string) {
  return httpRequest<{ success?: boolean; message?: string }>(`/referrals/apply`, {
    method: "POST",
    auth: true,
    body: { referralCode },
  });
}

export interface OwnerReferralSummary {
  referralCode: string;
  shareableLink: string;
  referredBy?: string | null;
  totalEarned: number;
  pendingRewards: number;
  totalReferees: number;
  rewardPolicy: {
    standardPlanReward: number;
    proOrEnterprisePlanReward: number;
    description: string;
  };
  referees: ReferralItem[];
}

export async function getOwnerReferralSummary(): Promise<OwnerReferralSummary> {
  try {
    const res = await httpRequest<{ success?: boolean; data?: OwnerReferralSummary } | OwnerReferralSummary>(
      `/property-owners/referral`,
      { auth: true }
    );
    if (res && "data" in res && res.data) return res.data;
    return res as OwnerReferralSummary;
  } catch {
    const code = await getMyReferralCode();
    const stats = await getReferralStats();
    const list = await getReferralsList();
    return {
      referralCode: code?.referralCode || "PGE7X9",
      shareableLink: code?.shareUrl || `https://pgease.com/invite?ref=${code?.referralCode || "PGE7X9"}`,
      totalEarned: stats?.totalRewardAmount || 0,
      pendingRewards: stats?.pendingRewardAmount || 0,
      totalReferees: stats?.totalReferees || 0,
      rewardPolicy: {
        standardPlanReward: 500,
        proOrEnterprisePlanReward: 1000,
        description: "Earn ₹500 - ₹1,000 automatically whenever a referred PG Owner purchases any paid subscription plan.",
      },
      referees: list?.items || [],
    };
  }
}

export async function applyOwnerReferralCode(referralCode: string) {
  try {
    return await httpRequest<{ success?: boolean; message?: string }>(`/property-owners/referral/apply`, {
      method: "POST",
      auth: true,
      body: { referralCode },
    });
  } catch {
    return await applyReferralCode(referralCode);
  }
}

/* ─── Post Your PG Public Listing APIs ─────────────────────────────────────── */

export interface PublicListingPricingPlan {
  withFood?: number;
  withoutFood?: number;
  withAc?: number;
  withoutAc?: number;
}

export interface PublicListingDetails {
  propertyId?: string;
  propertyName?: string;
  propertyCode?: string;
  isPublished?: boolean;
  description?: string;
  contactNumber?: string;
  website?: string;
  address?: string;
  locationPin?: string;
  latitude?: number;
  longitude?: number;
  googleMapUrl?: string;
  photos?: string[];
  videoUrls?: string[];
  videos?: string[];
  pricing?: {
    single?: PublicListingPricingPlan;
    double?: PublicListingPricingPlan;
    triple?: PublicListingPricingPlan;
    fourSharing?: PublicListingPricingPlan;
  };
  roomPricing?: Record<string, any>;
  amenities?: string[];
  houseRules?: string[];
  restrictions?: string[];
  nearbyLandmarks?: string[];
  noticePeriodDays?: number;
  securityDepositMonths?: number;
  updatedAt?: string;
}

export async function getPublicListing(propertyId: string) {
  const res = await httpRequest<{ success?: boolean; data?: PublicListingDetails } | PublicListingDetails>(
    `${PROPERTY_OWNER_BASE}/properties/${propertyId}/public-listing`,
    { auth: true }
  );
  if (res && "data" in res && res.data) return res.data;
  return res as PublicListingDetails;
}

export async function updatePublicListing(propertyId: string, payload: any) {
  const isPublished = payload.isPublishedListing ?? payload.isPublished ?? true;
  const details = payload.publicListingDetails ? payload.publicListingDetails : payload;
  const { isPublishedListing: _pub1, isPublished: _pub2, ...cleanDetails } = details;

  const body = {
    isPublishedListing: Boolean(isPublished),
    isPublished: Boolean(isPublished),
    propertyName: details.propertyName,
    contactNumber: details.contactNumber,
    website: details.website,
    address: details.address,
    publicListingDetails: {
      ...cleanDetails,
      isPublished: Boolean(isPublished),
    },
  };

  return httpRequest<{ success?: boolean; data?: unknown; message?: string }>(
    `${PROPERTY_OWNER_BASE}/properties/${propertyId}/public-listing`,
    {
      method: "PUT",
      auth: true,
      body,
    }
  );
}

/* ─── Direct WhatsApp Reminders APIs ──────────────────────────────────────── */

export async function sendWhatsAppRentReminder(
  propertyId: string,
  roomTenantId: string,
  data?: { amount?: number; dueDate?: string; forceResend?: boolean }
) {
  return httpRequest<{ success: boolean; message: string }>(
    `${PROPERTY_OWNER_BASE}/properties/${propertyId}/room-tenants/${roomTenantId}/reminders/rent`,
    {
      method: "POST",
      auth: true,
      body: data || {},
    }
  );
}

export type RentReminderIneligibilityReason = "NO_PHONE" | "SENT_24H" | "NO_DUES" | null;

export interface RentReminderEligibilityItem {
  roomTenantId: string;
  eligible: boolean;
  reason: RentReminderIneligibilityReason;
  lastReminderAt: string | null;
}

export interface BulkRentReminderResultItem {
  roomTenantId: string;
  status: "sent" | "skipped" | "failed";
  code: string | null;
  message?: string;
}

export interface BulkRentReminderResponse {
  results: BulkRentReminderResultItem[];
  summary: {
    total: number;
    sent: number;
    skipped: number;
    failed: number;
  };
}

export interface RentReminderBreakdownItem {
  type: "rent" | "electricity" | "security_deposit" | "notice" | "other";
  label: string;
  amount: number;
  periodLabel?: string;
  dueDate?: string;
}

export interface RentReminderCandidate {
  roomTenantId: string;
  tenantId: string;
  tenantName: string;
  phone: string | null;
  roomNumber: string;
  bedLabel: string | null;
  totalDue: number;
  dueCount: number;
  breakdown: RentReminderBreakdownItem[];
  oldestDueDate: string | null;
  daysOverdue: number;
  eligible: boolean;
  reason: "NO_PHONE" | "SENT_24H" | "NO_DUES" | "MOVED_OUT" | null;
  lastReminderAt: string | null;
}

export async function getRentReminderCandidates(
  propertyId: string,
  month?: number,
  year?: number
): Promise<{ candidates: RentReminderCandidate[] }> {
  const qs = new URLSearchParams();
  if (month != null) qs.set("month", String(month));
  if (year != null) qs.set("year", String(year));
  const query = qs.toString();
  return httpRequest<{ candidates: RentReminderCandidate[] }>(
    `${PROPERTY_OWNER_BASE}/properties/${propertyId}/reminders/rent/candidates${query ? `?${query}` : ""}`,
    {
      method: "GET",
      auth: true,
    }
  );
}

export async function getRentReminderEligibility(
  propertyId: string,
  month?: number,
  year?: number
): Promise<RentReminderEligibilityItem[]> {
  const qs = new URLSearchParams();
  if (month != null) qs.set("month", String(month));
  if (year != null) qs.set("year", String(year));
  const query = qs.toString();
  return httpRequest<RentReminderEligibilityItem[]>(
    `${PROPERTY_OWNER_BASE}/properties/${propertyId}/reminders/rent/eligibility${query ? `?${query}` : ""}`,
    {
      method: "GET",
      auth: true,
    }
  );
}

export async function sendBulkRentReminders(
  propertyId: string,
  roomTenantIds: string[],
  forceResend = false
): Promise<BulkRentReminderResponse> {
  return httpRequest<BulkRentReminderResponse>(
    `${PROPERTY_OWNER_BASE}/properties/${propertyId}/reminders/rent/bulk`,
    {
      method: "POST",
      auth: true,
      body: { roomTenantIds, forceResend },
    }
  );
}

export async function sendWhatsAppKycReminder(
  propertyId: string,
  roomTenantId: string
) {
  return httpRequest<{ success: boolean; message: string }>(
    `${PROPERTY_OWNER_BASE}/properties/${propertyId}/room-tenants/${roomTenantId}/reminders/kyc`,
    {
      method: "POST",
      auth: true,
      body: {},
    }
  );
}

export async function sendWhatsAppAgreementReminder(
  propertyId: string,
  roomTenantId: string
) {
  return httpRequest<{ success: boolean; message: string }>(
    `${PROPERTY_OWNER_BASE}/properties/${propertyId}/room-tenants/${roomTenantId}/reminders/agreement`,
    {
      method: "POST",
      auth: true,
      body: {},
    }
  );
}

/**
 * ==================== SETTLEMENT BANK ACCOUNT APIS ====================
 * Bank accounts and UPI are stored per PG. Pass `propertyId` (the selected PG).
 * Calls without it stay owner-level for older clients. Easebuzz sub-merchant KYC
 * is not on these routes — it stays owner-level.
 */

function propertyScopeQuery(propertyId?: string | null): string {
  const id = propertyId?.trim();
  return id ? `?propertyId=${encodeURIComponent(id)}` : "";
}

function withPropertyId<T extends object>(dto: T, propertyId?: string | null): T & { propertyId?: string } {
  const id = propertyId?.trim();
  return id ? { ...dto, propertyId: id } : dto;
}

export interface SettlementBankAccount {
  id?: string;
  accountHolderName: string;
  accountNumber: string;
  ifscCode: string;
  bankName: string;
  branch?: string;
  city?: string;
  state?: string;
  upiId?: string;
  accountType: "savings" | "current";
  isVerified: boolean;
  updatedAt?: string | null;
}

export interface UpdateSettlementBankAccountDto {
  accountHolderName: string;
  accountNumber: string;
  ifscCode: string;
  bankName?: string;
  branch?: string;
  upiId?: string;
  accountType?: "savings" | "current";
}

export interface IfscLookupResponse {
  valid: boolean;
  ifsc: string;
  bank?: string;
  branch?: string;
  city?: string;
  state?: string;
  micr?: string;
  message?: string;
}

export interface SettlementBankAccountItem extends SettlementBankAccount {
  id: string;
  isPrimary?: boolean;
  createdAt?: string;
}

export interface SettlementBankAccountResponse {
  success: boolean;
  bankAccount: SettlementBankAccount | SettlementBankAccountItem | null;
  message?: string;
}

export interface SettlementBankAccountsResponse {
  success: boolean;
  accounts: SettlementBankAccountItem[];
  primaryAccount: SettlementBankAccountItem | null;
  message?: string;
}

export interface AddSettlementBankAccountDto extends UpdateSettlementBankAccountDto {
  isPrimary?: boolean;
}

export type AddSettlementBankAccountPayload = AddSettlementBankAccountDto;

/**
 * Fetch settlement bank accounts for one PG (`propertyId`), or the owner list when omitted.
 */
export async function getSettlementBankAccounts(
  propertyId?: string | null,
): Promise<SettlementBankAccountsResponse> {
  return httpRequest<SettlementBankAccountsResponse>(
    `${PROPERTY_OWNER_BASE}/bank-accounts${propertyScopeQuery(propertyId)}`,
    {
      method: "GET",
      auth: true,
    },
  );
}

/**
 * Add a new settlement bank account or UPI ID
 */
export async function addSettlementBankAccount(
  dto: AddSettlementBankAccountDto,
  propertyId?: string | null,
): Promise<{
  success: boolean;
  message: string;
  account: SettlementBankAccountItem;
  accounts: SettlementBankAccountItem[];
  primaryAccount: SettlementBankAccountItem | null;
}> {
  return httpRequest<{
    success: boolean;
    message: string;
    account: SettlementBankAccountItem;
    accounts: SettlementBankAccountItem[];
    primaryAccount: SettlementBankAccountItem | null;
  }>(`${PROPERTY_OWNER_BASE}/bank-accounts${propertyScopeQuery(propertyId)}`, {
    method: "POST",
    auth: true,
    body: withPropertyId(dto, propertyId),
  });
}

/**
 * Set an account as the primary settlement account
 */
export async function setPrimarySettlementBankAccount(
  accountId: string,
  propertyId?: string | null,
): Promise<{
  success: boolean;
  message: string;
  accounts: SettlementBankAccountItem[];
  primaryAccount: SettlementBankAccountItem | null;
}> {
  return httpRequest<{
    success: boolean;
    message: string;
    accounts: SettlementBankAccountItem[];
    primaryAccount: SettlementBankAccountItem | null;
  }>(`${PROPERTY_OWNER_BASE}/bank-accounts/${accountId}/primary${propertyScopeQuery(propertyId)}`, {
    method: "PUT",
    auth: true,
  });
}

/**
 * Delete a registered settlement bank account
 */
export async function deleteSettlementBankAccount(
  accountId: string,
  propertyId?: string | null,
): Promise<{
  success: boolean;
  message: string;
  accounts: SettlementBankAccountItem[];
  primaryAccount: SettlementBankAccountItem | null;
}> {
  return httpRequest<{
    success: boolean;
    message: string;
    accounts: SettlementBankAccountItem[];
    primaryAccount: SettlementBankAccountItem | null;
  }>(`${PROPERTY_OWNER_BASE}/bank-accounts/${accountId}${propertyScopeQuery(propertyId)}`, {
    method: "DELETE",
    auth: true,
  });
}

/**
 * Fetch the primary settlement account for one PG, or the owner primary when `propertyId` is omitted.
 */
export async function getSettlementBankAccount(
  propertyId?: string | null,
): Promise<SettlementBankAccountResponse> {
  return httpRequest<SettlementBankAccountResponse>(
    `${PROPERTY_OWNER_BASE}/bank-account${propertyScopeQuery(propertyId)}`,
    {
      method: "GET",
      auth: true,
    },
  );
}

/**
 * Save or update registered settlement bank account details (Legacy)
 */
export async function updateSettlementBankAccount(
  dto: UpdateSettlementBankAccountDto,
  propertyId?: string | null,
): Promise<{ success: boolean; message: string; bankAccount: SettlementBankAccount }> {
  return httpRequest<{ success: boolean; message: string; bankAccount: SettlementBankAccount }>(
    `${PROPERTY_OWNER_BASE}/bank-account${propertyScopeQuery(propertyId)}`,
    {
      method: "PUT",
      auth: true,
      body: withPropertyId(dto, propertyId),
    }
  );
}

/**
 * Real-time Indian IFSC code verification and bank branch lookup
 */
export async function lookupIfsc(ifscCode: string): Promise<IfscLookupResponse> {
  return httpRequest<IfscLookupResponse>(
    `${PROPERTY_OWNER_BASE}/bank-account/lookup-ifsc/${encodeURIComponent(ifscCode.trim().toUpperCase())}`,
    {
      method: "GET",
      auth: true,
    }
  );
}

/**
 * ==================== TENANT PAYMENT LINK & OUTSTANDING DUES ====================
 */

export interface TenantPaymentBreakdown {
  monthlyRent: number;
  amountPaid: number;
  securityDeposit: number;
  isSecurityDepositPaid: boolean;
  miscellaneousFees: number;
  electricityAmount: number;
  totalOutstanding: number;
}

export interface TenantPaymentSettlement {
  accountHolderName: string;
  accountNumber: string;
  ifscCode: string;
  bankName?: string;
  branch?: string;
  upiId?: string;
  upiQrString?: string;
}

export interface TenantPaymentLinkData {
  paymentLink: string;
  directPayUrl?: string;
  rentCollectionId?: string;
  roomTenantId?: string;
  tenantId?: string;
  balanceDue?: number;
  settlement?: TenantPaymentSettlement;
  tenant?: {
    id: string;
    name: string;
    phone: string;
    email: string;
  };
  room?: {
    id: string;
    roomNumber: string;
  };
  property?: {
    id: string;
    name: string;
  };
  period?: {
    month: number;
    year: number;
    label: string;
  };
  status?: string;
  breakdown?: TenantPaymentBreakdown;
  whatsAppMessage?: string;
}

export interface TenantPaymentLinkResponse {
  success: boolean;
  tenantId?: string;
  paymentLink?: string;
  rentCollectionId?: string;
  balanceDue?: number;
  settlement?: TenantPaymentSettlement;
  data: TenantPaymentLinkData;
}

/**
 * Fetch direct payment links, itemized dues breakdown, and pre-formatted WhatsApp message for a tenant.
 * Supports both /tenants/:tenantId/payment-link and legacy /room-tenants/:roomTenantId/payment-link.
 */
export async function getTenantPaymentLink(
  propertyId: string,
  tenantIdOrRoomTenantId: string
): Promise<TenantPaymentLinkResponse> {
  try {
    const res = await httpRequest<any>(
      `${PROPERTY_OWNER_BASE}/properties/${propertyId}/tenants/${tenantIdOrRoomTenantId}/payment-link`,
      {
        method: "GET",
        auth: true,
      }
    );
    if (res?.success) {
      const data: TenantPaymentLinkData = res.data || {
        paymentLink: res.paymentLink,
        directPayUrl: res.paymentLink,
        rentCollectionId: res.rentCollectionId,
        tenantId: res.tenantId,
        balanceDue: res.balanceDue,
        settlement: res.settlement,
      };
      if (res.settlement && !data.settlement) {
        data.settlement = res.settlement;
      }
      return {
        success: true,
        tenantId: res.tenantId,
        paymentLink: res.paymentLink || data.paymentLink,
        rentCollectionId: res.rentCollectionId || data.rentCollectionId,
        balanceDue: res.balanceDue ?? data.balanceDue,
        settlement: res.settlement || data.settlement,
        data,
      };
    }
  } catch (err) {
    console.warn("GET /tenants/:tenantId/payment-link failed, trying fallback to /room-tenants:", err);
  }

  // Fallback to room-tenants endpoint
  return httpRequest<TenantPaymentLinkResponse>(
    `${PROPERTY_OWNER_BASE}/properties/${propertyId}/room-tenants/${tenantIdOrRoomTenantId}/payment-link`,
    {
      method: "GET",
      auth: true,
    }
  );
}

/* ─── Tutorials / Video Guides Hub ───────────────────────────────────────── */

export interface TutorialItem {
  id: string;
  title: string;
  tutorial_key?: string;
  tutorialKey?: string;
  module?: string;
  action?: string;
  description: string;
  category: string;
  videoUrl: string;
  youtube_url?: string;
  youtubeUrl?: string;
  thumbnailUrl?: string | null;
  thumbnail_url?: string | null;
  duration?: string | null;
  displayOrder?: number;
  sort_order?: number;
  badge?: string | null;
  isActive?: boolean;
}

/**
 * Fetch public video tutorials for PG Owners Learning Hub
 */
export async function getTutorials(category?: string): Promise<TutorialItem[]> {
  const query = category && category !== "All" ? `?category=${encodeURIComponent(category)}` : "";
  const res = await httpRequest<{ success?: boolean; data?: TutorialItem[] } | TutorialItem[]>(`/tutorials${query}`, {
    method: "GET",
  });
  return Array.isArray(res) ? res : res?.data || [];
}

const TUTORIAL_KEY_FALLBACK_MAP: Record<string, string> = {
  "how to add & onboard new tenants": "tenant_add",
  "rent collection & direct zero-fee upi intent": "rent_collection",
  "property setup: rooms, floors & bed allocation": "room_management",
  "digilocker aadhaar kyc & agreement signing": "kyc_verification",
  "staff management, wardens & granular roles": "staff_management",
  "tracking pg expenses, electricity & monthly profits": "expense_tracker",
  "tenant complaints & maintenance ticketing": "complaints_resolution",
  "publishing your pg online & capturing direct leads": "public_listing",
  "how to post your pg in live": "post_your_pg_in_live",
  "how to post your pg": "post_your_pg_in_live",
};

/**
 * Fetch a single tutorial dynamically by its unique technical key (e.g. tenant_add)
 */
export async function getTutorialByKey(tutorialKey: string): Promise<TutorialItem | null> {
  const cleanKey = tutorialKey.trim().toLowerCase();
  try {
    const res = await httpRequest<{ success?: boolean; data?: TutorialItem | null } | TutorialItem>(
      `/tutorials/${encodeURIComponent(cleanKey)}`,
      { method: "GET" }
    );
    if (res && "data" in res && res.data) return res.data;
    if (res && "id" in (res as any)) return res as TutorialItem;
  } catch (_) {
    // If backend direct key endpoint is pending deployment, fall through to list lookup
  }

  try {
    const items = await getTutorials();
    const matched = items.find((t) => {
      const key = (t.tutorial_key || t.tutorialKey || TUTORIAL_KEY_FALLBACK_MAP[(t.title || "").toLowerCase().trim()] || "").toLowerCase();
      return key === cleanKey || (t.id && t.id.toLowerCase() === cleanKey);
    });
    if (matched) {
      return {
        ...matched,
        tutorial_key: cleanKey,
      };
    }
  } catch (err) {
    console.warn(`Tutorial key "${cleanKey}" lookup failed:`, err);
  }
  return null;
}

/**
 * Fetch distinct tutorial categories
 */
export async function getTutorialCategories(): Promise<string[]> {
  const res = await httpRequest<{ success?: boolean; data?: Array<string | { category: string }> } | string[]>("/tutorials/categories", {
    method: "GET",
  });
  const rawList = Array.isArray(res) ? res : res?.data || [];
  return rawList.map((item) => (typeof item === "string" ? item : item.category)).filter(Boolean);
}

// ─────────────────────────────────────────────────────────────────────────────
// ACCOUNT DELETION REQUESTS (PROPERTY OWNER)
// ─────────────────────────────────────────────────────────────────────────────

export interface AccountDeleteRequestItem {
  id: string;
  propertyOwnerId: string;
  reason: string | null;
  status: "pending" | "approved" | "rejected";
  adminNote: string | null;
  createdAt: string;
  resolvedAt: string | null;
}

export interface AccountDeleteRequestResponse {
  success: boolean;
  message?: string;
  request: AccountDeleteRequestItem | null;
}

/**
 * Submit an account deletion request for the authenticated property owner.
 * Idempotent: returns existing request if one is already pending.
 */
export async function createAccountDeleteRequest(reason?: string): Promise<AccountDeleteRequestResponse> {
  return httpRequest<AccountDeleteRequestResponse>(`${PROPERTY_OWNER_BASE}/account/delete-request`, {
    method: "POST",
    auth: true,
    body: reason?.trim() ? { reason: reason.trim() } : {},
  });
}

/**
 * Check latest account deletion request status for the authenticated property owner.
 */
export async function getAccountDeleteRequest(): Promise<AccountDeleteRequestResponse> {
  return httpRequest<AccountDeleteRequestResponse>(`${PROPERTY_OWNER_BASE}/account/delete-request`, {
    method: "GET",
    auth: true,
  });
}

// ─────────────────────────────────────────────────────────────────────────────
// TENANT DUES MANAGEMENT APIS (Flat/Custom & Metered Electricity Dues)
// ─────────────────────────────────────────────────────────────────────────────

export type DueCategory =
  | 'electricity'
  | 'maintenance'
  | 'fine'
  | 'wifi'
  | 'food'
  | 'damage'
  | 'other';

export interface CreateFlatDuePayload {
  category?: DueCategory;
  dueType?: string;
  title?: string;
  amount: number;
  description?: string;
  dueDate?: string; // YYYY-MM-DD
}

export interface CreateMeteredElectricityDuePayload {
  category: 'electricity';
  dueType?: 'electricity';
  title?: string;
  initialReading: number;
  finalReading: number;
  ratePerUnit?: number;
  initialReadingDate?: string;
  finalReadingDate?: string;
  description?: string;
}

export type CreateTenantDueDto =
  | CreateFlatDuePayload
  | CreateMeteredElectricityDuePayload;

export interface ItemizedDue {
  id: string;
  type: 'rent' | 'electricity' | 'security_deposit' | 'joining_fee' | 'other';
  title: string;
  amount: number;
  formattedAmount: string;
  dueDate: string | null;
  isOverdue: boolean;
  daysOverdue: number;
  status: 'paid' | 'unpaid' | 'waived';
  canPayOnline: boolean;
}

export interface TenantDuesSummary {
  monthlyRent: number;
  currentMonthRentDue: number;
  currentMonthRentPaid: number;
  pastRentArrears: number;
  totalRentDue: number;
  securityDepositTotal: number;
  isSecurityDepositPaid: boolean;
  securityDepositDue: number;
  totalElectricityDue: number;
  miscellaneousDue: number;
  totalOtherDues: number;
  totalOpeningBalanceDue: number;
  totalLateFee: number;
  grandTotalOutstanding: number;
  currency: string;
  formattedGrandTotal: string;
}

export interface TenantAllDuesResponse {
  success: boolean;
  data: {
    summary: TenantDuesSummary;
    itemizedDues: ItemizedDue[];
    paymentDetails?: {
      upiId?: string;
      upiQrString?: string;
      paymentLink?: string;
    };
    whatsappReminder?: {
      message: string;
      whatsappUrl: string;
    };
  };
}

/**
 * Fetch all dues & itemized breakdown for a tenant (or room-tenant stay).
 * Accepts roomTenantId or tenantId as parameter.
 */
export async function getTenantAllDues(
  tenantIdOrRoomTenantId: string,
  propertyId?: string | null,
  periodMonth?: number,
  periodYear?: number
): Promise<TenantAllDuesResponse> {
  const query = new URLSearchParams();
  if (periodMonth) query.append("periodMonth", String(periodMonth));
  if (periodYear) query.append("periodYear", String(periodYear));
  const qs = query.toString();

  if (propertyId) {
    try {
      return await httpRequest<TenantAllDuesResponse>(
        `${PROPERTY_OWNER_BASE}/properties/${propertyId}/room-tenants/${tenantIdOrRoomTenantId}/dues${qs ? `?${qs}` : ""}`,
        { method: "GET", auth: true }
      );
    } catch (_) {}
  }

  return httpRequest<TenantAllDuesResponse>(
    `${PROPERTY_OWNER_BASE}/tenants/${tenantIdOrRoomTenantId}/dues${qs ? `?${qs}` : ""}`,
    { method: "GET", auth: true }
  );
}

/**
 * Add a new custom/flat or metered electricity due for a tenant.
 */
export async function createTenantDue(
  tenantIdOrRoomTenantId: string,
  payload: CreateTenantDueDto,
  propertyId?: string | null
): Promise<any> {
  if (propertyId) {
    try {
      return await httpRequest<any>(
        `${PROPERTY_OWNER_BASE}/properties/${propertyId}/room-tenants/${tenantIdOrRoomTenantId}/dues`,
        { method: "POST", auth: true, body: payload }
      );
    } catch (_) {}
  }

  return httpRequest<any>(
    `${PROPERTY_OWNER_BASE}/tenants/${tenantIdOrRoomTenantId}/dues`,
    { method: "POST", auth: true, body: payload }
  );
}

/**
 * Delete a due by its dueId for a tenant.
 */
export async function deleteTenantDue(
  tenantIdOrRoomTenantId: string,
  dueId: string,
  propertyId?: string | null
): Promise<any> {
  if (propertyId) {
    try {
      return await httpRequest<any>(
        `${PROPERTY_OWNER_BASE}/properties/${propertyId}/room-tenants/${tenantIdOrRoomTenantId}/dues/${dueId}`,
        { method: "DELETE", auth: true }
      );
    } catch (_) {}
  }

  return httpRequest<any>(
    `${PROPERTY_OWNER_BASE}/tenants/${tenantIdOrRoomTenantId}/dues/${dueId}`,
    { method: "DELETE", auth: true }
  );
}

/**
 * Payment verification item from GET /property-owners/payment-verifications
 */
export interface PaymentVerificationItem {
  id: string;
  transactionNumber: string;
  tenantId: string;
  tenantName: string;
  tenantPhone?: string;
  propertyId: string;
  propertyName?: string;
  roomId?: string;
  roomNumber?: string;
  bedNumber?: string;
  roomBed?: string;
  amount: number;
  amountClaimed?: number;
  utr: string;
  utrNumber?: string;
  screenshotUrl?: string;
  paymentProofUrl?: string;
  submittedDate?: string;
  submittedAt?: string;
  month?: number | string;
  periodMonth?: number;
  periodYear?: number;
  status: "pending_verification" | "success" | "rejected" | "pending" | "approved";
  rejectionReason?: string;
  rentCollectionId?: string;
  notes?: string;
  paymentMethod?: string;
  approvedAt?: string | null;
  rejectedAt?: string | null;
  reviewedBy?: string | null;
}

export interface PaymentVerificationsResponse {
  success: boolean;
  data: PaymentVerificationItem[];
  total: number;
  counts?: { pending: number; approved: number; rejected: number };
  page?: number;
  limit?: number;
  hasMore?: boolean;
}

export async function getPaymentVerifications(params?: {
  status?: string;
  propertyId?: string;
  source?: "manual" | "all";
  month?: number;
  year?: number;
  page?: number;
  limit?: number;
}): Promise<PaymentVerificationsResponse> {
  const query = new URLSearchParams();
  if (params?.status) query.set("status", params.status);
  if (params?.propertyId) query.set("propertyId", params.propertyId);
  if (params?.source) query.set("source", params.source);
  if (params?.month) query.set("month", String(params.month));
  if (params?.year) query.set("year", String(params.year));
  if (params?.page) query.set("page", String(params.page));
  if (params?.limit) query.set("limit", String(params.limit));
  const qStr = query.toString();
  return httpRequest<PaymentVerificationsResponse>(
    `${PROPERTY_OWNER_BASE}/payment-verifications${qStr ? `?${qStr}` : ""}`,
    { auth: true }
  );
}

export async function approvePaymentVerification(txnId: string): Promise<any> {
  return httpRequest<any>(
    `${PROPERTY_OWNER_BASE}/payment-verifications/${encodeURIComponent(txnId)}/approve`,
    { method: "POST", auth: true }
  );
}

export async function rejectPaymentVerification(txnId: string, reason?: string): Promise<any> {
  return httpRequest<any>(
    `${PROPERTY_OWNER_BASE}/payment-verifications/${encodeURIComponent(txnId)}/reject`,
    { method: "POST", auth: true, body: { reason } }
  );
}

// ==========================================================
// IN-APP & PUSH NOTIFICATIONS
// ==========================================================

export interface OwnerInAppNotificationApiItem {
  id: string;
  propertyId?: string | null;
  propertyName?: string;
  type: string;
  notificationKey?: string;
  channelId?: string;
  title: string;
  message?: string;
  body?: string;
  to?: string;
  data?: Record<string, any> | null;
  createdAt?: string;
  read: boolean;
  source?: "event" | "live";
}

export async function getOwnerInAppNotifications(propertyId?: string | null): Promise<{
  success: boolean;
  total: number;
  unreadCount?: number;
  data: OwnerInAppNotificationApiItem[];
}> {
  const path = propertyId
    ? `${PROPERTY_OWNER_BASE}/properties/${encodeURIComponent(propertyId)}/notifications`
    : `${PROPERTY_OWNER_BASE}/notifications`;
  return httpRequest(path, { auth: true });
}

export async function getOwnerNotificationsUnreadCount(propertyId?: string | null): Promise<{
  success: boolean;
  count: number;
}> {
  const path = propertyId
    ? `${PROPERTY_OWNER_BASE}/properties/${encodeURIComponent(propertyId)}/notifications/unread-count`
    : `${PROPERTY_OWNER_BASE}/notifications/unread-count`;
  return httpRequest(path, { auth: true });
}

export async function markOwnerNotificationRead(notificationId: string): Promise<{ success: boolean }> {
  return httpRequest(`${PROPERTY_OWNER_BASE}/notifications/${encodeURIComponent(notificationId)}/read`, {
    method: "PATCH",
    auth: true,
  });
}

export async function markAllOwnerNotificationsRead(propertyId?: string | null): Promise<{ success: boolean }> {
  const path = propertyId
    ? `${PROPERTY_OWNER_BASE}/properties/${encodeURIComponent(propertyId)}/notifications/read-all`
    : `${PROPERTY_OWNER_BASE}/notifications/read-all`;
  return httpRequest(path, { method: "PATCH", auth: true });
}

export async function registerOwnerNotificationToken(notificationToken: string): Promise<{ success: boolean }> {
  const isStaff = authStorage.isStaff?.() ?? false;
  const path = isStaff ? `${PROPERTY_OWNER_BASE}/staff/notification-token` : `${PROPERTY_OWNER_BASE}/notification-token`;
  return httpRequest(path, {
    method: "POST",
    body: { notificationToken },
    auth: true,
  });
}

export async function sendOwnerTestNotification(payload?: {
  title?: string;
  body?: string;
  channelId?: string;
}): Promise<{ success: boolean; message: string; data?: any }> {
  return httpRequest(`${PROPERTY_OWNER_BASE}/notifications/test`, {
    method: "POST",
    body: payload ?? {},
    auth: true,
  });
}

export interface PropertyInquiryItem {
  id: string;
  tenantId?: string | null;
  tenantName: string;
  tenantPhone: string;
  propertyName: string;
  message?: string | null;
  summary: string;
  createdAt: string;
}

export async function getPropertyInquiries(propertyId: string): Promise<{ success: boolean; count: number; data: PropertyInquiryItem[] }> {
  return httpRequest(`${PROPERTY_OWNER_BASE}/properties/${propertyId}/inquiries`, {
    method: "GET",
    auth: true,
  });
}

// ==========================================================
// TENANT JOURNEY TIMELINE (ITEM A) & DIRECT MESSAGING (ITEM B2)
// ==========================================================

export type TenantTimelineFilter = "all" | "money" | "stay" | "complaints";

export interface TenantTimelineSummary {
  tenantName: string;
  status: "active" | "under_notice" | "moved_out";
  room: string;
  bed: number | string | null;
  propertyName: string;
  since: string | null;
  durationLabel: string;
  paidSoFar: number;
  paymentsCount: number;
  complaintsCount: number;
}

export interface TenantTimelineItem {
  id: string;
  type:
    | "stay.joined"
    | "stay.moved"
    | "stay.notice"
    | "stay.moved_out"
    | "money.rent_bill"
    | "money.payment"
    | "money.payment_pending"
    | "money.payment_rejected"
    | "money.due_added"
    | "complaint.raised"
    | "complaint.resolved"
    | string;
  group: "money" | "stay" | "complaints";
  title: string;
  subtitle: string;
  amount: number;
  amountDirection: "in" | "out" | null;
  status: "paid" | "due" | "partial" | "pending_verification" | "rejected" | null;
  occurredAt: string;
  refId: string;
  metadata?: Record<string, any>;
}

export interface TenantTimelineResponse {
  summary: TenantTimelineSummary;
  counts: {
    all: number;
    money: number;
    stay: number;
    complaints: number;
  };
  items: TenantTimelineItem[];
  nextCursor: string | null;
}

export async function getTenantTimeline(
  propertyId: string,
  tenantIdOrRoomTenantId: string,
  params?: { filter?: TenantTimelineFilter; limit?: number; cursor?: string | null },
): Promise<TenantTimelineResponse> {
  const sp = new URLSearchParams();
  if (params?.filter) sp.set("filter", params.filter);
  if (params?.limit) sp.set("limit", String(params.limit));
  if (params?.cursor) sp.set("cursor", params.cursor);
  const qs = sp.toString();
  return httpRequest<TenantTimelineResponse>(
    `${PROPERTY_OWNER_BASE}/properties/${encodeURIComponent(propertyId)}/tenants/${encodeURIComponent(tenantIdOrRoomTenantId)}/timeline${qs ? `?${qs}` : ""}`,
    { auth: true },
  );
}

export interface TenantMessagingCapabilities {
  whatsapp: { available: boolean; reason?: string };
  push: { available: boolean; reason?: string };
  notice: { available: boolean; reason?: string };
  limits: { whatsappLeftToday: number; pushLeftToday: number };
}

export async function getTenantMessagingCapabilities(
  propertyId: string,
  roomTenantId: string,
): Promise<TenantMessagingCapabilities> {
  return httpRequest<TenantMessagingCapabilities>(
    `${PROPERTY_OWNER_BASE}/properties/${encodeURIComponent(propertyId)}/room-tenants/${encodeURIComponent(roomTenantId)}/messaging-capabilities`,
    { auth: true },
  );
}

export async function sendTenantWhatsAppMessage(
  propertyId: string,
  roomTenantId: string,
  message: string,
): Promise<{ success: boolean; status: string; logId?: string | null }> {
  return httpRequest(
    `${PROPERTY_OWNER_BASE}/properties/${encodeURIComponent(propertyId)}/room-tenants/${encodeURIComponent(roomTenantId)}/messages/whatsapp`,
    {
      method: "POST",
      body: { message },
      auth: true,
    },
  );
}

export async function sendTenantPush(
  propertyId: string,
  roomTenantId: string,
  payload: { title: string; body: string },
): Promise<{ success: boolean; delivered: boolean }> {
  return httpRequest(
    `${PROPERTY_OWNER_BASE}/properties/${encodeURIComponent(propertyId)}/room-tenants/${encodeURIComponent(roomTenantId)}/messages/push`,
    {
      method: "POST",
      body: payload,
      auth: true,
    },
  );
}

export interface AccountManagerPublicView {
  id: string;
  name: string;
  designation: string | null;
  phone: string;
  whatsappPhone: string | null;
  email: string | null;
  photoUrl: string | null;
  workingHours: string | null;
  languages: string[] | null;
}

export async function getAccountManager(propertyId?: string | null): Promise<{
  manager: AccountManagerPublicView | null;
  matchedBy: "city" | "default" | null;
}> {
  const qs = propertyId ? `?propertyId=${encodeURIComponent(propertyId)}` : "";
  return httpRequest(`${PROPERTY_OWNER_BASE}/account-manager${qs}`, {
    auth: true,
  });
}

export interface PropertySetupStep {
  key: string;
  title: string;
  done: boolean;
  required: boolean;
  route: string;
  note?: string;
}

export interface PropertySetupStatusResponse {
  propertyId: string;
  steps: PropertySetupStep[];
  completedRequired: number;
  totalRequired: number;
}

export async function getPropertySetupStatus(
  propertyId: string,
): Promise<PropertySetupStatusResponse> {
  return httpRequest<PropertySetupStatusResponse>(
    `${PROPERTY_OWNER_BASE}/properties/${encodeURIComponent(propertyId)}/setup-status`,
    { auth: true },
  );
}




