// Profile Studio: shared constants, validation and API helpers.
// Creators build fictional profiles as drafts; a supervisor reviews them.
// Every call goes through operator-api (apiFetch); Supabase is used only to
// upload photos to the signed URLs the API hands out.

import { apiFetch, API_BASE } from "./api";
import { supabase } from "./supabaseClient";

export const STUDIO_CARD =
  "rounded-2xl bg-white border border-gray-200/80 shadow-[0_8px_30px_rgba(50,20,35,0.05)]";

export const COUNTRIES = [
  { code: "US", label: "United States" },
  { code: "GB", label: "United Kingdom" },
  { code: "CA", label: "Canada" },
  { code: "AU", label: "Australia" },
  { code: "ZA", label: "South Africa" },
];

export const GENDERS = ["Female", "Male", "Non-binary"];
export const LOOKING_FOR = ["Woman", "Man", "Non-binary", "Any"];
export const BODY_TYPES = ["Slim", "Average", "Athletic", "Curvy", "Plus size"];
export const HAIR_COLORS = [
  "Black",
  "Brown",
  "Blonde",
  "Red",
  "Dark blonde",
  "Grey",
  "Other",
];
export const EYE_COLORS = ["Brown", "Blue", "Green", "Hazel", "Grey", "Other"];
export const MARITAL_STATUSES = [
  "Single",
  "Divorced",
  "Widowed",
  "Married",
  "Relationship",
  "Living together",
  "Living apart together",
];
export const TRANSPORTATION = [
  "Car",
  "Moped",
  "Bicycle",
  "Motorbike",
  "None",
  "Public transport",
  "Scooter",
  "Taxi",
];
export const RELATIONSHIP_GOALS = [
  { value: "longterm", label: "Long-term" },
  { value: "casual", label: "Casual dating" },
  { value: "marriage", label: "Marriage" },
];
export const INTEREST_OPTIONS = [
  "Kissing",
  "Safe sex",
  "Public sex",
  "Anal sex",
  "Bondage",
  "Erotic massage",
  "Lingerie",
  "Oral sex",
  "Exchanging photos",
  "Threesome",
  "Sadomasochism",
  "Group sex",
];

// 4'0" to 8'0", value is total inches
export const HEIGHT_OPTIONS = Array.from({ length: 49 }, (_, i) => {
  const inches = 48 + i;
  return {
    value: inches,
    label: `${Math.floor(inches / 12)}'${inches % 12}" (${Math.round(
      inches * 2.54,
    )} cm)`,
  };
});

export const LIMITS = {
  gallery: 12,
  private: 20,
  interests: 20,
  fileBytes: 5 * 1024 * 1024,
};

export const USERNAME_PATTERN = /^[A-Za-z0-9_.-]+$/;

const EXT_BY_TYPE = {
  "image/jpeg": "jpg",
  "image/jpg": "jpg",
  "image/png": "png",
  "image/webp": "webp",
};

export function countryLabel(code) {
  return COUNTRIES.find((c) => c.code === code)?.label || code || "";
}

export function heightLabel(inches) {
  const n = Number(inches);
  if (!n) return "";
  return `${Math.floor(n / 12)}'${n % 12}"`;
}

export function formatDate(value) {
  const date = value ? new Date(value) : null;
  if (!date || Number.isNaN(date.getTime())) return "-";
  return date.toLocaleDateString(undefined, {
    day: "numeric",
    month: "short",
    year: "numeric",
  });
}

// Empty form, or the form for an existing draft
export function formFromDraft(draft) {
  const d = draft?.data || {};
  const str = (v) => (v === null || v === undefined ? "" : String(v));
  return {
    display_name: str(d.display_name || draft?.display_name),
    name: str(d.name),
    age: str(d.age),
    gender: d.gender || "Female",
    country: d.country || "US",
    state: str(d.state),
    city: str(d.city),
    location_latitude: d.location_latitude ?? null,
    location_longitude: d.location_longitude ?? null,
    bio: str(d.bio),
    about: str(d.about),
    height: str(d.height),
    body_type: str(d.body_type),
    hair_color: str(d.hair_color),
    eye_color: str(d.eye_color),
    marital_status: str(d.marital_status),
    transportation: str(d.transportation),
    tattoo: !!d.tattoo,
    piercing: !!d.piercing,
    smoker: !!d.smoker,
    relationship: str(d.relationship),
    relationship_goals: Array.isArray(d.relationship_goals)
      ? d.relationship_goals
      : [],
    looking_for: d.looking_for || "Man",
    looking_min_age: str(d.looking_min_age ?? 18),
    looking_max_age: str(d.looking_max_age ?? 60),
    interests: Array.isArray(d.interests) ? d.interests : [],
    image_url: str(d.image_url),
    photos: Array.isArray(d.photos) ? d.photos : [],
  };
}

function intOrNull(value) {
  if (value === "" || value === null || value === undefined) return null;
  const n = Number(value);
  return Number.isInteger(n) ? n : NaN;
}

// Mirrors the server's rules; returns { field: message }
export function validateForm(form, privatePhotos) {
  const errors = {};
  const username = form.display_name.trim();
  if (!username) errors.display_name = "Choose a username.";
  else if (username.length < 3 || username.length > 30)
    errors.display_name = "Use 3 to 30 characters.";
  else if (!USERNAME_PATTERN.test(username))
    errors.display_name =
      "Use only letters, numbers, underscores, dots and dashes.";

  if (form.name.trim().length > 60)
    errors.name = "Keep the first name under 60 characters.";

  const age = intOrNull(form.age);
  if (age === null) errors.age = "Enter an age.";
  else if (Number.isNaN(age) || age < 18 || age > 99)
    errors.age = "Age must be between 18 and 99.";

  if (!GENDERS.includes(form.gender)) errors.gender = "Choose a gender.";

  if (!COUNTRIES.some((c) => c.code === form.country))
    errors.country = "Choose a country.";
  if (!form.state) errors.state = "Choose a state or region.";
  if (!form.city) errors.city = "Choose a city.";

  const bio = form.bio.trim();
  if (!bio) errors.bio = "Write a short headline.";
  else if (bio.length > 300) errors.bio = "Keep the headline under 300 characters.";
  if (form.about.length > 2000)
    errors.about = "Keep the description under 2000 characters.";

  const height = intOrNull(form.height);
  if (height !== null && (Number.isNaN(height) || height < 48 || height > 96))
    errors.height = "Choose a height between 4'0\" and 8'0\".";

  if (form.relationship.trim().length > 60)
    errors.relationship = "Keep this under 60 characters.";

  if (!LOOKING_FOR.includes(form.looking_for))
    errors.looking_for = "Choose who they are looking for.";
  const minAge = intOrNull(form.looking_min_age);
  const maxAge = intOrNull(form.looking_max_age);
  if (minAge === null || Number.isNaN(minAge) || minAge < 18 || minAge > 99)
    errors.looking_age = "Ages must be between 18 and 99.";
  else if (maxAge === null || Number.isNaN(maxAge) || maxAge < 18 || maxAge > 99)
    errors.looking_age = "Ages must be between 18 and 99.";
  else if (minAge > maxAge)
    errors.looking_age = "The minimum age cannot be above the maximum.";

  if (form.interests.length > LIMITS.interests)
    errors.interests = `Pick up to ${LIMITS.interests} interests.`;

  if (!form.image_url) errors.image_url = "Upload a main photo.";
  if (form.photos.length > LIMITS.gallery)
    errors.photos = `Up to ${LIMITS.gallery} gallery photos.`;
  if (privatePhotos.length > LIMITS.private)
    errors.private_photos = `Up to ${LIMITS.private} private photos.`;

  return errors;
}

// Form -> API `data` (empty optional fields are left out)
export function buildPayload(form, privatePhotos) {
  const data = {
    display_name: form.display_name.trim(),
    age: Number(form.age),
    gender: form.gender,
    country: form.country,
    state: form.state,
    city: form.city,
    location_latitude: form.location_latitude,
    location_longitude: form.location_longitude,
    bio: form.bio.trim(),
    tattoo: form.tattoo,
    piercing: form.piercing,
    smoker: form.smoker,
    relationship_goals: form.relationship_goals,
    looking_for: form.looking_for,
    looking_min_age: Number(form.looking_min_age),
    looking_max_age: Number(form.looking_max_age),
    interests: form.interests,
    image_url: form.image_url,
    photos: form.photos,
  };
  const optional = {
    name: form.name.trim(),
    about: form.about.trim(),
    body_type: form.body_type,
    hair_color: form.hair_color,
    eye_color: form.eye_color,
    marital_status: form.marital_status,
    transportation: form.transportation,
    relationship: form.relationship.trim(),
  };
  for (const [key, value] of Object.entries(optional)) {
    if (value) data[key] = value;
  }
  if (form.height) data.height = Number(form.height);
  return { data, private_photos: privatePhotos };
}

async function readJson(res, fallback) {
  const body = await res.json().catch(() => ({}));
  if (!res.ok) throw new Error(body?.error || fallback);
  return body;
}

export async function studioGet(path, fallback = "Request failed") {
  const res = await apiFetch(`${API_BASE}/operator/studio${path}`);
  return readJson(res, fallback);
}

export async function saveDraft(draftId, payload) {
  const res = await apiFetch(
    `${API_BASE}/operator/studio/drafts${draftId ? `/${draftId}` : ""}`,
    {
      method: draftId ? "PUT" : "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify(payload),
    },
  );
  const body = await readJson(res, "Could not save the profile.");
  return body.draft;
}

// Returns an error message, or null if the file can be uploaded
export function checkImageFile(file) {
  if (!EXT_BY_TYPE[file.type])
    return `${file.name}: only JPG, PNG or WebP images.`;
  if (file.size > LIMITS.fileBytes) return `${file.name}: larger than 5 MB.`;
  return null;
}

// Ask the API for a signed upload URL, upload the file, return its public URL
export async function uploadStudioImage(kind, file) {
  const res = await apiFetch(`${API_BASE}/operator/studio/upload-url`, {
    method: "POST",
    headers: { "Content-Type": "application/json" },
    body: JSON.stringify({ kind, ext: EXT_BY_TYPE[file.type] }),
  });
  const target = await readJson(res, "Could not prepare the upload.");
  const { error } = await supabase.storage
    .from(target.bucket)
    .uploadToSignedUrl(target.path, target.token, file, {
      contentType: file.type,
    });
  if (error) throw new Error(error.message || "Upload failed.");
  return target.publicUrl;
}
