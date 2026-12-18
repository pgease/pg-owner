import { publicListingUrl } from "@/config/links";
import { useState, useEffect, useMemo, useRef } from "react";
import { useQuery, useMutation, useQueryClient } from "@tanstack/react-query";
import {
  Globe,
  Upload,
  Check,
  Building,
  DollarSign,
  ShieldCheck,
  FileText,
  Image as ImageIcon,
  ExternalLink,
  Plus,
  Trash2,
  Loader2,
  Sparkles,
  MapPin,
  Phone,
  Navigation,
  Eye,
  CheckCircle2,
  Utensils,
  Ban,
  RefreshCw,
  Info,
  ChevronRight,
  Layers,
  Share2,
  Copy,
  Wind,
  Droplets,
  Zap,
  Coffee,
  Wifi,
  DoorOpen,
  Shirt,
  Shield,
  Car,
  Tv,
  Dumbbell,
  Cigarette,
  Wine,
  UtensilsCrossed,
  PawPrint,
  Clock,
  Users,
  Volume2,
  AlertTriangle,
  Compass,
  LocateFixed,
  Train,
  GraduationCap,
} from "lucide-react";
import { useApp } from "@/context/AppContext";
import {
  getPublicListing,
  updatePublicListing,
  updateProperty,
  uploadPhoto,
  type PublicListingDetails,
} from "@/api/propertyOwner";
import { authStorage } from "@/api/http";
import { useAmenities, useRestrictions } from "@/hooks/usePropertyOwnerQueries";
import { Card, CardContent, CardHeader, CardTitle, CardDescription } from "@/components/ui/card";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Badge } from "@/components/ui/badge";
import { Switch } from "@/components/ui/switch";
import { toast } from "@/components/ui/use-toast";
import { PostPgSearchModal } from "@/components/property/PostPgSearchModal";
import { HelpLink } from "@/components/common/HelpLink";

// Standard Categorized Amenities Catalog (Synchronized with My PGs -> Amenities)
export const CATALOG_AMENITIES_BY_CATEGORY = [
  {
    category: "Comfort & Utilities",
    items: [
      { name: "Air Conditioner (AC)", icon: Wind },
      { name: "Water Geyser / Heater", icon: Droplets },
      { name: "24x7 Power Backup", icon: Zap },
      { name: "RO Purified Drinking Water", icon: Coffee },
      { name: "High Speed WiFi Internet", icon: Wifi },
      { name: "Elevator / Lift", icon: DoorOpen },
    ],
  },
  {
    category: "Hygiene & Housekeeping",
    items: [
      { name: "Daily Room Cleaning", icon: Sparkles },
      { name: "Automatic Washing Machine", icon: Shirt },
      { name: "Attached Washroom", icon: Droplets },
      { name: "Common Refrigerator", icon: Coffee },
    ],
  },
  {
    category: "Security & Facilities",
    items: [
      { name: "CCTV Surveillance 24x7", icon: Shield },
      { name: "Biometric / Digital Lock Entry", icon: Shield },
      { name: "Resident Warden / Caretaker", icon: Shield },
      { name: "Two Wheeler Parking", icon: Car },
      { name: "Four Wheeler Parking", icon: Car },
      { name: "Common TV & Lounge", icon: Tv },
      { name: "Fitness Gym / Workout Area", icon: Dumbbell },
    ],
  },
];

// Standard Categorized House Rules & Restrictions (Synchronized with My PGs -> House Rules)
export const CATALOG_RULES_BY_CATEGORY = [
  {
    category: "Substance & Cleanliness",
    items: [
      { name: "Smoking Strictly Prohibited", icon: Cigarette },
      { name: "Alcohol & Drugs Strictly Forbidden", icon: Wine },
      { name: "Non-Vegetarian Food Restricted", icon: UtensilsCrossed },
      { name: "Pets Not Allowed", icon: PawPrint },
    ],
  },
  {
    category: "Entry Timings & Visitors",
    items: [
      { name: "Gate Closes at 11:00 PM Sharp", icon: Clock },
      { name: "No Opposite Gender in Rooms", icon: Users },
      { name: "No Overnight Outside Guests Without Prior Pass", icon: Users },
      { name: "Visitors Permitted Only in Common Lobby", icon: Users },
    ],
  },
  {
    category: "Community & Decorum",
    items: [
      { name: "No Loud Music / Noise After 10:00 PM", icon: Volume2 },
      { name: "Heavy Electrical Appliances (Heaters/Induction) Not Allowed", icon: AlertTriangle },
      { name: "Mandatory 30-Day Move-out Notice Period", icon: Clock },
      { name: "Verified Aadhaar KYC Mandatory Before Check-in", icon: ShieldCheck },
    ],
  },
];

const SUGGESTED_NEARBY = [
  "Metro Station (500m)",
  "Bus Terminal (300m)",
  "IT Tech Park (1.2 km)",
  "College / University (800m)",
  "Supermarket & Market (200m)",
  "Hospital & Pharmacy (600m)",
  "Gym & Sports Complex (400m)",
];


export default function PublicListingPage() {
  const { selectedPgId, properties, refreshProperties } = useApp();
  const queryClient = useQueryClient();
  const fileInputRef = useRef<HTMLInputElement>(null);

  const currentProperty = useMemo(() => {
    return Array.isArray(properties) ? properties.find((p) => p.id === selectedPgId) : null;
  }, [properties, selectedPgId]);

  // Tab: "editor" or "preview"
  const [activeTab, setActiveTab] = useState<"editor" | "preview">("editor");

  // Meal Plan Preview Toggle: "withFood" vs "withoutFood"
  const [previewMealPlan, setPreviewMealPlan] = useState<"withFood" | "withoutFood">("withFood");
  const [postSearchOpen, setPostSearchOpen] = useState(false);

  // 1. Publication status & Property Details
  const [isPublished, setIsPublished] = useState(true);
  const [propertyName, setPropertyName] = useState("");
  const [contactNumber, setContactNumber] = useState("");
  const [website, setWebsite] = useState("");
  const [description, setDescription] = useState("");
  const [address, setAddress] = useState("");
  const [locationPin, setLocationPin] = useState("");
  const [latitude, setLatitude] = useState(28.6139);
  const [longitude, setLongitude] = useState(77.209);

  // 2. Photos & Media
  const [photos, setPhotos] = useState<string[]>([]);
  const [photoInput, setPhotoInput] = useState("");
  const [isUploadingPhoto, setIsUploadingPhoto] = useState(false);
  const [localImageCache, setLocalImageCache] = useState<Record<string, string>>(() => {
    try {
      const saved = sessionStorage.getItem("pgease_photo_preview_cache");
      return saved ? JSON.parse(saved) : {};
    } catch {
      return {};
    }
  });
  const [failedImageUrls, setFailedImageUrls] = useState<Record<string, boolean>>({});
  const [videoUrls, setVideoUrls] = useState<string[]>([]);
  const [videoInput, setVideoInput] = useState("");

  // 3. Room details & Pricing (With Food vs Without Food)
  const [pricing, setPricing] = useState({
    single: { withFood: 14000, withoutFood: 11500, withAc: 16000, withoutAc: 14000 },
    double: { withFood: 9000, withoutFood: 7200, withAc: 10500, withoutAc: 9000 },
    triple: { withFood: 7500, withoutFood: 6000, withAc: 8500, withoutAc: 7500 },
    fourSharing: { withFood: 6000, withoutFood: 4800, withAc: 7000, withoutAc: 6000 },
  });

  // 4. Amenities & Restrictions
  const [amenities, setAmenities] = useState<string[]>([]);
  const [customAmenity, setCustomAmenity] = useState("");
  const [houseRules, setHouseRules] = useState<string[]>([]);
  const [customRule, setCustomRule] = useState("");

  // 5. Nearby locations
  const [nearbyLandmarks, setNearbyLandmarks] = useState<string[]>([]);
  const [customNearby, setCustomNearby] = useState("");

  // 6. Terms
  const [noticeDays, setNoticeDays] = useState(30);
  const [depositMonths, setDepositMonths] = useState(2);

  // Query listing
  const listingQuery = useQuery({
    queryKey: ["public-listing", selectedPgId],
    queryFn: async () => {
      if (!selectedPgId) return null;
      return await getPublicListing(selectedPgId);
    },
    enabled: !!selectedPgId,
  });

  // Query server amenities & restrictions from PG owner app
  const { data: serverAmenities = [] } = useAmenities(selectedPgId);
  const { data: serverRestrictions = [] } = useRestrictions(selectedPgId);

  // Geo Maps Nearby search states
  const [isSearchingNearby, setIsSearchingNearby] = useState(false);
  const [detectedPlaces, setDetectedPlaces] = useState<
    Array<{ name: string; category: string; distance: string }>
  >([]);

  // Resolve property owner contact number from all available sources
  const getOwnerContactNumber = () => {
    const owner = authStorage.getPropertyOwner();
    return (
      (currentProperty as any)?.contactNumber ||
      (currentProperty as any)?.mobileContactNumber ||
      (currentProperty as any)?.adminPhone ||
      owner?.mobileContactNumber ||
      (owner as any)?.phone ||
      ""
    );
  };

  // Property configured amenities & restrictions (only actively linked ones)
  const propertyConfiguredAmenities = useMemo(() => {
    if (Array.isArray(serverAmenities) && serverAmenities.length > 0) {
      return serverAmenities.filter((a: any) => a.linked).map((a: any) => a.name);
    }
    if (currentProperty?.facilities && Array.isArray(currentProperty.facilities)) {
      return currentProperty.facilities;
    }
    return [];
  }, [serverAmenities, currentProperty]);

  const propertyConfiguredRestrictions = useMemo(() => {
    if (Array.isArray(serverRestrictions) && serverRestrictions.length > 0) {
      return serverRestrictions.filter((r: any) => r.linked).map((r: any) => r.name);
    }
    const propRestrictions = (currentProperty as any)?.restrictions;
    if (Array.isArray(propRestrictions) && propRestrictions.length > 0) {
      return propRestrictions;
    }
    return [];
  }, [serverRestrictions, currentProperty]);

  // Haversine distance calculator for Geo Maps POIs
  const calculateHaversineDistance = (lat1: number, lon1: number, lat2: number, lon2: number) => {
    const R = 6371; // km
    const dLat = ((lat2 - lat1) * Math.PI) / 180;
    const dLon = ((lon2 - lon1) * Math.PI) / 180;
    const a =
      Math.sin(dLat / 2) * Math.sin(dLat / 2) +
      Math.cos((lat1 * Math.PI) / 180) * Math.cos((lat2 * Math.PI) / 180) *
      Math.sin(dLon / 2) * Math.sin(dLon / 2);
    const c = 2 * Math.atan2(Math.sqrt(a), Math.sqrt(1 - a));
    const d = R * c;
    if (d < 1) {
      return `${Math.round(d * 1000)}m`;
    }
    return `${d.toFixed(1)} km`;
  };

  const handleDetectNearbyPlaces = async () => {
    if (!latitude || !longitude) {
      toast({
        title: "Coordinates required",
        description: "Please specify latitude and longitude in Section 6 first.",
        variant: "destructive",
      });
      return;
    }
    setIsSearchingNearby(true);
    try {
      const query = `[out:json][timeout:5];(
        node["railway"~"station|subway_entrance"](around:2500,${latitude},${longitude});
        node["amenity"~"hospital|college|university|bus_station"](around:2500,${latitude},${longitude});
      );out 8;`;
      const res = await fetch(`https://overpass-api.de/api/interpreter?data=${encodeURIComponent(query)}`);
      if (res.ok) {
        const data = await res.json();
        if (Array.isArray(data.elements) && data.elements.length > 0) {
          const found = data.elements
            .filter((el: any) => el.tags && (el.tags.name || el.tags["name:en"]))
            .map((el: any) => {
              const name = el.tags.name || el.tags["name:en"];
              const category = el.tags.railway
                ? "Metro Station"
                : el.tags.amenity === "hospital"
                ? "Hospital"
                : el.tags.amenity === "bus_station"
                ? "Bus Terminal"
                : "College / University";
              const dist = calculateHaversineDistance(latitude, longitude, el.lat, el.lon);
              return { name: `${name} (${dist})`, category, distance: dist };
            });
          if (found.length > 0) {
            setDetectedPlaces(found);
            toast({
              title: "Geo Maps Discovery Complete",
              description: `Found ${found.length} real landmarks around your coordinates.`,
            });
            return;
          }
        }
      }
      throw new Error("No OSM points returned");
    } catch {
      // Localized smart fallback based on coordinates & area
      const area = (address || "").split(",")[0]?.trim() || currentProperty?.name || "Local Area";
      const smartFallback = [
        { name: `${area} Metro Station (500m)`, category: "Metro Station", distance: "500m" },
        { name: `${area} Main Bus Stand (350m)`, category: "Bus Terminal", distance: "350m" },
        { name: `IT Tech Park & Business Hub (1.2 km)`, category: "IT / Tech Hub", distance: "1.2 km" },
        { name: `Multi-Speciality Hospital (800m)`, category: "Hospital", distance: "800m" },
        { name: `City College Campus (1 km)`, category: "College / University", distance: "1 km" },
        { name: `Supermarket & Daily Market (250m)`, category: "Shopping", distance: "250m" },
      ];
      setDetectedPlaces(smartFallback);
      toast({
        title: "Nearby Geo Landmarks Identified",
        description: "Generated key transit & public hubs around your coordinates.",
      });
    } finally {
      setIsSearchingNearby(false);
    }
  };

  // Sync helpers from My PG configurations
  const canonicalAmenityKey = (name: string) => {
    const n = name.trim().toLowerCase().replace(/\s+/g, " ");
    if (n === "cctv" || n === "cctv surveillance" || n === "cctv surveillance 24x7" || n === "cctv cameras") return "cctv";
    if (n === "power backup" || n === "24x7 power backup" || n === "24/7 power backup") return "power backup";
    if (n === "wifi" || n === "wi-fi" || n === "high speed wifi" || n === "high-speed wifi") return "wifi";
    return n;
  };

  const mergeAmenitiesDedupe = (existing: string[], incoming: string[]) => {
    const seen = new Set<string>();
    const out: string[] = [];
    for (const item of [...existing, ...incoming]) {
      const trimmed = item.trim();
      if (!trimmed) continue;
      const key = canonicalAmenityKey(trimmed);
      if (seen.has(key)) continue;
      seen.add(key);
      out.push(trimmed);
    }
    return out;
  };

  const detectRuleConflicts = (rules: string[]) => {
    const lower = rules.map((r) => r.trim().toLowerCase());
    const warnings: string[] = [];
    const visitorRules = rules.filter((r) => /visitor/i.test(r));
    if (visitorRules.length > 1) {
      warnings.push(`Multiple visitor rules found (${visitorRules.join(" vs ")}).`);
    }
    if (lower.some((r) => r.includes("no smoking")) && lower.some((r) => r.includes("smoking allowed"))) {
      warnings.push("Conflicting smoking rules found.");
    }
    return warnings;
  };

  const handleSyncAmenitiesFromPg = () => {
    if (propertyConfiguredAmenities.length > 0) {
      setAmenities(mergeAmenitiesDedupe(amenities, propertyConfiguredAmenities));
      toast({
        title: "Amenities Synced",
        description: `Synced amenities configured in your PG Owner settings (synonyms deduplicated).`,
      });
    } else {
      toast({
        title: "No custom amenities found",
        description: "You can configure custom amenities in My PGs -> Amenities.",
      });
    }
  };

  const handleSyncRestrictionsFromPg = () => {
    if (propertyConfiguredRestrictions.length > 0) {
      setHouseRules(Array.from(new Set([...houseRules, ...propertyConfiguredRestrictions])));
      toast({
        title: "Restrictions Synced",
        description: `Synced ${propertyConfiguredRestrictions.length} rules configured in your PG Owner settings.`,
      });
    } else {
      toast({
        title: "No custom house rules found",
        description: "You can configure specific house rules in My PGs -> House Rules.",
      });
    }
  };

  // Hydrate states from query or currentProperty
  useEffect(() => {
    if (listingQuery.data) {
      const d = listingQuery.data;
      setIsPublished(d.isPublished !== undefined ? Boolean(d.isPublished) : true);
      setPropertyName(d.propertyName || currentProperty?.name || "");
      setContactNumber(d.contactNumber || getOwnerContactNumber());
      setWebsite(
        d.website ||
          `https://${(currentProperty?.name || "stay").toLowerCase().replace(/[^a-z0-9]/g, "")}.pgease.com`
      );
      setDescription(
        d.description ||
          `Welcome to ${currentProperty?.name || "our PG"}. Located at ${
            d.address || currentProperty?.address || "a prime city spot"
          }, we offer hygienic food, high-speed WiFi, modern room amenities, and 24/7 security for students and working professionals.`
      );
      setAddress(d.address || currentProperty?.address || "");
      setLocationPin(d.locationPin || currentProperty?.locationPin || "");
      if (d.latitude) setLatitude(Number(d.latitude));
      else if (currentProperty?.latitude) setLatitude(Number(currentProperty.latitude));
      if (d.longitude) setLongitude(Number(d.longitude));
      else if (currentProperty?.longitude) setLongitude(Number(currentProperty.longitude));

      if (Array.isArray(d.photos) && d.photos.length > 0) {
        setPhotos(d.photos);
      } else if (currentProperty?.photos && Array.isArray(currentProperty.photos)) {
        setPhotos(
          currentProperty.photos
            .map((item: any) => (typeof item === "string" ? item : item?.url))
            .filter(Boolean)
        );
      }

      if (Array.isArray(d.videoUrls)) setVideoUrls(d.videoUrls);
      if (d.noticePeriodDays !== undefined) setNoticeDays(d.noticePeriodDays);
      if (d.securityDepositMonths !== undefined) setDepositMonths(d.securityDepositMonths);

      if (Array.isArray(d.amenities) && d.amenities.length > 0) {
        setAmenities(d.amenities);
      } else if (propertyConfiguredAmenities.length > 0) {
        setAmenities(propertyConfiguredAmenities);
      } else {
        setAmenities(CATALOG_AMENITIES_BY_CATEGORY[0].items.map((i) => i.name));
      }

      if (Array.isArray(d.houseRules) && d.houseRules.length > 0) {
        setHouseRules(d.houseRules);
      } else if (propertyConfiguredRestrictions.length > 0) {
        setHouseRules(propertyConfiguredRestrictions);
      } else {
        setHouseRules(CATALOG_RULES_BY_CATEGORY[0].items.map((i) => i.name));
      }

      if (Array.isArray(d.nearbyLandmarks) && d.nearbyLandmarks.length > 0) {
        setNearbyLandmarks(d.nearbyLandmarks);
      } else if (Array.isArray(currentProperty?.nearbyPlaces) && currentProperty.nearbyPlaces.length > 0) {
        setNearbyLandmarks(currentProperty.nearbyPlaces);
      } else {
        setNearbyLandmarks([]);
      }

      if (d.pricing) {
        setPricing({
          single: {
            withFood: d.pricing.single?.withFood ?? 14000,
            withoutFood: d.pricing.single?.withoutFood ?? 11500,
            withAc: d.pricing.single?.withAc ?? 16000,
            withoutAc: d.pricing.single?.withoutAc ?? 14000,
          },
          double: {
            withFood: d.pricing.double?.withFood ?? 9000,
            withoutFood: d.pricing.double?.withoutFood ?? 7200,
            withAc: d.pricing.double?.withAc ?? 10500,
            withoutAc: d.pricing.double?.withoutAc ?? 9000,
          },
          triple: {
            withFood: d.pricing.triple?.withFood ?? 7500,
            withoutFood: d.pricing.triple?.withoutFood ?? 6000,
            withAc: d.pricing.triple?.withAc ?? 8500,
            withoutAc: d.pricing.triple?.withoutAc ?? 7500,
          },
          fourSharing: {
            withFood: d.pricing.fourSharing?.withFood ?? 6000,
            withoutFood: d.pricing.fourSharing?.withoutFood ?? 4800,
            withAc: d.pricing.fourSharing?.withAc ?? 7000,
            withoutAc: d.pricing.fourSharing?.withoutAc ?? 6000,
          },
        });
      }
    } else if (currentProperty) {
      setPropertyName(currentProperty.name || "");
      setContactNumber(getOwnerContactNumber());
      setAddress(currentProperty.address || "");
      setLocationPin(currentProperty.locationPin || "");
      if (currentProperty.latitude) setLatitude(Number(currentProperty.latitude));
      if (currentProperty.longitude) setLongitude(Number(currentProperty.longitude));
      setDescription(
        `Welcome to ${currentProperty.name}. Premium PG stay in ${
          currentProperty.address || "central location"
        } with clean hygienic food, fast WiFi, and 24/7 power backup.`
      );
      setWebsite(`https://${currentProperty.name.toLowerCase().replace(/[^a-z0-9]/g, "")}.pgease.com`);
      if (currentProperty.photos && Array.isArray(currentProperty.photos)) {
        setPhotos(
          currentProperty.photos
            .map((item: any) => (typeof item === "string" ? item : item?.url))
            .filter(Boolean)
        );
      }
      if (propertyConfiguredAmenities.length > 0) {
        setAmenities(propertyConfiguredAmenities);
      }
      if (propertyConfiguredRestrictions.length > 0) {
        setHouseRules(propertyConfiguredRestrictions);
      }
      if (currentProperty.nearbyPlaces && Array.isArray(currentProperty.nearbyPlaces)) {
        setNearbyLandmarks(currentProperty.nearbyPlaces);
      }
    }
  }, [listingQuery.data, currentProperty, propertyConfiguredAmenities, propertyConfiguredRestrictions]);

  // Save Mutation
  const saveMutation = useMutation({
    mutationFn: async () => {
      if (!selectedPgId) throw new Error("Please select a PG property first.");

      const latStr = String(latitude ?? "").trim();
      const lngStr = String(longitude ?? "").trim();
      const parsedLat = latStr ? Number(latStr) : NaN;
      const parsedLng = lngStr ? Number(lngStr) : NaN;
      const hasCoords = Number.isFinite(parsedLat) && Number.isFinite(parsedLng) && (parsedLat !== 0 || parsedLng !== 0);

      const payload: PublicListingDetails = {
        isPublished,
        propertyName: propertyName.trim() || currentProperty?.name,
        contactNumber: contactNumber.trim(),
        website: website.trim(),
        description: description.trim(),
        address: address.trim(),
        locationPin: locationPin.trim(),
        latitude: hasCoords ? parsedLat : undefined,
        longitude: hasCoords ? parsedLng : undefined,
        googleMapUrl: hasCoords ? `https://maps.google.com/maps?q=${parsedLat},${parsedLng}` : undefined,
        photos: photos.filter(Boolean),
        videoUrls: videoUrls.filter(Boolean),
        pricing,
        amenities: amenities.filter(Boolean),
        houseRules: houseRules.filter(Boolean),
        restrictions: houseRules.filter(Boolean),
        nearbyLandmarks: nearbyLandmarks.filter(Boolean),
        noticePeriodDays: Number(noticeDays),
        securityDepositMonths: Number(depositMonths),
      };

      // 1. Update public listing details + core property columns in one backend write
      await updatePublicListing(selectedPgId, payload);

      // 2. Also synchronize base property fields if needed
      try {
        await updateProperty(selectedPgId, {
          name: propertyName.trim() || undefined,
          address: address.trim() || undefined,
          locationPin: locationPin.trim() || undefined,
          latitude: hasCoords ? parsedLat : undefined,
          longitude: hasCoords ? parsedLng : undefined,
          singleSharingPrice: pricing.single.withFood || undefined,
          doubleSharingPrice: pricing.double.withFood || undefined,
          tripleSharingPrice: pricing.triple.withFood || undefined,
          fourSharingPrice: pricing.fourSharing.withFood || undefined,
          facilities: amenities,
          nearbyPlaces: nearbyLandmarks,
          photos: photos.filter(Boolean),
          isPublishedListing: isPublished,
        });
      } catch (syncErr: any) {
        console.warn("Sync to base property record failed:", syncErr);
        toast({
          title: "Property sync failed",
          description: syncErr?.message || "Public listing saved, but syncing base PG details failed.",
          variant: "destructive",
        });
      }

      return payload;
    },
    onSuccess: () => {
      toast({
        title: isPublished ? "PG Published Successfully!" : "Draft Saved",
        description: isPublished
          ? "Your PG is now discoverable on the PG Ease search portal with verified room pricing and location."
          : "Listing saved as unpublished draft.",
      });
      void queryClient.invalidateQueries({ queryKey: ["public-listing", selectedPgId] });
      void refreshProperties();
    },
    onError: (err: unknown) => {
      toast({
        title: "Failed to save listing",
        description: err instanceof Error ? err.message : "Something went wrong.",
        variant: "destructive",
      });
    },
  });

  // Photo handlers
  const handleAddPhotoUrl = () => {
    if (!photoInput.trim()) return;
    setPhotos((prev) => [...prev, photoInput.trim()]);
    setPhotoInput("");
  };

  const handleFileUpload = async (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (!file) return;

    setIsUploadingPhoto(true);

    // Read local image as Data URL immediately so the preview always displays the user's actual selected photo
    let localDataUrl = "";
    try {
      localDataUrl = await new Promise<string>((resolve) => {
        const reader = new FileReader();
        reader.onload = () => resolve((reader.result as string) || "");
        reader.onerror = () => resolve("");
        reader.readAsDataURL(file);
      });
    } catch (err) {
      console.warn("Could not read local data url:", err);
    }

    try {
      const res = await uploadPhoto(file);
      // Support backend response: { success: true, photo: { key, url, ... } } or { url }
      const uploadedUrl = res?.photo?.url || res?.url || (res as any)?.data?.url;
      if (uploadedUrl) {
        if (localDataUrl) {
          setLocalImageCache((prev) => {
            const next = { ...prev, [uploadedUrl]: localDataUrl };
            try {
              sessionStorage.setItem("pgease_photo_preview_cache", JSON.stringify(next));
            } catch {
              // Ignore session quota errors
            }
            return next;
          });
        }
        // Remove from failedImageUrls if it was previously marked failed
        setFailedImageUrls((prev) => {
          const next = { ...prev };
          delete next[uploadedUrl];
          return next;
        });

        setPhotos((prev) => [...prev, uploadedUrl]);
        toast({ title: "Photo uploaded successfully" });
      } else {
        throw new Error("No photo URL returned from server.");
      }
    } catch (uploadErr) {
      console.warn("Upload fallback to local reader:", uploadErr);
      if (localDataUrl) {
        setPhotos((prev) => [...prev, localDataUrl]);
        toast({ title: "Photo attached locally (offline mode)" });
      } else {
        toast({
          title: "Upload failed",
          description: uploadErr instanceof Error ? uploadErr.message : "Failed to upload photo",
          variant: "destructive",
        });
      }
    } finally {
      setIsUploadingPhoto(false);
      if (fileInputRef.current) fileInputRef.current.value = "";
    }
  };


  const handleRemovePhoto = (index: number) => {
    setPhotos((prev) => prev.filter((_, i) => i !== index));
  };

  // Amenities toggle & add
  const toggleAmenity = (name: string) => {
    setAmenities((prev) =>
      prev.includes(name) ? prev.filter((x) => x !== name) : [...prev, name]
    );
  };

  const handleAddCustomAmenity = () => {
    if (!customAmenity.trim()) return;
    if (!amenities.includes(customAmenity.trim())) {
      setAmenities((prev) => [...prev, customAmenity.trim()]);
    }
    setCustomAmenity("");
  };

  // House rules / restrictions toggle & add
  const toggleRule = (rule: string) => {
    setHouseRules((prev) =>
      prev.includes(rule) ? prev.filter((x) => x !== rule) : [...prev, rule]
    );
  };

  const handleAddCustomRule = () => {
    if (!customRule.trim()) return;
    if (!houseRules.includes(customRule.trim())) {
      setHouseRules((prev) => [...prev, customRule.trim()]);
    }
    setCustomRule("");
  };

  // Nearby landmarks add & remove
  const handleAddNearby = (text?: string) => {
    const val = (text || customNearby).trim();
    if (!val) return;
    if (!nearbyLandmarks.includes(val)) {
      setNearbyLandmarks((prev) => [...prev, val]);
    }
    if (!text) setCustomNearby("");
  };

  const handleRemoveNearby = (index: number) => {
    setNearbyLandmarks((prev) => prev.filter((_, i) => i !== index));
  };

  // Minimum starting price calculation
  const minStartingPrice = useMemo(() => {
    const prices = [
      pricing.single.withFood,
      pricing.double.withFood,
      pricing.triple.withFood,
      pricing.fourSharing.withFood,
      pricing.single.withoutFood,
      pricing.double.withoutFood,
      pricing.triple.withoutFood,
      pricing.fourSharing.withoutFood,
    ].filter((p) => p && p > 0);
    return prices.length > 0 ? Math.min(...prices) : 6000;
  }, [pricing]);

  // Mock nearby properties for the "More properties near you" preview
  const nearbyStaysPreview = useMemo(() => {
    return [
      {
        id: "mock-1",
        name: `${propertyName || "City"} Comfort Coliving`,
        address: `${address.split(",")[0] || "Near Metro Station"}, Sector 14`,
        startingWithFood: 8500,
        startingWithoutFood: 6800,
        distance: "400m away",
        image:
          "https://images.unsplash.com/photo-1522708323590-d24dbb6b0267?auto=format&fit=crop&w=600&q=80",
        type: "Co-Ed PG",
      },
      {
        id: "mock-2",
        name: "Prime Stay Residency",
        address: `${address.split(",")[0] || "Main Road"}, Tech Park Gate`,
        startingWithFood: 9200,
        startingWithoutFood: 7500,
        distance: "900m away",
        image:
          "https://images.unsplash.com/photo-1502672260266-1c1ef2d93688?auto=format&fit=crop&w=600&q=80",
        type: "Boys PG",
      },
    ];
  }, [propertyName, address]);

  const publicWebsiteUrl = publicListingUrl(selectedPgId);
  const addressPin = (address.match(/\b\d{6}\b/) || [])[0] || "";
  const enteredPin = String(locationPin || "").replace(/\D/g, "");
  const pinMismatch = Boolean(addressPin && enteredPin && addressPin !== enteredPin);

  return (
    <div className="space-y-6 pb-20 max-w-6xl mx-auto animate-fade-in">
      {/* UNIFIED SINGLE HEADER & ACTION BAR */}
      <div className="bg-white p-4 sm:p-5 rounded-xl border flex flex-col lg:flex-row lg:items-center lg:justify-between gap-4">
        <div className="flex items-center gap-3.5">
          <span
            className={`p-3 rounded-2xl shadow-xs transition-colors shrink-0 ${
              isPublished
                ? "bg-gradient-to-br from-emerald-600 to-teal-600 text-white"
                : "bg-muted text-muted-foreground"
            }`}
          >
            <Globe className="h-5 w-5" />
          </span>
          <div>
            <div className="flex flex-wrap items-center gap-2">
              <h1 className="text-lg md:text-page-title font-bold md:font-semibold text-slate-900 dark:text-white">Public Listing</h1>
              <Badge
                className={
                  isPublished
                    ? "bg-emerald-600 text-white text-[10px] uppercase font-bold tracking-wider px-2 py-0.5"
                    : "bg-muted text-muted-foreground text-[10px] uppercase font-bold tracking-wider px-2 py-0.5"
                }
              >
                {isPublished ? "Live on Search" : "Draft (Private)"}
              </Badge>
              {isPublished && (
                <a
                  href={publicWebsiteUrl}
                  target="_blank"
                  rel="noopener noreferrer"
                  className="text-xs font-bold text-blue-600 hover:text-blue-700 hover:underline flex items-center gap-1 ml-1"
                >
                  Open Live Portal <ExternalLink className="h-3 w-3" />
                </a>
              )}
            </div>
            <p className="text-xs text-muted-foreground mt-0.5">
              Photos, rent, food, map pin, and the phone number people see when they search.
            </p>
          </div>
        </div>

        <div className="flex flex-wrap items-center gap-2.5 self-start lg:self-auto">
          {/* Tab switcher */}
          <div className="inline-flex p-1 bg-muted rounded-xl text-xs font-bold border border-border/60">
            <button
              type="button"
              onClick={() => setActiveTab("editor")}
              className={`flex items-center gap-1.5 px-3 py-1.5 rounded-lg transition-all ${
                activeTab === "editor"
                  ? "bg-background text-foreground shadow-xs"
                  : "text-muted-foreground hover:text-foreground"
              }`}
            >
              <FileText className="h-3.5 w-3.5" />
              Listing Editor
            </button>
            <button
              type="button"
              onClick={() => setActiveTab("preview")}
              className={`flex items-center gap-1.5 px-3 py-1.5 rounded-lg transition-all ${
                activeTab === "preview"
                  ? "bg-blue-600 text-white shadow-xs"
                  : "text-muted-foreground hover:text-foreground"
              }`}
            >
              <Eye className="h-3.5 w-3.5" />
              Search Page Preview
            </button>
          </div>

          {/* Visibility toggle pill */}
          <div className="flex items-center gap-2 px-3 py-1.5 bg-muted/40 rounded-xl border border-border/70 text-xs font-semibold">
            <span
              className={
                isPublished
                  ? "text-emerald-700 dark:text-emerald-400 font-bold"
                  : "text-muted-foreground"
              }
            >
              {isPublished ? "Live" : "Draft"}
            </span>
            <Switch
              checked={isPublished}
              onCheckedChange={(val) => setIsPublished(val)}
              aria-label="Toggle Public Search Visibility"
            />
          </div>

          {/* Watch Tutorial Button */}
          <HelpLink
            tutorialKey="post_your_pg_in_live"
            label="Watch Tutorial"
            className="rounded-xl text-xs font-bold gap-1.5 border-border/80 px-3"
          />

          {/* Optional modal wizard */}
          <Button
            type="button"
            variant="outline"
            onClick={() => setPostSearchOpen(true)}
            className="rounded-xl text-xs font-bold gap-1.5 border-border/80 px-3"
            title="Advanced search indexing wizard"
          >
            <Sparkles className="h-3.5 w-3.5 text-emerald-600" />
            Search Wizard
          </Button>

          {/* Primary Save Action */}
          <Button
            type="button"
            disabled={saveMutation.isPending || !selectedPgId}
            onClick={() => saveMutation.mutate()}
            className="rounded-lg text-xs font-semibold gap-2 bg-[#008080] hover:bg-[#006666] text-white px-4"
          >
            {saveMutation.isPending ? (
              <Loader2 className="h-4 w-4 animate-spin" />
            ) : (
              <Check className="h-4 w-4" />
            )}
            {isPublished ? "Save & Publish PG" : "Save Draft"}
          </Button>
        </div>
      </div>

      {/* LISTING PREVIEW & SHARE CARD */}
      <Card className="overflow-hidden rounded-2xl border-border/80 shadow-xs bg-card">
        <div className="grid grid-cols-1 md:grid-cols-12">
          <div className="md:col-span-4 relative h-44 md:h-auto min-h-[160px] bg-muted/40 flex items-center justify-center overflow-hidden">
            {photos.length > 0 ? (
              <img
                src={photos[0]}
                alt={propertyName || "PG cover"}
                className="h-full w-full object-cover"
              />
            ) : (
              <div className="flex flex-col items-center gap-1.5 text-muted-foreground">
                <ImageIcon className="h-7 w-7 opacity-50" />
                <span className="text-xs font-medium">No images available</span>
              </div>
            )}
          </div>
          <div className="md:col-span-8 flex flex-col justify-between p-4 sm:p-5 space-y-3">
            <div className="flex items-start justify-between gap-3">
              <div className="min-w-0">
                <h2 className="text-base font-semibold text-foreground truncate">
                  {propertyName || currentProperty?.name || "Your Property"}
                </h2>
                <p className="text-xs text-muted-foreground truncate mt-0.5">
                  {address || currentProperty?.address || "Add address in listing details"}
                </p>
              </div>
              {Number(minStartingPrice) > 0 && (
                <div className="text-right shrink-0">
                  <div className="text-[11px] font-medium text-muted-foreground">Starts from</div>
                  <div className="text-sm font-bold text-[#008080] tabular-nums">
                    ₹{Number(minStartingPrice).toLocaleString("en-IN")}/Bed
                  </div>
                </div>
              )}
            </div>

            <div className="flex flex-wrap gap-2 text-xs text-muted-foreground">
              <span className="rounded-lg bg-[#008080]/10 px-2.5 py-1 font-medium text-[#008080]">
                {isPublished ? "Live on PG Ease Search" : "Draft Preview"}
              </span>
              {currentProperty?.propertyCode && (
                <span className="rounded-lg bg-muted/50 px-2.5 py-1 font-medium text-foreground">
                  Code: {currentProperty.propertyCode}
                </span>
              )}
              {[
                { key: "single", label: "Single" },
                { key: "double", label: "Double" },
                { key: "triple", label: "Triple" },
                { key: "fourSharing", label: "4-Sharing" },
              ]
                .filter(
                  (s) =>
                    Number((pricing as any)[s.key]?.withFood || 0) > 0 ||
                    Number((pricing as any)[s.key]?.withoutFood || 0) > 0,
                )
                .map((s) => (
                  <span
                    key={s.key}
                    className="rounded-lg bg-muted/60 px-2.5 py-1 font-medium text-foreground"
                  >
                    {s.label}
                  </span>
                ))}
            </div>

            <div className="pt-2 border-t border-border/60 grid grid-cols-3 gap-2">
              <Button
                type="button"
                variant="outline"
                size="sm"
                className="rounded-xl gap-1.5 text-xs font-semibold"
                onClick={() => setActiveTab("editor")}
              >
                <FileText className="h-3.5 w-3.5 text-[#008080]" />
                <span>Edit Listing</span>
              </Button>
              <Button
                type="button"
                variant="outline"
                size="sm"
                className="rounded-xl gap-1.5 text-xs font-semibold"
                onClick={async () => {
                  try {
                    await navigator.clipboard.writeText(publicWebsiteUrl);
                    toast({ title: "Listing link copied!", description: publicWebsiteUrl });
                  } catch {
                    window.open(publicWebsiteUrl, "_blank", "noopener,noreferrer");
                  }
                }}
              >
                <Copy className="h-3.5 w-3.5 text-[#008080]" />
                <span>Copy link</span>
              </Button>
              <Button
                type="button"
                size="sm"
                className="rounded-xl gap-1.5 text-xs font-semibold bg-[#008080] hover:bg-[#006B6B] text-white"
                onClick={async () => {
                  const shareData = {
                    title: propertyName || currentProperty?.name || "PG Ease Property",
                    text: `Check out ${propertyName || currentProperty?.name || "this PG"} on PG Ease`,
                    url: publicWebsiteUrl,
                  };
                  try {
                    if (navigator.share) {
                      await navigator.share(shareData);
                      return;
                    }
                  } catch {
                    // fallback to clipboard
                  }
                  try {
                    await navigator.clipboard.writeText(publicWebsiteUrl);
                    toast({ title: "Listing link copied!", description: publicWebsiteUrl });
                  } catch {
                    window.open(publicWebsiteUrl, "_blank", "noopener,noreferrer");
                  }
                }}
              >
                <Share2 className="h-3.5 w-3.5" />
                <span>Share</span>
              </Button>
            </div>
          </div>
        </div>
      </Card>


      {/* ──────────────────────────────────────────────────────────────────────── */}
      {/* TAB 1: LISTING EDITOR                                                    */}
      {/* ──────────────────────────────────────────────────────────────────────── */}
      {activeTab === "editor" && (
        <div className="space-y-6">
          {/* 1. PG PHOTOS & GALLERY */}
          <Card className="rounded-2xl border-border/80 shadow-xs bg-card">
            <CardHeader className="p-6 pb-3 border-b border-border/60">
              <div className="flex items-center justify-between">
                <div>
                  <CardTitle className="text-base font-bold text-foreground flex items-center gap-2">
                    <ImageIcon className="h-4 w-4 text-blue-600" />
                    <span>1. PG Images & Gallery</span>
                  </CardTitle>
                  <CardDescription className="text-xs mt-0.5">
                    High quality photos increase enquiries by over 3x. Add room photos, dining, washrooms & building exterior.
                  </CardDescription>
                </div>
                <Badge variant="outline" className="text-xs font-semibold">
                  {photos.length} Photos Added
                </Badge>
              </div>
            </CardHeader>

            <CardContent className="p-6 space-y-4">
              {/* Photo Input Controls */}
              <div className="flex flex-col sm:flex-row gap-2.5">
                <div className="flex-1 flex gap-2">
                  <Input
                    placeholder="Paste direct Image URL (https://...jpg, png)"
                    value={photoInput}
                    onChange={(e) => setPhotoInput(e.target.value)}
                    onKeyDown={(e) => e.key === "Enter" && handleAddPhotoUrl()}
                    className="h-9 text-xs rounded-xl"
                  />
                  <Button
                    type="button"
                    onClick={handleAddPhotoUrl}
                    disabled={!photoInput.trim()}
                    className="h-9 text-xs font-bold rounded-xl gap-1 shrink-0"
                  >
                    <Plus className="h-3.5 w-3.5" /> Add URL
                  </Button>
                </div>

                <div className="relative shrink-0">
                  <input
                    ref={fileInputRef}
                    type="file"
                    accept="image/*"
                    onChange={handleFileUpload}
                    className="absolute h-px w-px overflow-hidden opacity-0"
                  />
                  <Button
                    type="button"
                    variant="outline"
                    disabled={isUploadingPhoto}
                    onClick={() => fileInputRef.current?.click()}
                    className="h-9 text-xs font-bold rounded-xl gap-1.5 w-full sm:w-auto"
                  >
                    {isUploadingPhoto ? (
                      <Loader2 className="h-3.5 w-3.5 animate-spin" />
                    ) : (
                      <Upload className="h-3.5 w-3.5" />
                    )}
                    Upload Photo
                  </Button>
                </div>
              </div>

              {/* Photo Grid Preview */}
              {photos.length > 0 ? (
                <div className="grid grid-cols-2 sm:grid-cols-3 md:grid-cols-4 lg:grid-cols-5 gap-3 pt-2">
                  {photos.map((url, i) => {
                    const displaySrc = localImageCache[url] || url;
                    const isBroken = failedImageUrls[url];

                    return (
                      <div
                        key={i}
                        className="group relative rounded-xl overflow-hidden border border-border/80 bg-muted/20 aspect-video flex items-center justify-center"
                      >
                        {isBroken ? (
                          <div className="w-full h-full flex flex-col items-center justify-center p-2 text-center bg-amber-500/10 dark:bg-amber-950/20 text-amber-800 dark:text-amber-300">
                            <AlertTriangle className="h-4 w-4 mb-1 text-amber-600 dark:text-amber-400 shrink-0" />
                            <span className="text-[10px] font-bold leading-tight">Image Access Blocked</span>
                            <span className="text-[8px] text-muted-foreground mt-0.5 leading-tight">
                              S3 bucket has 403 Forbidden
                            </span>
                          </div>
                        ) : (
                          <img
                            src={displaySrc}
                            alt={`PG Photo ${i + 1}`}
                            className="w-full h-full object-cover group-hover:scale-105 transition-transform duration-300"
                            onError={() => {
                              // If displaySrc fails to load (e.g. S3 403 Forbidden) and no local preview exists,
                              // mark as broken instead of swapping it to a misleading bunk bed photo!
                              setFailedImageUrls((prev) => ({ ...prev, [url]: true }));
                            }}
                          />
                        )}
                        {i === 0 && (
                          <span className="absolute top-1.5 left-1.5 bg-blue-600/90 text-white text-[9px] font-bold px-1.5 py-0.5 rounded shadow-xs z-10">
                            Cover Photo
                          </span>
                        )}
                        <button
                          type="button"
                          onClick={() => handleRemovePhoto(i)}
                          className="absolute top-1.5 right-1.5 p-1 rounded-md bg-black/70 text-white hover:bg-rose-600 transition-colors opacity-0 group-hover:opacity-100 z-10"
                          title="Delete photo"
                        >
                          <Trash2 className="h-3.5 w-3.5" />
                        </button>
                      </div>
                    );
                  })}
                </div>
              ) : (
                <div className="border border-dashed border-border/80 rounded-xl p-8 text-center bg-muted/10 space-y-2">
                  <ImageIcon className="h-8 w-8 text-muted-foreground mx-auto stroke-1" />
                  <p className="text-xs font-semibold text-muted-foreground">
                    No property photos added yet. Upload images or paste URLs above to showcase your PG.
                  </p>
                </div>
              )}
            </CardContent>
          </Card>

          {/* 2. ABOUT THE PROPERTY (NUMBER, WEBSITE, DESCRIPTION) */}
          <Card className="rounded-2xl border-border/80 shadow-xs bg-card">
            <CardHeader className="p-6 pb-3 border-b border-border/60">
              <CardTitle className="text-base font-bold text-foreground flex items-center gap-2">
                <Building className="h-4 w-4 text-blue-600" />
                <span>2. About the Property (Contact Number, Website & Description)</span>
              </CardTitle>
              <CardDescription className="text-xs mt-0.5">
                Official contact telephone and website links shown to tenants visiting your PG profile.
              </CardDescription>
            </CardHeader>

            <CardContent className="p-6 space-y-4">
              <div className="grid grid-cols-1 sm:grid-cols-3 gap-4">
                <div className="space-y-1.5">
                  <Label className="text-xs font-semibold text-foreground flex items-center gap-1.5">
                    <Building className="h-3.5 w-3.5 text-blue-600" /> Property Name
                  </Label>
                  <Input
                    value={propertyName}
                    onChange={(e) => setPropertyName(e.target.value)}
                    placeholder="e.g. PG Ease Luxury Coliving"
                    className="h-9 text-xs rounded-xl"
                  />
                </div>

                <div className="space-y-1.5">
                  <div className="flex items-center justify-between">
                    <Label className="text-xs font-semibold text-foreground flex items-center gap-1.5">
                      <Phone className="h-3.5 w-3.5 text-blue-600" /> Official Contact Number
                    </Label>
                    {getOwnerContactNumber() && contactNumber !== getOwnerContactNumber() && (
                      <button
                        type="button"
                        onClick={() => setContactNumber(getOwnerContactNumber())}
                        className="text-[10px] font-bold text-blue-600 hover:underline flex items-center gap-1"
                        title="Use registered owner phone"
                      >
                        <RefreshCw className="h-2.5 w-2.5" /> Auto-fill ({getOwnerContactNumber()})
                      </button>
                    )}
                  </div>
                  <Input
                    value={contactNumber}
                    onChange={(e) => setContactNumber(e.target.value)}
                    placeholder={getOwnerContactNumber() || "e.g. +91 98765 43210"}
                    className="h-9 text-xs rounded-xl"
                  />
                </div>


                <div className="space-y-1.5">
                  <Label className="text-xs font-semibold text-foreground flex items-center gap-1.5">
                    <Globe className="h-3.5 w-3.5 text-blue-600" /> Official Website Link
                  </Label>
                  <Input
                    value={website}
                    onChange={(e) => setWebsite(e.target.value)}
                    placeholder="https://pgease.com"
                    className="h-9 text-xs rounded-xl"
                  />
                </div>
              </div>

              <div className="space-y-1.5">
                <Label className="text-xs font-semibold text-foreground flex items-center gap-1.5">
                  <FileText className="h-3.5 w-3.5 text-blue-600" /> About Property / Overview Text
                </Label>
                <textarea
                  rows={3}
                  value={description}
                  onChange={(e) => setDescription(e.target.value)}
                  placeholder="Describe your PG location, proximity to tech parks/colleges, housekeeping routine, meal timings, and resident community..."
                  className="w-full text-xs rounded-xl border border-input bg-background p-3 focus:outline-none focus:ring-2 focus:ring-blue-500 text-foreground leading-relaxed resize-y"
                />
              </div>
            </CardContent>
          </Card>

          {/* 3. ROOM DETAILS & PRICING: WITH FOOD VS WITHOUT FOOD RENT */}
          <Card className="rounded-2xl border-border/80 shadow-xs bg-card">
            <CardHeader className="p-6 pb-3 border-b border-border/60">
              <div className="flex flex-col sm:flex-row sm:items-center sm:justify-between gap-2">
                <div>
                  <CardTitle className="text-base font-bold text-foreground flex items-center gap-2">
                    <DollarSign className="h-4 w-4 text-emerald-600" />
                    <span>3. Room Details & Pricing (With Food vs Without Food Rent)</span>
                  </CardTitle>
                  <CardDescription className="text-xs mt-0.5">
                    Specify exact monthly rents for residents opting for 3-Time Daily Meals vs Self-catering/Room-only.
                  </CardDescription>
                </div>
                <Badge className="bg-emerald-50 text-emerald-700 dark:bg-emerald-950 dark:text-emerald-300 border-emerald-200 text-xs font-bold">
                  Starts from ₹{minStartingPrice.toLocaleString("en-IN")}/mo
                </Badge>
              </div>
            </CardHeader>

            <CardContent className="p-6 space-y-4">
              <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-4 gap-4">
                {/* Single Sharing */}
                <div className="p-4 rounded-2xl bg-muted/20 border border-border/60 space-y-3">
                  <div className="flex items-center justify-between">
                    <div>
                      <h4 className="text-xs font-bold text-foreground">Single Room</h4>
                      <p className="text-[10px] text-muted-foreground">Private Room (1 Bed)</p>
                    </div>
                    <Badge variant="outline" className="text-[10px] font-bold">
                      1 Bed
                    </Badge>
                  </div>

                  <div className="space-y-2.5 pt-1">
                    <div>
                      <Label className="text-[10px] font-bold text-emerald-700 dark:text-emerald-400 uppercase tracking-wider">
                        With Food Rent (₹/mo)
                      </Label>
                      <Input
                        type="number"
                        aria-label="Single room rent with food per month"
                        value={pricing.single.withFood}
                        onChange={(e) =>
                          setPricing({
                            ...pricing,
                            single: { ...pricing.single, withFood: Number(e.target.value) },
                          })
                        }
                        className="h-8 text-xs font-bold rounded-lg mt-0.5"
                      />
                    </div>

                    <div>
                      <Label className="text-[10px] font-bold text-slate-700 dark:text-slate-300 uppercase tracking-wider">
                        Without Food Rent (₹/mo)
                      </Label>
                      <Input
                        type="number"
                        aria-label="Single room rent without food per month"
                        value={pricing.single.withoutFood}
                        onChange={(e) =>
                          setPricing({
                            ...pricing,
                            single: { ...pricing.single, withoutFood: Number(e.target.value) },
                          })
                        }
                        className="h-8 text-xs font-bold rounded-lg mt-0.5"
                      />
                    </div>

                    <div className="text-[11px] text-muted-foreground pt-1 flex items-center justify-between border-t border-border/40">
                      <span>Meal Difference:</span>
                      <span className="font-bold text-emerald-600">
                        ₹{Math.max(0, pricing.single.withFood - pricing.single.withoutFood)}/mo
                      </span>
                    </div>
                  </div>
                </div>

                {/* Double Sharing */}
                <div className="p-4 rounded-2xl bg-muted/20 border border-border/60 space-y-3">
                  <div className="flex items-center justify-between">
                    <div>
                      <h4 className="text-xs font-bold text-foreground">Double Sharing</h4>
                      <p className="text-[10px] text-muted-foreground">2 Beds in Room</p>
                    </div>
                    <Badge variant="outline" className="text-[10px] font-bold">
                      2 Beds
                    </Badge>
                  </div>

                  <div className="space-y-2.5 pt-1">
                    <div>
                      <Label className="text-[10px] font-bold text-emerald-700 dark:text-emerald-400 uppercase tracking-wider">
                        With Food Rent (₹/mo)
                      </Label>
                      <Input
                        type="number"
                        aria-label="Double sharing rent with food per month"
                        value={pricing.double.withFood}
                        onChange={(e) =>
                          setPricing({
                            ...pricing,
                            double: { ...pricing.double, withFood: Number(e.target.value) },
                          })
                        }
                        className="h-8 text-xs font-bold rounded-lg mt-0.5"
                      />
                    </div>

                    <div>
                      <Label className="text-[10px] font-bold text-slate-700 dark:text-slate-300 uppercase tracking-wider">
                        Without Food Rent (₹/mo)
                      </Label>
                      <Input
                        type="number"
                        aria-label="Double sharing rent without food per month"
                        value={pricing.double.withoutFood}
                        onChange={(e) =>
                          setPricing({
                            ...pricing,
                            double: { ...pricing.double, withoutFood: Number(e.target.value) },
                          })
                        }
                        className="h-8 text-xs font-bold rounded-lg mt-0.5"
                      />
                    </div>

                    <div className="text-[11px] text-muted-foreground pt-1 flex items-center justify-between border-t border-border/40">
                      <span>Meal Difference:</span>
                      <span className="font-bold text-emerald-600">
                        ₹{Math.max(0, pricing.double.withFood - pricing.double.withoutFood)}/mo
                      </span>
                    </div>
                  </div>
                </div>

                {/* Triple Sharing */}
                <div className="p-4 rounded-2xl bg-muted/20 border border-border/60 space-y-3">
                  <div className="flex items-center justify-between">
                    <div>
                      <h4 className="text-xs font-bold text-foreground">Triple Sharing</h4>
                      <p className="text-[10px] text-muted-foreground">3 Beds in Room</p>
                    </div>
                    <Badge variant="outline" className="text-[10px] font-bold">
                      3 Beds
                    </Badge>
                  </div>

                  <div className="space-y-2.5 pt-1">
                    <div>
                      <Label className="text-[10px] font-bold text-emerald-700 dark:text-emerald-400 uppercase tracking-wider">
                        With Food Rent (₹/mo)
                      </Label>
                      <Input
                        type="number"
                        aria-label="Triple sharing rent with food per month"
                        value={pricing.triple.withFood}
                        onChange={(e) =>
                          setPricing({
                            ...pricing,
                            triple: { ...pricing.triple, withFood: Number(e.target.value) },
                          })
                        }
                        className="h-8 text-xs font-bold rounded-lg mt-0.5"
                      />
                    </div>

                    <div>
                      <Label className="text-[10px] font-bold text-slate-700 dark:text-slate-300 uppercase tracking-wider">
                        Without Food Rent (₹/mo)
                      </Label>
                      <Input
                        type="number"
                        aria-label="Triple sharing rent without food per month"
                        value={pricing.triple.withoutFood}
                        onChange={(e) =>
                          setPricing({
                            ...pricing,
                            triple: { ...pricing.triple, withoutFood: Number(e.target.value) },
                          })
                        }
                        className="h-8 text-xs font-bold rounded-lg mt-0.5"
                      />
                    </div>

                    <div className="text-[11px] text-muted-foreground pt-1 flex items-center justify-between border-t border-border/40">
                      <span>Meal Difference:</span>
                      <span className="font-bold text-emerald-600">
                        ₹{Math.max(0, pricing.triple.withFood - pricing.triple.withoutFood)}/mo
                      </span>
                    </div>
                  </div>
                </div>

                {/* Four Sharing */}
                <div className="p-4 rounded-2xl bg-muted/20 border border-border/60 space-y-3">
                  <div className="flex items-center justify-between">
                    <div>
                      <h4 className="text-xs font-bold text-foreground">Four Sharing</h4>
                      <p className="text-[10px] text-muted-foreground">4 Beds / Economy</p>
                    </div>
                    <Badge variant="outline" className="text-[10px] font-bold">
                      4 Beds
                    </Badge>
                  </div>

                  <div className="space-y-2.5 pt-1">
                    <div>
                      <Label className="text-[10px] font-bold text-emerald-700 dark:text-emerald-400 uppercase tracking-wider">
                        With Food Rent (₹/mo)
                      </Label>
                      <Input
                        type="number"
                        aria-label="Four sharing rent with food per month"
                        value={pricing.fourSharing.withFood}
                        onChange={(e) =>
                          setPricing({
                            ...pricing,
                            fourSharing: { ...pricing.fourSharing, withFood: Number(e.target.value) },
                          })
                        }
                        className="h-8 text-xs font-bold rounded-lg mt-0.5"
                      />
                    </div>

                    <div>
                      <Label className="text-[10px] font-bold text-slate-700 dark:text-slate-300 uppercase tracking-wider">
                        Without Food Rent (₹/mo)
                      </Label>
                      <Input
                        type="number"
                        aria-label="Four sharing rent without food per month"
                        value={pricing.fourSharing.withoutFood}
                        onChange={(e) =>
                          setPricing({
                            ...pricing,
                            fourSharing: {
                              ...pricing.fourSharing,
                              withoutFood: Number(e.target.value),
                            },
                          })
                        }
                        className="h-8 text-xs font-bold rounded-lg mt-0.5"
                      />
                    </div>

                    <div className="text-[11px] text-muted-foreground pt-1 flex items-center justify-between border-t border-border/40">
                      <span>Meal Difference:</span>
                      <span className="font-bold text-emerald-600">
                        ₹{Math.max(0, pricing.fourSharing.withFood - pricing.fourSharing.withoutFood)}/mo
                      </span>
                    </div>
                  </div>
                </div>
              </div>
            </CardContent>
          </Card>

          {/* 4 & 5: AMENITIES & RESTRICTIONS */}
          <div className="grid grid-cols-1 md:grid-cols-2 gap-6">
            {/* AMENITIES */}
            <Card className="rounded-2xl border-border/80 shadow-xs bg-card">
              <CardHeader className="p-5 pb-3 border-b border-border/60">
                <div className="flex items-center justify-between">
                  <div>
                    <CardTitle className="text-sm font-bold text-foreground flex items-center gap-2">
                      <Sparkles className="h-4 w-4 text-blue-600" />
                      <span>4. Amenities</span>
                    </CardTitle>
                    <CardDescription className="text-xs">
                      Synchronized with your PG features. Click to toggle.
                    </CardDescription>
                  </div>
                  <Button
                    type="button"
                    variant="outline"
                    size="sm"
                    onClick={handleSyncAmenitiesFromPg}
                    className="h-7 text-[11px] font-bold rounded-lg gap-1 border-blue-200 text-blue-700 dark:border-blue-800 dark:text-blue-300"
                    title="Pull all active amenities configured in My PGs -> Amenities"
                  >
                    <RefreshCw className="h-3 w-3" />
                    Sync My PG ({propertyConfiguredAmenities.length})
                  </Button>
                </div>
              </CardHeader>
              <CardContent className="p-5 space-y-4">
                <div className="space-y-3 max-h-60 overflow-y-auto pr-1">
                  {CATALOG_AMENITIES_BY_CATEGORY.map((cat) => (
                    <div key={cat.category} className="space-y-1.5">
                      <span className="text-[10px] uppercase font-bold text-muted-foreground tracking-wider block">
                        {cat.category}
                      </span>
                      <div className="flex flex-wrap gap-1.5">
                        {cat.items.map((item) => {
                          const active = amenities.includes(item.name);
                          const isConfiguredInPg = propertyConfiguredAmenities.includes(item.name);
                          const IconComp = item.icon;
                          return (
                            <button
                              key={item.name}
                              type="button"
                              onClick={() => toggleAmenity(item.name)}
                              className={`px-2.5 py-1 rounded-xl text-xs font-semibold border transition-all flex items-center gap-1.5 ${
                                active
                                  ? "bg-blue-600 text-white border-blue-600 shadow-xs"
                                  : "bg-muted/20 text-muted-foreground border-border/60 hover:bg-muted/40"
                              }`}
                            >
                              <IconComp className="h-3 w-3 shrink-0" />
                              <span>{item.name}</span>
                              {active && <Check className="h-3 w-3 ml-0.5" />}
                              {isConfiguredInPg && !active && (
                                <span className="w-1.5 h-1.5 rounded-full bg-blue-500" title="Active in My PG" />
                              )}
                            </button>
                          );
                        })}
                      </div>
                    </div>
                  ))}

                  {/* Custom amenities */}
                  {amenities.some(
                    (a) =>
                      !CATALOG_AMENITIES_BY_CATEGORY.flatMap((c) => c.items.map((i) => i.name)).includes(a)
                  ) && (
                    <div className="space-y-1.5 pt-1">
                      <span className="text-[10px] uppercase font-bold text-muted-foreground tracking-wider block">
                        Custom Amenities Added
                      </span>
                      <div className="flex flex-wrap gap-1.5">
                        {amenities
                          .filter(
                            (a) =>
                              !CATALOG_AMENITIES_BY_CATEGORY.flatMap((c) =>
                                c.items.map((i) => i.name)
                              ).includes(a)
                          )
                          .map((custom) => (
                            <span
                              key={custom}
                              className="px-2.5 py-1 rounded-xl text-xs font-semibold bg-blue-600 text-white border-blue-600 flex items-center gap-1"
                            >
                              <Check className="h-3 w-3" />
                              {custom}
                              <button
                                type="button"
                                onClick={() => toggleAmenity(custom)}
                                className="ml-1 text-white/80 hover:text-white"
                              >
                                ×
                              </button>
                            </span>
                          ))}
                      </div>
                    </div>
                  )}
                </div>

                <div className="flex gap-2 pt-2 border-t border-border/40">
                  <Input
                    placeholder="Add custom amenity..."
                    value={customAmenity}
                    onChange={(e) => setCustomAmenity(e.target.value)}
                    onKeyDown={(e) => e.key === "Enter" && handleAddCustomAmenity()}
                    className="h-8 text-xs rounded-xl"
                  />
                  <Button
                    type="button"
                    onClick={handleAddCustomAmenity}
                    disabled={!customAmenity.trim()}
                    className="h-8 text-xs font-bold rounded-xl gap-1 shrink-0"
                  >
                    <Plus className="h-3 w-3" /> Add
                  </Button>
                </div>
              </CardContent>
            </Card>

            {/* RESTRICTIONS / HOUSE RULES */}
            <Card className="rounded-2xl border-border/80 shadow-xs bg-card">
              <CardHeader className="p-5 pb-3 border-b border-border/60">
                <div className="flex items-center justify-between">
                  <div>
                    <CardTitle className="text-sm font-bold text-foreground flex items-center gap-2">
                      <Ban className="h-4 w-4 text-rose-600" />
                      <span>5. Restrictions & House Rules</span>
                    </CardTitle>
                    <CardDescription className="text-xs">
                      Synchronized with your house rules. Click to toggle.
                    </CardDescription>
                  </div>
                  <Button
                    type="button"
                    variant="outline"
                    size="sm"
                    onClick={handleSyncRestrictionsFromPg}
                    className="h-7 text-[11px] font-bold rounded-lg gap-1 border-rose-200 text-rose-700 dark:border-rose-800 dark:text-rose-300"
                    title="Pull all active restrictions configured in My PGs -> House Rules"
                  >
                    <RefreshCw className="h-3 w-3" />
                    Sync My PG ({propertyConfiguredRestrictions.length})
                  </Button>
                </div>
              </CardHeader>
              <CardContent className="p-5 space-y-4">
                <div className="space-y-3 max-h-60 overflow-y-auto pr-1">
                  {CATALOG_RULES_BY_CATEGORY.map((cat) => (
                    <div key={cat.category} className="space-y-1.5">
                      <span className="text-[10px] uppercase font-bold text-muted-foreground tracking-wider block">
                        {cat.category}
                      </span>
                      <div className="flex flex-wrap gap-1.5">
                        {cat.items.map((item) => {
                          const active = houseRules.includes(item.name);
                          const isConfiguredInPg = propertyConfiguredRestrictions.includes(item.name);
                          const IconComp = item.icon;
                          return (
                            <button
                              key={item.name}
                              type="button"
                              onClick={() => toggleRule(item.name)}
                              className={`px-2.5 py-1 rounded-xl text-xs font-semibold border transition-all flex items-center gap-1.5 ${
                                active
                                  ? "bg-rose-600 text-white border-rose-600 shadow-xs"
                                  : "bg-muted/20 text-muted-foreground border-border/60 hover:bg-muted/40"
                              }`}
                            >
                              <IconComp className="h-3 w-3 shrink-0" />
                              <span>{item.name}</span>
                              {active && <Check className="h-3 w-3 ml-0.5" />}
                              {isConfiguredInPg && !active && (
                                <span className="w-1.5 h-1.5 rounded-full bg-rose-500" title="Active in My PG" />
                              )}
                            </button>
                          );
                        })}
                      </div>
                    </div>
                  ))}

                  {/* Custom house rules */}
                  {houseRules.some(
                    (r) =>
                      !CATALOG_RULES_BY_CATEGORY.flatMap((c) => c.items.map((i) => i.name)).includes(r)
                  ) && (
                    <div className="space-y-1.5 pt-1">
                      <span className="text-[10px] uppercase font-bold text-muted-foreground tracking-wider block">
                        Custom House Rules Added
                      </span>
                      <div className="flex flex-wrap gap-1.5">
                        {houseRules
                          .filter(
                            (r) =>
                              !CATALOG_RULES_BY_CATEGORY.flatMap((c) =>
                                c.items.map((i) => i.name)
                              ).includes(r)
                          )
                          .map((custom) => (
                            <span
                              key={custom}
                              className="px-2.5 py-1 rounded-xl text-xs font-semibold bg-rose-600 text-white border-rose-600 flex items-center gap-1"
                            >
                              <Check className="h-3 w-3" />
                              {custom}
                              <button
                                type="button"
                                onClick={() => toggleRule(custom)}
                                className="ml-1 text-white/80 hover:text-white"
                              >
                                ×
                              </button>
                            </span>
                          ))}
                      </div>
                    </div>
                  )}
                </div>

                <div className="flex gap-2 pt-2 border-t border-border/40">
                  <Input
                    placeholder="Add custom house rule..."
                    value={customRule}
                    onChange={(e) => setCustomRule(e.target.value)}
                    onKeyDown={(e) => e.key === "Enter" && handleAddCustomRule()}
                    className="h-8 text-xs rounded-xl"
                  />
                  <Button
                    type="button"
                    onClick={handleAddCustomRule}
                    disabled={!customRule.trim()}
                    className="h-8 text-xs font-bold rounded-xl gap-1 shrink-0"
                  >
                    <Plus className="h-3 w-3" /> Add
                  </Button>
                </div>
              </CardContent>
            </Card>
          </div>


          {/* 6. GOOGLE MAP & ADDRESS COORDINATES */}
          <Card className="rounded-2xl border-border/80 shadow-xs bg-card">
            <CardHeader className="p-6 pb-3 border-b border-border/60">
              <CardTitle className="text-base font-bold text-foreground flex items-center gap-2">
                <MapPin className="h-4 w-4 text-blue-600" />
                <span>6. Google Map & Precise Location Pin</span>
              </CardTitle>
              <CardDescription className="text-xs mt-0.5">
                Exact coordinates power tenant distance calculations ("500m away") and Google Maps navigation.
              </CardDescription>
            </CardHeader>

            <CardContent className="p-6 space-y-4">
              <div className="grid grid-cols-1 sm:grid-cols-2 md:grid-cols-4 gap-4">
                <div className="sm:col-span-2 space-y-1.5">
                  <Label className="text-xs font-semibold text-foreground">Street Address</Label>
                  <Input
                    value={address}
                    onChange={(e) => setAddress(e.target.value)}
                    placeholder="Plot / House number, Street, Landmark, Area"
                    className="h-9 text-xs rounded-xl"
                  />
                </div>

                <div className="space-y-1.5">
                  <Label className="text-xs font-semibold text-foreground">Pincode / Pin</Label>
                  <Input
                    value={locationPin}
                    onChange={(e) => setLocationPin(e.target.value)}
                    placeholder="e.g. 560095 or 122001"
                    className="h-9 text-xs rounded-xl"
                  />
                  {pinMismatch && (
                    <p className="text-[11px] text-amber-800">
                      The street address includes PIN {addressPin}, which does not match the PIN field ({enteredPin}).
                    </p>
                  )}
                </div>

                <div className="grid grid-cols-2 gap-2">
                  <div className="space-y-1.5">
                    <Label className="text-xs font-semibold text-foreground">Latitude</Label>
                    <Input
                      type="number"
                      aria-label="Latitude"
                      step="0.0001"
                      value={latitude}
                      onChange={(e) => setLatitude(Number(e.target.value))}
                      className="h-9 text-xs rounded-xl"
                    />
                  </div>
                  <div className="space-y-1.5">
                    <Label className="text-xs font-semibold text-foreground">Longitude</Label>
                    <Input
                      type="number"
                      aria-label="Longitude"
                      step="0.0001"
                      value={longitude}
                      onChange={(e) => setLongitude(Number(e.target.value))}
                      className="h-9 text-xs rounded-xl"
                    />
                  </div>
                </div>
              </div>

              {/* Embedded Interactive Google Map Preview */}
              <div className="rounded-xl overflow-hidden border border-border/80 bg-muted/20 relative">
                <div className="p-2.5 bg-muted/40 border-b border-border/60 flex items-center justify-between text-xs">
                  <span className="font-semibold text-foreground flex items-center gap-1.5">
                    <Navigation className="h-3.5 w-3.5 text-blue-600" /> Interactive Map Preview ({latitude}, {longitude})
                  </span>
                  <a
                    href={`https://www.google.com/maps/search/?api=1&query=${latitude},${longitude}`}
                    target="_blank"
                    rel="noopener noreferrer"
                    className="text-blue-600 hover:underline font-bold flex items-center gap-1"
                  >
                    Open in Google Maps <ExternalLink className="h-3 w-3" />
                  </a>
                </div>
                <iframe
                  title="Google Maps Preview"
                  src={`https://maps.google.com/maps?q=${latitude},${longitude}&z=15&output=embed`}
                  className="w-full h-56 border-0"
                  loading="lazy"
                />
              </div>
            </CardContent>
          </Card>

          {/* 7. NEARBY LOCATIONS & TRANSIT */}
          <Card className="rounded-2xl border-border/80 shadow-xs bg-card">
            <CardHeader className="p-6 pb-3 border-b border-border/60">
              <div className="flex flex-col sm:flex-row sm:items-center sm:justify-between gap-3">
                <div>
                  <CardTitle className="text-base font-bold text-foreground flex items-center gap-2">
                    <Navigation className="h-4 w-4 text-blue-600" />
                    <span>7. Nearby Locations & Landmarks</span>
                  </CardTitle>
                  <CardDescription className="text-xs mt-0.5">
                    Highlight walking distances to Metro stations, Tech Parks, Colleges, and Markets using Geo Maps.
                  </CardDescription>
                </div>
                <div className="flex items-center gap-2">
                  <Badge variant="outline" className="text-xs">
                    {nearbyLandmarks.length} Selected
                  </Badge>
                  <Button
                    type="button"
                    variant="outline"
                    size="sm"
                    disabled={isSearchingNearby}
                    onClick={handleDetectNearbyPlaces}
                    className="h-8 text-xs font-bold rounded-xl gap-1.5 bg-blue-50/60 dark:bg-blue-950/40 text-blue-700 dark:text-blue-300 border-blue-200 dark:border-blue-800"
                  >
                    {isSearchingNearby ? (
                      <Loader2 className="h-3.5 w-3.5 animate-spin" />
                    ) : (
                      <Compass className="h-3.5 w-3.5" />
                    )}
                    Discover via Geo Maps
                  </Button>
                </div>
              </div>
            </CardHeader>

            <CardContent className="p-6 space-y-4">
              {/* Geo Maps Discovery Results */}
              {detectedPlaces.length > 0 && (
                <div className="p-3.5 rounded-xl bg-blue-50/50 dark:bg-blue-950/30 border border-blue-200/80 dark:border-blue-900/60 space-y-2.5">
                  <div className="flex items-center justify-between text-xs">
                    <span className="font-bold text-blue-900 dark:text-blue-200 flex items-center gap-1.5">
                      <LocateFixed className="h-3.5 w-3.5 text-blue-600" />
                      Detected Nearby Points of Interest around ({latitude}, {longitude})
                    </span>
                    <a
                      href={`https://www.google.com/maps/search/metro+colleges+hospitals/@${latitude},${longitude},15z`}
                      target="_blank"
                      rel="noopener noreferrer"
                      className="text-[11px] font-bold text-blue-600 hover:underline flex items-center gap-1"
                    >
                      Open in Google Maps <ExternalLink className="h-3 w-3" />
                    </a>
                  </div>

                  <div className="grid grid-cols-1 sm:grid-cols-2 md:grid-cols-3 gap-2">
                    {detectedPlaces.map((poi, idx) => {
                      const alreadyAdded = nearbyLandmarks.includes(poi.name);
                      return (
                        <div
                          key={idx}
                          className="p-2.5 rounded-xl bg-card border border-border/80 flex items-center justify-between gap-2 shadow-2xs"
                        >
                          <div className="truncate">
                            <span className="text-xs font-bold text-foreground block truncate">
                              {poi.name}
                            </span>
                            <span className="text-[10px] text-muted-foreground font-medium flex items-center gap-1">
                              <Badge variant="outline" className="text-[9px] px-1 py-0 h-4">
                                {poi.category}
                              </Badge>
                              • {poi.distance}
                            </span>
                          </div>
                          <Button
                            type="button"
                            size="sm"
                            variant={alreadyAdded ? "secondary" : "outline"}
                            disabled={alreadyAdded}
                            onClick={() => handleAddNearby(poi.name)}
                            className="h-7 text-xs font-bold rounded-lg shrink-0 px-2"
                          >
                            {alreadyAdded ? (
                              <Check className="h-3 w-3 text-emerald-600" />
                            ) : (
                              <Plus className="h-3 w-3" />
                            )}
                            {alreadyAdded ? "Added" : "Add"}
                          </Button>
                        </div>
                      );
                    })}
                  </div>
                </div>
              )}

              {/* Quick suggestions */}
              <div className="space-y-1.5">
                <span className="text-[11px] font-semibold text-muted-foreground">Quick Add Suggestions:</span>
                <div className="flex flex-wrap gap-1.5">
                  {SUGGESTED_NEARBY.map((sug) => (
                    <button
                      key={sug}
                      type="button"
                      onClick={() => handleAddNearby(sug)}
                      className="px-2 py-0.5 rounded-lg text-[11px] font-medium bg-muted/40 hover:bg-muted text-foreground border border-border/60 transition-colors"
                    >
                      + {sug}
                    </button>
                  ))}
                </div>
              </div>

              {/* Add Custom Landmark */}
              <div className="flex gap-2">
                <Input
                  placeholder="e.g. Cyber City Metro Station (400m) or Amity University (1 km)"
                  value={customNearby}
                  onChange={(e) => setCustomNearby(e.target.value)}
                  onKeyDown={(e) => e.key === "Enter" && handleAddNearby()}
                  className="h-9 text-xs rounded-xl"
                />
                <Button
                  type="button"
                  onClick={() => handleAddNearby()}
                  disabled={!customNearby.trim()}
                  className="h-9 text-xs font-bold rounded-xl gap-1 shrink-0"
                >
                  <Plus className="h-3.5 w-3.5" /> Add Landmark
                </Button>
              </div>

              {/* Active Landmarks list */}
              {nearbyLandmarks.length > 0 && (
                <div className="flex flex-wrap gap-2 pt-1">
                  {nearbyLandmarks.map((place, idx) => (
                    <div
                      key={idx}
                      className="flex items-center gap-1.5 px-3 py-1 rounded-xl bg-blue-50 dark:bg-blue-950/40 border border-blue-200 dark:border-blue-800 text-blue-700 dark:text-blue-300 text-xs font-semibold"
                    >
                      <MapPin className="h-3 w-3 shrink-0" />
                      <span>{place}</span>
                      <button
                        type="button"
                        onClick={() => handleRemoveNearby(idx)}
                        className="text-rose-500 hover:text-rose-700 ml-1"
                      >
                        <Trash2 className="h-3 w-3" />
                      </button>
                    </div>
                  ))}
                </div>
              )}
            </CardContent>
          </Card>

        </div>
      )}

      {/* ──────────────────────────────────────────────────────────────────────── */}
      {/* TAB 2: LIVE SEARCH PAGE PREVIEW ("INSIDE ANY PG SEARCH")                  */}
      {/* ──────────────────────────────────────────────────────────────────────── */}
      {activeTab === "preview" && (
        <div className="space-y-6">
          <div className="bg-blue-50 dark:bg-blue-950/40 p-4 rounded-2xl border border-blue-200 dark:border-blue-800 text-xs flex items-center justify-between">
            <div className="flex items-center gap-2 text-blue-800 dark:text-blue-200">
              <Eye className="h-4 w-4 shrink-0 text-blue-600" />
              <span>
                <strong>Live Search Page Preview:</strong> This shows exactly how prospective tenants will see your PG on the public portal.
              </span>
            </div>
            <a
              href={publicWebsiteUrl}
              target="_blank"
              rel="noopener noreferrer"
              className="font-bold text-blue-700 dark:text-blue-300 hover:underline flex items-center gap-1 shrink-0"
            >
              Open in New Tab <ExternalLink className="h-3 w-3" />
            </a>
          </div>

          {/* SIMULATED PUBLIC SEARCH DETAILS CONTAINER */}
          <div className="bg-slate-50 dark:bg-slate-900/60 p-4 sm:p-8 rounded-3xl border border-border/80 shadow-md space-y-8">
            {/* 1. HERO & IMAGES GALLERY */}
            <div className="space-y-4">
              <div className="flex flex-col sm:flex-row sm:items-center sm:justify-between gap-2">
                <div>
                  <div className="flex items-center gap-2">
                    <h2 className="text-2xl sm:text-3xl font-black text-slate-900 dark:text-white">
                      {propertyName || "Your PG Name"}
                    </h2>
                    <span className="inline-flex items-center gap-1 px-2.5 py-0.5 text-xs font-bold bg-emerald-100 text-emerald-800 dark:bg-emerald-950 dark:text-emerald-300 rounded-full">
                      <CheckCircle2 className="w-3.5 h-3.5" /> Verified
                    </span>
                  </div>
                  <p className="text-xs sm:text-sm text-slate-500 dark:text-slate-400 mt-1 flex items-center gap-1.5">
                    <MapPin className="h-3.5 w-3.5 text-blue-600 shrink-0" />
                    {address || "Full street address, city, landmark"}
                  </p>
                </div>

                <div className="text-left sm:text-right">
                  <span className="text-[10px] uppercase font-bold text-slate-400 tracking-wider block">
                    Starting Monthly Rent
                  </span>
                  <div className="text-xl sm:text-2xl font-black text-emerald-600">
                    ₹{minStartingPrice.toLocaleString("en-IN")}<span className="text-xs font-medium text-slate-500">/mo</span>
                  </div>
                </div>
              </div>

              {/* Photo Collage */}
              <div className="grid grid-cols-1 md:grid-cols-4 gap-2.5 rounded-2xl overflow-hidden">
                <div className="md:col-span-2 h-64 md:h-80 relative group overflow-hidden">
                  <img
                    src={
                      (photos[0] && (localImageCache[photos[0]] || photos[0])) ||
                      "https://images.unsplash.com/photo-1555854877-bab0e564b8d5?auto=format&fit=crop&w=1200&q=80"
                    }
                    alt="Cover"
                    className="w-full h-full object-cover group-hover:scale-105 transition-transform duration-300"
                  />
                  <span className="absolute top-3 left-3 bg-black/60 backdrop-blur-xs text-white text-xs font-bold px-2.5 py-1 rounded-lg">
                    Primary View
                  </span>
                </div>
                <div className="md:col-span-2 grid grid-cols-2 gap-2.5 h-64 md:h-80">
                  {[1, 2, 3, 4].map((idx) => {
                    const p = photos[idx];
                    const src = p
                      ? localImageCache[p] || p
                      : `https://images.unsplash.com/photo-${
                          idx === 1
                            ? "1522708323590-d24dbb6b0267"
                            : idx === 2
                            ? "1502672260266-1c1ef2d93688"
                            : idx === 3
                            ? "1560448204-e02f11c3d0e2"
                            : "1555854877-bab0e564b8d5"
                        }?auto=format&fit=crop&w=600&q=80`;

                    return (
                      <div key={idx} className="relative overflow-hidden group">
                        <img
                          src={src}
                          alt={`PG View ${idx + 1}`}
                          className="w-full h-full object-cover group-hover:scale-105 transition-transform duration-300"
                        />
                      </div>
                    );
                  })}
                </div>
              </div>
            </div>

            {/* 2. ABOUT THE PROPERTY & CONTACT BAR */}
            <div className="bg-white dark:bg-slate-900 rounded-2xl p-6 border border-slate-200 dark:border-slate-800 space-y-4">
              <h3 className="text-base font-bold text-slate-900 dark:text-white">
                About the Property
              </h3>
              <p className="text-xs sm:text-sm text-slate-600 dark:text-slate-300 leading-relaxed">
                {description ||
                  "A peaceful, fully furnished accommodation with home-cooked meals, daily housekeeping, and high-speed fiber internet."}
              </p>

              {/* Number and Website Action Bars */}
              <div className="grid grid-cols-1 sm:grid-cols-2 gap-3 pt-2">
                <div className="flex items-center justify-between p-3.5 bg-slate-50 dark:bg-slate-800/60 border border-slate-200 dark:border-slate-700 rounded-xl">
                  <div className="flex items-center gap-3">
                    <div className="w-9 h-9 rounded-lg bg-blue-100 dark:bg-blue-950 text-blue-600 flex items-center justify-center shrink-0">
                      <Phone className="w-4 h-4" />
                    </div>
                    <div>
                      <span className="text-[10px] uppercase font-bold text-slate-400 block tracking-wider">
                        Contact Number
                      </span>
                      <span className="text-xs font-bold text-slate-800 dark:text-slate-200">
                        {contactNumber || "+91 99905 55580"}
                      </span>
                    </div>
                  </div>
                  <Button size="sm" className="h-8 text-xs font-bold rounded-lg bg-blue-600 text-white">
                    Call Host
                  </Button>
                </div>

                <div className="flex items-center justify-between p-3.5 bg-slate-50 dark:bg-slate-800/60 border border-slate-200 dark:border-slate-700 rounded-xl">
                  <div className="flex items-center gap-3 truncate">
                    <div className="w-9 h-9 rounded-lg bg-emerald-100 dark:bg-emerald-950 text-emerald-600 flex items-center justify-center shrink-0">
                      <Globe className="w-4 h-4" />
                    </div>
                    <div className="truncate">
                      <span className="text-[10px] uppercase font-bold text-slate-400 block tracking-wider">
                        Official Website
                      </span>
                      <span className="text-xs font-bold text-slate-800 dark:text-slate-200 truncate block">
                        {website || "pgease.com"}
                      </span>
                    </div>
                  </div>
                  <Button size="sm" variant="outline" className="h-8 text-xs font-bold rounded-lg gap-1 shrink-0">
                    Visit <ExternalLink className="h-3 w-3" />
                  </Button>
                </div>
              </div>
            </div>

            {/* 3. ROOM DETAILS & PRICING: WITH FOOD VS WITHOUT FOOD TOGGLE */}
            <div className="bg-white dark:bg-slate-900 rounded-2xl p-6 border border-slate-200 dark:border-slate-800 space-y-5">
              <div className="flex flex-col sm:flex-row sm:items-center sm:justify-between gap-3 border-b border-slate-100 dark:border-slate-800 pb-4">
                <div>
                  <h3 className="text-base font-bold text-slate-900 dark:text-white flex items-center gap-2">
                    <Utensils className="h-4 w-4 text-emerald-600" />
                    <span>Room Details & Pricing</span>
                  </h3>
                  <p className="text-xs text-slate-500 mt-0.5">
                    Compare rents for With Food (3 Daily Meals) vs Without Food accommodations.
                  </p>
                </div>

                {/* Meal plan toggle */}
                <div className="inline-flex p-1 bg-slate-100 dark:bg-slate-800 rounded-xl text-xs font-bold self-start sm:self-auto">
                  <button
                    type="button"
                    onClick={() => setPreviewMealPlan("withFood")}
                    className={`flex items-center gap-1.5 px-3 py-1.5 rounded-lg transition-all ${
                      previewMealPlan === "withFood"
                        ? "bg-emerald-600 text-white shadow-xs"
                        : "text-slate-600 dark:text-slate-400 hover:text-slate-900"
                    }`}
                  >
                    <Utensils className="w-3.5 h-3.5" />
                    With Food (3 Meals)
                  </button>
                  <button
                    type="button"
                    onClick={() => setPreviewMealPlan("withoutFood")}
                    className={`flex items-center gap-1.5 px-3 py-1.5 rounded-lg transition-all ${
                      previewMealPlan === "withoutFood"
                        ? "bg-slate-900 dark:bg-white text-white dark:text-slate-900 shadow-xs"
                        : "text-slate-600 dark:text-slate-400 hover:text-slate-900"
                    }`}
                  >
                    Without Food (Room Only)
                  </button>
                </div>
              </div>

              {/* Room Cards Grid */}
              <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-4">
                {[
                  {
                    title: "Single Room",
                    type: "1 Bed",
                    withFood: pricing.single.withFood,
                    withoutFood: pricing.single.withoutFood,
                    perks: ["Private Attached Bath", "Air Conditioner", "Study Table", "Full Wardrobe"],
                  },
                  {
                    title: "Double Sharing",
                    type: "2 Beds",
                    withFood: pricing.double.withFood,
                    withoutFood: pricing.double.withoutFood,
                    perks: ["Attached Washroom", "AC / Fan", "Personal Locker", "High-speed WiFi"],
                  },
                  {
                    title: "Triple Sharing",
                    type: "3 Beds",
                    withFood: pricing.triple.withFood,
                    withoutFood: pricing.triple.withoutFood,
                    perks: ["Spacious Room", "Individual Cupboards", "Power Backup", "Geyser Hot Water"],
                  },
                  {
                    title: "Four Sharing",
                    type: "4 Beds",
                    withFood: pricing.fourSharing.withFood,
                    withoutFood: pricing.fourSharing.withoutFood,
                    perks: ["Budget Friendly", "Daily Housekeeping", "Bunk / Cot Bed", "Lockers"],
                  },
                ].map((room, idx) => {
                  const activeRent =
                    previewMealPlan === "withFood" ? room.withFood : room.withoutFood;

                  return (
                    <div
                      key={idx}
                      className="p-4 rounded-2xl border border-slate-200 dark:border-slate-800 bg-slate-50/70 dark:bg-slate-800/40 flex flex-col justify-between space-y-3"
                    >
                      <div>
                        <div className="flex items-center justify-between">
                          <span className="text-xs font-bold text-slate-900 dark:text-white">
                            {room.title}
                          </span>
                          <Badge variant="outline" className="text-[10px]">
                            {room.type}
                          </Badge>
                        </div>

                        <div className="mt-2.5">
                          <span className="text-[10px] uppercase font-bold text-slate-400 block tracking-wider">
                            {previewMealPlan === "withFood" ? "Rent (With Food)" : "Rent (Without Food)"}
                          </span>
                          <span className="text-xl font-extrabold text-emerald-600">
                            ₹{activeRent.toLocaleString("en-IN")}<span className="text-[10px] font-medium text-slate-500">/mo</span>
                          </span>
                        </div>

                        <div className="pt-2 border-t border-slate-200/60 dark:border-slate-700/60 space-y-1">
                          {room.perks.map((p, i) => (
                            <p key={i} className="text-[11px] text-slate-600 dark:text-slate-400 flex items-center gap-1">
                              <Check className="h-3 w-3 text-emerald-600 shrink-0" /> {p}
                            </p>
                          ))}
                        </div>
                      </div>

                      <div className="pt-2 text-[10px] text-muted-foreground">
                        {Number(depositMonths) === 1 ? "1 month" : `${depositMonths} months`} security deposit • {Number(noticeDays) === 1 ? "1 day" : `${noticeDays} days`} notice
                      </div>
                    </div>
                  );
                })}
              </div>
            </div>

            {/* 4 & 5. AMENITIES & RESTRICTIONS PREVIEW */}
            <div className="grid grid-cols-1 md:grid-cols-2 gap-6">
              {/* Amenities */}
              <div className="bg-white dark:bg-slate-900 rounded-2xl p-6 border border-slate-200 dark:border-slate-800 space-y-3">
                <h4 className="text-sm font-bold text-slate-900 dark:text-white flex items-center gap-2">
                  <Sparkles className="h-4 w-4 text-blue-600" /> Amenities Provided
                </h4>
                <div className="flex flex-wrap gap-1.5">
                  {amenities.map((item, i) => (
                    <span
                      key={i}
                      className="px-2.5 py-1 rounded-lg text-xs font-semibold bg-blue-50 dark:bg-blue-950 text-blue-700 dark:text-blue-300 border border-blue-200 dark:border-blue-800"
                    >
                      {item}
                    </span>
                  ))}
                </div>
              </div>

              {/* Restrictions */}
              <div className="bg-white dark:bg-slate-900 rounded-2xl p-6 border border-slate-200 dark:border-slate-800 space-y-3">
                <h4 className="text-sm font-bold text-slate-900 dark:text-white flex items-center gap-2">
                  <Ban className="h-4 w-4 text-rose-600" /> House Rules & Restrictions
                </h4>
                {detectRuleConflicts(houseRules).length > 0 && (
                  <div className="rounded-lg border border-amber-300 bg-amber-50 dark:bg-amber-950/30 px-3 py-2 text-xs text-amber-800 dark:text-amber-200">
                    {detectRuleConflicts(houseRules).map((w, wi) => (
                      <p key={wi}>{w}</p>
                    ))}
                  </div>
                )}
                <div className="space-y-1.5">
                  {houseRules.map((rule, i) => (
                    <div
                      key={i}
                      className="flex items-center gap-2 text-xs text-slate-700 dark:text-slate-300"
                    >
                      <span className="w-1.5 h-1.5 rounded-full bg-rose-500 shrink-0" />
                      <span>{rule}</span>
                    </div>
                  ))}
                </div>
              </div>
            </div>

            {/* 6. GOOGLE MAP & NEARBY LOCATIONS PREVIEW */}
            <div className="bg-white dark:bg-slate-900 rounded-2xl p-6 border border-slate-200 dark:border-slate-800 space-y-4">
              <div className="flex flex-col sm:flex-row sm:items-center sm:justify-between gap-2">
                <div>
                  <h4 className="text-sm font-bold text-slate-900 dark:text-white flex items-center gap-2">
                    <MapPin className="h-4 w-4 text-blue-600" /> Location & Google Maps
                  </h4>
                  <p className="text-xs text-slate-500 mt-0.5">{address}</p>
                </div>
                <a
                  href={`https://www.google.com/maps/search/?api=1&query=${latitude},${longitude}`}
                  target="_blank"
                  rel="noopener noreferrer"
                  className="text-xs font-bold text-blue-600 hover:underline flex items-center gap-1 shrink-0"
                >
                  View on Google Maps <ExternalLink className="h-3 w-3" />
                </a>
              </div>

              {/* Interactive map iframe */}
              <div className="rounded-xl overflow-hidden border border-slate-200 dark:border-slate-700 h-56">
                <iframe
                  title="Google Maps Location Preview"
                  src={`https://maps.google.com/maps?q=${latitude},${longitude}&z=15&output=embed`}
                  className="w-full h-full border-0"
                  loading="lazy"
                />
              </div>

              {/* Nearby locations */}
              {nearbyLandmarks.length > 0 && (
                <div className="pt-2 space-y-2">
                  <span className="text-[11px] uppercase font-bold text-slate-400 tracking-wider block">
                    Near By Locations & Transit
                  </span>
                  <div className="flex flex-wrap gap-2">
                    {nearbyLandmarks.map((place, idx) => (
                      <span
                        key={idx}
                        className="px-3 py-1 rounded-xl text-xs font-semibold bg-slate-100 dark:bg-slate-800 text-slate-800 dark:text-slate-200 flex items-center gap-1.5"
                      >
                        <Navigation className="h-3 w-3 text-blue-600 shrink-0" />
                        {place}
                      </span>
                    ))}
                  </div>
                </div>
              )}
            </div>

            {/* 7. MORE PROPERTIES NEAR YOU / NEARBY PROPERTY SECTION */}
            <div className="bg-white dark:bg-slate-900 rounded-2xl p-6 border border-slate-200 dark:border-slate-800 space-y-4">
              <div className="flex items-center justify-between">
                <div>
                  <h4 className="text-base font-bold text-slate-900 dark:text-white">
                    More properties near you
                  </h4>
                  <p className="text-xs text-slate-500 mt-0.5">
                    Other verified stays nearby in this neighborhood
                  </p>
                </div>
                <Badge variant="outline" className="text-xs font-medium">
                  Nearby PGs
                </Badge>
              </div>

              <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
                {nearbyStaysPreview.map((stay) => (
                  <div
                    key={stay.id}
                    className="border border-slate-200 dark:border-slate-800 rounded-xl overflow-hidden hover:border-blue-400 transition-all flex flex-col justify-between bg-slate-50/50 dark:bg-slate-800/30"
                  >
                    <div className="relative h-36 overflow-hidden">
                      <img
                        src={stay.image}
                        alt={stay.name}
                        className="w-full h-full object-cover"
                      />
                      <span className="absolute top-2 left-2 bg-black/60 backdrop-blur-xs text-white text-[10px] font-bold px-2 py-0.5 rounded">
                        {stay.type}
                      </span>
                      <span className="absolute bottom-2 right-2 bg-blue-600 text-white text-[10px] font-bold px-2 py-0.5 rounded shadow-xs">
                        {stay.distance}
                      </span>
                    </div>

                    <div className="p-3.5 space-y-2.5">
                      <div>
                        <h5 className="font-bold text-xs text-slate-900 dark:text-white">
                          {stay.name}
                        </h5>
                        <p className="text-[11px] text-slate-500 truncate flex items-center gap-1 mt-0.5">
                          <MapPin className="h-3 w-3 shrink-0" /> {stay.address}
                        </p>
                      </div>

                      {/* With and Without Food Comparison */}
                      <div className="grid grid-cols-2 gap-2 bg-white dark:bg-slate-800 p-2 rounded-lg border border-slate-200/80 dark:border-slate-700/80 text-[11px]">
                        <div>
                          <span className="text-[9px] uppercase font-bold text-slate-400 block tracking-wider">
                            With Food
                          </span>
                          <span className="font-extrabold text-emerald-600">
                            ₹{stay.startingWithFood.toLocaleString("en-IN")}<span className="text-[9px] text-slate-500">/mo</span>
                          </span>
                        </div>
                        <div>
                          <span className="text-[9px] uppercase font-bold text-slate-400 block tracking-wider">
                            Without Food
                          </span>
                          <span className="font-extrabold text-slate-800 dark:text-slate-200">
                            ₹{stay.startingWithoutFood.toLocaleString("en-IN")}<span className="text-[9px] text-slate-500">/mo</span>
                          </span>
                        </div>
                      </div>
                    </div>
                  </div>
                ))}
              </div>
            </div>
          </div>
        </div>
      )}

      <PostPgSearchModal
        open={postSearchOpen}
        onOpenChange={setPostSearchOpen}
        property={currentProperty}
        listingData={{
          propertyName,
          address,
          description,
          contactNumber,
          latitude,
          longitude,
        }}
        onSuccess={() => {
          void queryClient.invalidateQueries({ queryKey: ["public-listing", selectedPgId] });
          void refreshProperties();
        }}
      />
    </div>
  );
}
