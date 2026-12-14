// Profile Studio editor: create a new profile draft, edit a pending or
// rejected one (resubmits it), or view an approved one read-only.
import { useEffect, useRef, useState } from "react";
import { Icon, Spinner } from "./OperatorUI";
import {
  BODY_TYPES,
  COUNTRIES,
  EYE_COLORS,
  GENDERS,
  HAIR_COLORS,
  HEIGHT_OPTIONS,
  INTEREST_OPTIONS,
  LIMITS,
  LOOKING_FOR,
  MARITAL_STATUSES,
  STUDIO_CARD,
  RELATIONSHIP_GOALS,
  TRANSPORTATION,
  USERNAME_PATTERN,
  buildPayload,
  checkImageFile,
  countryLabel,
  formFromDraft,
  formatDate,
  heightLabel,
  saveDraft,
  studioGet,
  uploadStudioImage,
  validateForm,
} from "../lib/studio";

const CARD = STUDIO_CARD;

const INPUT =
  "w-full h-11 px-3.5 rounded-xl border bg-white text-sm text-gray-900 placeholder:text-gray-400 focus:outline-none focus:ring-2 focus:ring-primary/30 focus:border-primary transition disabled:bg-gray-50 disabled:text-gray-500";
const TEXTAREA =
  "w-full px-3.5 py-3 rounded-xl border bg-white text-sm text-gray-900 placeholder:text-gray-400 focus:outline-none focus:ring-2 focus:ring-primary/30 focus:border-primary transition resize-y disabled:bg-gray-50 disabled:text-gray-500";

function borderFor(error) {
  return error ? "border-red-300" : "border-gray-200";
}

// Order used to scroll to the first problem on submit
const FIELD_ORDER = [
  "display_name",
  "name",
  "age",
  "gender",
  "country",
  "state",
  "city",
  "bio",
  "about",
  "height",
  "relationship",
  "looking_for",
  "looking_age",
  "interests",
  "image_url",
  "photos",
  "private_photos",
];

function Section({ id, icon, title, hint, children }) {
  return (
    <section id={id} className={`${CARD} p-5 sm:p-6 scroll-mt-24`}>
      <div className="flex items-start gap-3 mb-5">
        <div className="w-9 h-9 rounded-xl bg-primary-50 text-primary flex items-center justify-center shrink-0">
          <Icon name={icon} className="w-[18px] h-[18px]" />
        </div>
        <div className="min-w-0">
          <h2 className="text-base font-semibold text-gray-900">{title}</h2>
          {hint && <p className="text-xs text-gray-500 mt-0.5">{hint}</p>}
        </div>
      </div>
      {children}
    </section>
  );
}

function Field({ id, label, required, hint, error, counter, children }) {
  return (
    <div id={id ? `field-${id}` : undefined} className="min-w-0 scroll-mt-24">
      <div className="flex items-baseline justify-between gap-2 mb-1.5">
        <label
          htmlFor={id ? `input-${id}` : undefined}
          className="text-sm font-medium text-gray-700"
        >
          {label}
          {required && <span className="text-primary"> *</span>}
        </label>
        {counter}
      </div>
      {children}
      {error ? (
        <p className="mt-1.5 text-xs font-medium text-red-600 flex items-center gap-1">
          <Icon name="alert" className="w-3.5 h-3.5 shrink-0" />
          {error}
        </p>
      ) : (
        hint && <p className="mt-1.5 text-xs text-gray-500">{hint}</p>
      )}
    </div>
  );
}

function Counter({ value, max }) {
  const over = value > max;
  return (
    <span
      className={`text-[11px] tabular-nums ${over ? "text-red-600 font-semibold" : "text-gray-400"}`}
    >
      {value} / {max}
    </span>
  );
}

function SelectInput({ id, value, onChange, options, placeholder, error }) {
  return (
    <select
      id={`input-${id}`}
      value={value}
      onChange={(e) => onChange(e.target.value)}
      className={`${INPUT} ${borderFor(error)} pr-8`}
    >
      {placeholder !== undefined && <option value="">{placeholder}</option>}
      {options.map((opt) => {
        const value = typeof opt === "object" ? opt.value : opt;
        const label = typeof opt === "object" ? opt.label : opt;
        return (
          <option key={value} value={value}>
            {label}
          </option>
        );
      })}
    </select>
  );
}

function YesNo({ label, value, onChange }) {
  return (
    <div className="min-w-0">
      <p className="text-sm font-medium text-gray-700 mb-1.5">{label}</p>
      <div className="inline-flex rounded-xl border border-gray-200 bg-gray-50 p-1">
        {[
          { v: true, text: "Yes" },
          { v: false, text: "No" },
        ].map(({ v, text }) => (
          <button
            key={text}
            type="button"
            onClick={() => onChange(v)}
            aria-pressed={value === v}
            className={`h-8 px-4 rounded-lg text-sm font-medium transition disabled:cursor-not-allowed ${
              value === v
                ? "bg-white text-primary shadow-sm border border-gray-200"
                : "text-gray-500 hover:text-gray-800"
            }`}
          >
            {text}
          </button>
        ))}
      </div>
    </div>
  );
}

function Chip({ active, onClick, children, removable }) {
  return (
    <button
      type="button"
      onClick={onClick}
      aria-pressed={active}
      className={`inline-flex items-center gap-1.5 h-8 px-3 rounded-full border text-sm font-medium transition disabled:cursor-not-allowed ${
        active
          ? "bg-primary text-white border-primary"
          : "bg-white text-gray-700 border-gray-200 hover:border-primary/40 hover:text-primary"
      }`}
    >
      {active && !removable && <Icon name="check" className="w-3.5 h-3.5" />}
      {children}
      {removable && <Icon name="x" className="w-3.5 h-3.5" />}
    </button>
  );
}

// One photo group: thumbnails, remove buttons, pending uploads, add button
function PhotoGroup({
  label,
  hint,
  photos,
  pending,
  max,
  readOnly,
  onAdd,
  onRemove,
  error,
  fieldId,
  multiple = true,
  tall = false,
}) {
  const inputRef = useRef(null);
  const full = photos.length + pending >= max;
  const tile = tall
    ? "w-32 sm:w-36 aspect-[3/4]"
    : "w-24 sm:w-28 aspect-square";

  return (
    <div id={`field-${fieldId}`} className="scroll-mt-24">
      <div className="flex flex-wrap items-baseline justify-between gap-2 mb-2">
        <div>
          <p className="text-sm font-medium text-gray-700">{label}</p>
          {hint && <p className="text-xs text-gray-500">{hint}</p>}
        </div>
        {max > 1 && (
          <span className="text-[11px] text-gray-400 tabular-nums">
            {photos.length} / {max}
          </span>
        )}
      </div>

      <div className="flex flex-wrap gap-3">
        {photos.map((url, i) => (
          <div
            key={url}
            className={`${tile} relative rounded-xl overflow-hidden border border-gray-200 bg-gray-100 group`}
          >
            <img src={url} alt="" className="w-full h-full object-cover" />
            {!readOnly && (
              <button
                type="button"
                onClick={() => onRemove(url)}
                title="Remove photo"
                className="absolute top-1.5 right-1.5 w-7 h-7 rounded-lg bg-black/60 text-white flex items-center justify-center hover:bg-red-600 transition"
              >
                <Icon name="trash" className="w-3.5 h-3.5" />
              </button>
            )}
            {max > 1 && (
              <span className="absolute bottom-1.5 left-1.5 rounded-md bg-black/55 px-1.5 text-[10px] font-semibold text-white">
                {i + 1}
              </span>
            )}
          </div>
        ))}

        {Array.from({ length: pending }, (_, i) => (
          <div
            key={`pending-${i}`}
            className={`${tile} rounded-xl border border-dashed border-primary/40 bg-primary-50/60 text-primary flex flex-col items-center justify-center gap-1.5`}
          >
            <Spinner className="w-5 h-5" />
            <span className="text-[11px] font-medium">Uploading</span>
          </div>
        ))}

        {!readOnly && !full && (
          <button
            type="button"
            onClick={() => inputRef.current?.click()}
            className={`${tile} rounded-xl border-2 border-dashed ${
              error ? "border-red-300" : "border-gray-200"
            } bg-gray-50 text-gray-500 hover:border-primary/50 hover:text-primary hover:bg-primary-50/40 transition flex flex-col items-center justify-center gap-1.5`}
          >
            <Icon name="upload" className="w-5 h-5" />
            <span className="text-xs font-medium">
              {photos.length && !multiple ? "Replace" : "Upload"}
            </span>
          </button>
        )}

        {readOnly && photos.length === 0 && (
          <p className="text-sm text-gray-400">No photos</p>
        )}
      </div>

      <input
        ref={inputRef}
        type="file"
        accept="image/jpeg,image/png,image/webp"
        multiple={multiple}
        className="hidden"
        onChange={(e) => {
          onAdd(Array.from(e.target.files || []));
          e.target.value = "";
        }}
      />

      {error && (
        <p className="mt-2 text-xs font-medium text-red-600 flex items-start gap-1">
          <Icon name="alert" className="w-3.5 h-3.5 shrink-0 mt-px" />
          <span>{error}</span>
        </p>
      )}
    </div>
  );
}

// Roughly how the profile card looks to members
function ProfilePreview({ form, galleryCount }) {
  const name = form.display_name.trim() || "username";
  const place = [form.city, form.state].filter(Boolean).join(", ");
  const facts = [
    form.gender,
    heightLabel(form.height),
    form.body_type,
    form.looking_for && `Looking for: ${form.looking_for}`,
  ].filter(Boolean);

  return (
    <div className={`${CARD} overflow-hidden`}>
      <div className="relative aspect-[4/5] bg-gradient-to-br from-primary-100 to-secondary-100">
        {form.image_url ? (
          <img
            src={form.image_url}
            alt=""
            className="absolute inset-0 w-full h-full object-cover"
          />
        ) : (
          <div className="absolute inset-0 flex flex-col items-center justify-center text-primary/60 gap-2">
            <Icon name="photo" className="w-10 h-10" strokeWidth={1.5} />
            <span className="text-xs font-medium">Main photo</span>
          </div>
        )}
        <div className="absolute inset-x-0 bottom-0 bg-gradient-to-t from-black/75 via-black/30 to-transparent px-4 pt-12 pb-4 text-white">
          <p className="text-lg font-semibold leading-tight break-words">
            {name}
            {form.age && <span className="font-normal">, {form.age}</span>}
          </p>
          <p className="text-xs text-white/80 flex items-center gap-1 mt-0.5 min-w-0">
            <Icon name="pin" className="w-3.5 h-3.5 shrink-0" />
            <span className="truncate">{place || "City, state"}</span>
          </p>
        </div>
        {galleryCount > 0 && (
          <span className="absolute top-3 right-3 rounded-full bg-black/55 px-2 py-0.5 text-[11px] font-semibold text-white flex items-center gap-1">
            <Icon name="photo" className="w-3 h-3" />
            {galleryCount + 1}
          </span>
        )}
      </div>
      <div className="p-4 space-y-3">
        <p
          className={`text-sm leading-relaxed break-words ${
            form.bio.trim() ? "text-gray-700" : "text-gray-400 italic"
          }`}
        >
          {form.bio.trim() || "The headline shows here."}
        </p>
        {facts.length > 0 && (
          <div className="flex flex-wrap gap-1.5">
            {facts.map((fact) => (
              <span
                key={fact}
                className="rounded-full bg-gray-100 px-2 py-0.5 text-[11px] font-medium text-gray-600"
              >
                {fact}
              </span>
            ))}
          </div>
        )}
        {form.interests.length > 0 && (
          <div className="flex flex-wrap gap-1.5">
            {form.interests.slice(0, 6).map((tag) => (
              <span
                key={tag}
                className="rounded-full bg-primary-50 border border-primary-100 px-2 py-0.5 text-[11px] font-medium text-primary-700"
              >
                {tag}
              </span>
            ))}
            {form.interests.length > 6 && (
              <span className="text-[11px] text-gray-400 self-center">
                +{form.interests.length - 6} more
              </span>
            )}
          </div>
        )}
      </div>
    </div>
  );
}

function Checklist({ errors }) {
  const items = [
    { label: "Username", ok: !errors.display_name },
    { label: "Age", ok: !errors.age },
    { label: "Location", ok: !errors.state && !errors.city },
    { label: "Headline", ok: !errors.bio },
    { label: "Main photo", ok: !errors.image_url },
  ];
  return (
    <div className={`${CARD} p-4`}>
      <p className="text-xs font-semibold uppercase tracking-[0.15em] text-gray-500 mb-3">
        Required
      </p>
      <ul className="space-y-2">
        {items.map((item) => (
          <li key={item.label} className="flex items-center gap-2 text-sm">
            <span
              className={`w-5 h-5 rounded-full flex items-center justify-center shrink-0 ${
                item.ok
                  ? "bg-emerald-100 text-emerald-700"
                  : "bg-gray-100 text-gray-400"
              }`}
            >
              <Icon name="check" className="w-3 h-3" strokeWidth={3} />
            </span>
            <span className={item.ok ? "text-gray-800" : "text-gray-500"}>
              {item.label}
            </span>
          </li>
        ))}
      </ul>
    </div>
  );
}

export default function StudioEditor({ draft, readOnly, onCancel, onSaved, onDirtyChange }) {
  const draftId = draft?.id || null;
  const [form, setForm] = useState(() => formFromDraft(draft));
  const [privatePhotos, setPrivatePhotos] = useState(() =>
    Array.isArray(draft?.private_photos) ? draft.private_photos : [],
  );
  const [touched, setTouched] = useState({});
  const [submitAttempted, setSubmitAttempted] = useState(false);
  const [saving, setSaving] = useState(false);
  const [serverError, setServerError] = useState("");
  const [uploading, setUploading] = useState({ main: 0, gallery: 0, private: 0 });
  const [photoErrors, setPhotoErrors] = useState({});
  const [customInterest, setCustomInterest] = useState("");

  // Lookup caches: states by country, cities by state id
  const [statesByCountry, setStatesByCountry] = useState({});
  const [citiesByState, setCitiesByState] = useState({});
  const [nameCheck, setNameCheck] = useState(null);

  const errors = validateForm(form, privatePhotos);
  const showError = (key) =>
    !readOnly && (submitAttempted || touched[key]) ? errors[key] : undefined;

  // ---- Location lists ----
  const statesEntry = statesByCountry[form.country];
  const states = statesEntry?.list || [];
  const selectedState = states.find((s) => s.state_name === form.state);
  const citiesEntry = selectedState ? citiesByState[selectedState.id] : null;
  const cities = citiesEntry?.list || [];

  useEffect(() => {
    if (readOnly || !form.country || statesByCountry[form.country]) return;
    let cancelled = false;
    const country = form.country;
    studioGet(
      `/states?country=${encodeURIComponent(country)}`,
      "Could not load states.",
    )
      .then((body) => {
        if (!cancelled)
          setStatesByCountry((prev) => ({
            ...prev,
            [country]: { list: body.states || [] },
          }));
      })
      .catch((err) => {
        if (!cancelled)
          setStatesByCountry((prev) => ({
            ...prev,
            [country]: { list: [], error: err.message },
          }));
      });
    return () => {
      cancelled = true;
    };
  }, [form.country, statesByCountry, readOnly]);

  const stateId = selectedState?.id;
  useEffect(() => {
    if (readOnly || !stateId || citiesByState[stateId]) return;
    let cancelled = false;
    studioGet(
      `/cities?state_id=${encodeURIComponent(stateId)}`,
      "Could not load cities.",
    )
      .then((body) => {
        if (!cancelled)
          setCitiesByState((prev) => ({
            ...prev,
            [stateId]: { list: body.cities || [] },
          }));
      })
      .catch((err) => {
        if (!cancelled)
          setCitiesByState((prev) => ({
            ...prev,
            [stateId]: { list: [], error: err.message },
          }));
      });
    return () => {
      cancelled = true;
    };
  }, [stateId, citiesByState, readOnly]);

  // ---- Username availability (debounced) ----
  const username = form.display_name.trim();
  const usernameFormatOk = !readOnly && !errors.display_name;
  useEffect(() => {
    if (!usernameFormatOk) return;
    let cancelled = false;
    const timer = setTimeout(() => {
      const params = new URLSearchParams({ name: username });
      if (draftId) params.set("draft_id", draftId);
      studioGet(`/check-name?${params}`, "Could not check the username.")
        .then((body) => {
          if (!cancelled)
            setNameCheck({
              name: username,
              available: !!body.available,
              reason: body.reason || null,
            });
        })
        .catch((err) => {
          if (!cancelled)
            setNameCheck({ name: username, error: err.message });
        });
    }, 500);
    return () => {
      cancelled = true;
      clearTimeout(timer);
    };
  }, [username, usernameFormatOk, draftId]);

  let nameStatus = null;
  if (usernameFormatOk) {
    if (nameCheck?.name !== username) nameStatus = "checking";
    else if (nameCheck.error) nameStatus = "error";
    else nameStatus = nameCheck.available ? "available" : "taken";
  }

  // ---- Updates ----
  const markDirty = () => onDirtyChange?.(true);

  const update = (patch) => {
    setForm((prev) => ({ ...prev, ...patch }));
    setServerError("");
    markDirty();
  };

  const touch = (key) =>
    setTouched((prev) => (prev[key] ? prev : { ...prev, [key]: true }));

  const textProps = (key) => ({
    id: `input-${key}`,
    value: form[key],
    onChange: (e) => update({ [key]: e.target.value }),
    onBlur: () => touch(key),
  });

  const setCountry = (country) =>
    update({
      country,
      state: "",
      city: "",
      location_latitude: null,
      location_longitude: null,
    });

  const setState = (state) => {
    touch("state");
    update({
      state,
      city: "",
      location_latitude: null,
      location_longitude: null,
    });
  };

  const setCity = (cityName) => {
    touch("city");
    const city = cities.find((c) => c.city_name === cityName);
    update({
      city: cityName,
      location_latitude: city?.latitude ?? null,
      location_longitude: city?.longitude ?? null,
    });
  };

  const toggleInList = (key, value) => {
    touch(key);
    setForm((prev) => {
      const list = prev[key];
      return {
        ...prev,
        [key]: list.includes(value)
          ? list.filter((v) => v !== value)
          : [...list, value],
      };
    });
    markDirty();
  };

  const toggleInterest = (value) => {
    if (!form.interests.includes(value) && form.interests.length >= LIMITS.interests)
      return;
    toggleInList("interests", value);
  };

  const addCustomInterest = () => {
    const value = customInterest.trim().replace(/\s+/g, " ").slice(0, 40);
    if (!value) return;
    const exists = form.interests.some(
      (i) => i.toLowerCase() === value.toLowerCase(),
    );
    if (!exists && form.interests.length < LIMITS.interests) {
      update({ interests: [...form.interests, value] });
    }
    setCustomInterest("");
  };

  // ---- Photos ----
  const addPhotos = async (kind, files) => {
    if (files.length === 0) return;
    const current =
      kind === "main" ? 0 : kind === "gallery" ? form.photos.length : privatePhotos.length;
    const max = kind === "main" ? 1 : kind === "gallery" ? LIMITS.gallery : LIMITS.private;
    const room = Math.max(0, max - current - uploading[kind]);

    const problems = [];
    const accepted = [];
    for (const file of files) {
      const problem = checkImageFile(file);
      if (problem) problems.push(problem);
      else if (accepted.length < room) accepted.push(file);
      else problems.push(`${file.name}: limit of ${max} reached.`);
    }
    setPhotoErrors((prev) => ({ ...prev, [kind]: problems.join(" ") }));
    if (accepted.length === 0) return;

    markDirty();
    setUploading((prev) => ({ ...prev, [kind]: prev[kind] + accepted.length }));
    await Promise.all(
      accepted.map(async (file) => {
        try {
          const url = await uploadStudioImage(kind, file);
          if (kind === "main") {
            setForm((prev) => ({ ...prev, image_url: url }));
          } else if (kind === "gallery") {
            setForm((prev) => ({ ...prev, photos: [...prev.photos, url] }));
          } else {
            setPrivatePhotos((prev) => [...prev, url]);
          }
        } catch (err) {
          setPhotoErrors((prev) => ({
            ...prev,
            [kind]: [prev[kind], `${file.name}: ${err.message}`]
              .filter(Boolean)
              .join(" "),
          }));
        } finally {
          setUploading((prev) => ({ ...prev, [kind]: prev[kind] - 1 }));
        }
      }),
    );
  };

  const removePhoto = (kind, url) => {
    markDirty();
    if (kind === "main") update({ image_url: "" });
    else if (kind === "gallery")
      update({ photos: form.photos.filter((p) => p !== url) });
    else setPrivatePhotos((prev) => prev.filter((p) => p !== url));
  };

  // ---- Submit ----
  const isUploading = uploading.main + uploading.gallery + uploading.private > 0;

  const handleSubmit = async (e) => {
    e.preventDefault();
    if (readOnly || saving || isUploading) return;
    setSubmitAttempted(true);
    setServerError("");

    const nameTaken = nameStatus === "taken";
    const firstError = FIELD_ORDER.find((key) => errors[key]);
    if (firstError || nameTaken) {
      const target = document.getElementById(
        `field-${firstError || "display_name"}`,
      );
      target?.scrollIntoView({ behavior: "smooth", block: "center" });
      setServerError(
        nameTaken && !firstError
          ? "That username is already taken. Choose another one."
          : "Some fields need attention before you can submit.",
      );
      return;
    }

    setSaving(true);
    try {
      const saved = await saveDraft(draftId, buildPayload(form, privatePhotos));
      onDirtyChange?.(false);
      onSaved(saved, !!draftId);
    } catch (err) {
      setServerError(err.message || "Could not save the profile.");
      setSaving(false);
    }
  };

  const busy = saving || isUploading;
  const isRejected = draft?.status === "rejected";
  const lookingAgeError = showError("looking_age");

  const isWaiting = readOnly && draft?.status === "pending";

  return (
    <form onSubmit={handleSubmit} noValidate className="min-w-0">
      {/* Editor heading */}
      <div className={`${CARD} p-5 sm:p-6 mb-6 flex flex-col sm:flex-row sm:items-center gap-4`}>
        <div className="flex-1 min-w-0">
          <p className="text-[11px] uppercase tracking-[0.2em] text-primary font-semibold">
            {isWaiting
              ? "Waiting for review"
              : readOnly
                ? "Approved profile"
                : draftId
                  ? "Edit profile"
                  : "New profile"}
          </p>
          <h1 className="text-xl sm:text-2xl font-semibold text-gray-900 truncate">
            {readOnly || draftId ? draft.display_name || form.display_name : "Create a profile"}
          </h1>
          <p className="text-sm text-gray-500">
            {isWaiting
              ? "A supervisor is checking this profile, so it can't be changed right now. You can edit it again if it is sent back."
              : readOnly
              ? "This profile is live. Approved profiles cannot be changed here."
              : draftId
                ? `Revision ${draft.revision || 1}. Saving sends it back for review.`
                : "Fill in the details below. A supervisor reviews every profile before it goes live."}
          </p>
        </div>
        {onCancel && (
          <button
            type="button"
            onClick={onCancel}
            className="h-10 px-4 rounded-xl border border-gray-200 bg-white text-sm font-medium text-gray-700 hover:bg-gray-50 transition flex items-center gap-2 self-start sm:self-auto shrink-0"
          >
            <Icon name="arrowLeft" />
            Back to list
          </button>
        )}
      </div>

      {isRejected && draft.review_note && (
        <div className="mb-6 rounded-2xl border border-amber-200 bg-amber-50 p-4 sm:p-5 flex gap-3">
          <Icon name="alert" className="w-5 h-5 text-amber-600 shrink-0 mt-0.5" />
          <div className="min-w-0">
            <p className="text-sm font-semibold text-amber-900">
              Supervisor note{draft.reviewed_at ? ` (${formatDate(draft.reviewed_at)})` : ""}
            </p>
            <p className="text-sm text-amber-900/90 whitespace-pre-wrap break-words mt-1">
              {draft.review_note}
            </p>
          </div>
        </div>
      )}

      <div className="grid grid-cols-1 xl:grid-cols-12 gap-6 items-start">
        <fieldset disabled={readOnly || saving} className="xl:col-span-8 min-w-0 space-y-6">
          {/* Basics */}
          <Section id="sec-basics" icon="user" title="Basics" hint="How members will see and find this profile.">
            <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
              <Field
                id="display_name"
                label="Username"
                required
                error={showError("display_name") || (nameStatus === "taken" ? nameCheck.reason || "That username is already taken." : undefined)}
                hint="3 to 30 characters: letters, numbers, _ . -"
              >
                <div className="relative">
                  <input
                    {...textProps("display_name")}
                    maxLength={30}
                    autoComplete="off"
                    placeholder="e.g. sunny_jess"
                    className={`${INPUT} ${borderFor(showError("display_name") || nameStatus === "taken")} pr-28`}
                  />
                  {nameStatus && (
                    <span
                      className={`absolute right-3 top-1/2 -translate-y-1/2 inline-flex items-center gap-1 text-xs font-semibold ${
                        nameStatus === "available"
                          ? "text-emerald-600"
                          : nameStatus === "taken"
                            ? "text-red-600"
                            : "text-gray-400"
                      }`}
                    >
                      {nameStatus === "checking" && <Spinner className="w-3.5 h-3.5" />}
                      {nameStatus === "available" && <Icon name="check" className="w-3.5 h-3.5" />}
                      {nameStatus === "taken" && <Icon name="x" className="w-3.5 h-3.5" />}
                      {nameStatus === "checking"
                        ? "Checking"
                        : nameStatus === "available"
                          ? "Available"
                          : nameStatus === "taken"
                            ? "Taken"
                            : "Not checked"}
                    </span>
                  )}
                </div>
              </Field>
              <Field id="name" label="First name" hint="Optional. A real-sounding first name." error={showError("name")}>
                <input
                  {...textProps("name")}
                  maxLength={60}
                  placeholder="e.g. Jessica"
                  className={`${INPUT} ${borderFor(showError("name"))}`}
                />
              </Field>
              <Field id="age" label="Age" required error={showError("age")}>
                <input
                  {...textProps("age")}
                  type="number"
                  inputMode="numeric"
                  min={18}
                  max={99}
                  placeholder="18 to 99"
                  className={`${INPUT} ${borderFor(showError("age"))}`}
                />
              </Field>
              <Field id="gender" label="Gender" required error={showError("gender")}>
                <SelectInput
                  id="gender"
                  value={form.gender}
                  onChange={(gender) => update({ gender })}
                  options={GENDERS}
                />
              </Field>
            </div>
          </Section>

          {/* Location */}
          <Section id="sec-location" icon="pin" title="Location" hint="Members are matched with profiles near them.">
            <div className="grid grid-cols-1 sm:grid-cols-3 gap-4">
              <Field id="country" label="Country" required error={showError("country")}>
                <SelectInput
                  id="country"
                  value={form.country}
                  onChange={setCountry}
                  options={COUNTRIES.map((c) => ({ value: c.code, label: c.label }))}
                />
              </Field>
              <Field
                id="state"
                label="State or region"
                required
                error={showError("state") || statesEntry?.error}
              >
                {readOnly ? (
                  <input id="input-state" value={form.state} readOnly className={`${INPUT} border-gray-200`} />
                ) : (
                  <SelectInput
                    id="state"
                    value={form.state}
                    onChange={setState}
                    placeholder={statesEntry ? "Choose..." : "Loading..."}
                    options={[
                      // keep a saved value visible even if it is not in the list
                      ...(form.state && statesEntry && !selectedState ? [form.state] : []),
                      ...states.map((s) => s.state_name),
                    ]}
                    error={showError("state")}
                  />
                )}
              </Field>
              <Field
                id="city"
                label="City"
                required
                error={showError("city") || citiesEntry?.error}
              >
                {readOnly ? (
                  <input id="input-city" value={form.city} readOnly className={`${INPUT} border-gray-200`} />
                ) : (
                  <SelectInput
                    id="city"
                    value={form.city}
                    onChange={setCity}
                    placeholder={
                      !form.state
                        ? "Choose a state first"
                        : citiesEntry || !selectedState
                          ? "Choose..."
                          : "Loading..."
                    }
                    options={[
                      ...(form.city && !cities.some((c) => c.city_name === form.city) ? [form.city] : []),
                      ...cities.map((c) => c.city_name),
                    ]}
                    error={showError("city")}
                  />
                )}
              </Field>
            </div>
          </Section>

          {/* About */}
          <Section id="sec-about" icon="note" title="About" hint="A short headline plus a longer description.">
            <div className="space-y-4">
              <Field
                id="bio"
                label="Headline"
                required
                error={showError("bio")}
                counter={<Counter value={form.bio.length} max={300} />}
              >
                <textarea
                  {...textProps("bio")}
                  rows={2}
                  maxLength={300}
                  placeholder="One or two sentences shown on the profile card."
                  className={`${TEXTAREA} ${borderFor(showError("bio"))}`}
                />
              </Field>
              <Field
                id="about"
                label="Description"
                error={showError("about")}
                counter={<Counter value={form.about.length} max={2000} />}
              >
                <textarea
                  {...textProps("about")}
                  rows={6}
                  maxLength={2000}
                  placeholder="Personality, hobbies, what a good first message looks like..."
                  className={`${TEXTAREA} ${borderFor(showError("about"))}`}
                />
              </Field>
            </div>
          </Section>

          {/* Appearance */}
          <Section id="sec-appearance" icon="eye" title="Appearance">
            <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-4">
              <Field id="height" label="Height" error={showError("height")}>
                <SelectInput
                  id="height"
                  value={form.height}
                  onChange={(height) => update({ height })}
                  placeholder="Not set"
                  options={HEIGHT_OPTIONS}
                  error={showError("height")}
                />
              </Field>
              <Field id="body_type" label="Body type">
                <SelectInput id="body_type" value={form.body_type} onChange={(body_type) => update({ body_type })} placeholder="Not set" options={BODY_TYPES} />
              </Field>
              <Field id="hair_color" label="Hair color">
                <SelectInput id="hair_color" value={form.hair_color} onChange={(hair_color) => update({ hair_color })} placeholder="Not set" options={HAIR_COLORS} />
              </Field>
              <Field id="eye_color" label="Eye color">
                <SelectInput id="eye_color" value={form.eye_color} onChange={(eye_color) => update({ eye_color })} placeholder="Not set" options={EYE_COLORS} />
              </Field>
            </div>
          </Section>

          {/* Lifestyle */}
          <Section id="sec-lifestyle" icon="home" title="Lifestyle">
            <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
              <Field id="marital_status" label="Marital status">
                <SelectInput id="marital_status" value={form.marital_status} onChange={(marital_status) => update({ marital_status })} placeholder="Not set" options={MARITAL_STATUSES} />
              </Field>
              <Field id="transportation" label="Transportation">
                <SelectInput id="transportation" value={form.transportation} onChange={(transportation) => update({ transportation })} placeholder="Not set" options={TRANSPORTATION} />
              </Field>
            </div>
            <div className="mt-5 flex flex-wrap gap-x-8 gap-y-4">
              <YesNo label="Tattoos" value={form.tattoo} onChange={(tattoo) => update({ tattoo })} />
              <YesNo label="Piercings" value={form.piercing} onChange={(piercing) => update({ piercing })} />
              <YesNo label="Smoker" value={form.smoker} onChange={(smoker) => update({ smoker })} />
            </div>
          </Section>

          {/* Looking for */}
          <Section id="sec-looking" icon="heart" title="Looking for">
            <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
              <Field id="looking_for" label="Interested in" required error={showError("looking_for")}>
                <SelectInput id="looking_for" value={form.looking_for} onChange={(looking_for) => update({ looking_for })} options={LOOKING_FOR} />
              </Field>
              <Field id="looking_age" label="Age range" required error={lookingAgeError}>
                <div className="flex items-center gap-2">
                  <input
                    id="input-looking_age"
                    type="number"
                    inputMode="numeric"
                    min={18}
                    max={99}
                    value={form.looking_min_age}
                    onChange={(e) => update({ looking_min_age: e.target.value })}
                    onBlur={() => touch("looking_age")}
                    aria-label="Minimum age"
                    className={`${INPUT} ${borderFor(lookingAgeError)}`}
                  />
                  <span className="text-sm text-gray-400 shrink-0">to</span>
                  <input
                    type="number"
                    inputMode="numeric"
                    min={18}
                    max={99}
                    value={form.looking_max_age}
                    onChange={(e) => update({ looking_max_age: e.target.value })}
                    onBlur={() => touch("looking_age")}
                    aria-label="Maximum age"
                    className={`${INPUT} ${borderFor(lookingAgeError)}`}
                  />
                </div>
              </Field>
              <Field id="relationship" label="Relationship status line" hint='Optional, e.g. "Open to chat".' error={showError("relationship")}>
                <input
                  {...textProps("relationship")}
                  maxLength={60}
                  placeholder="Open to chat"
                  className={`${INPUT} ${borderFor(showError("relationship"))}`}
                />
              </Field>
              <div className="min-w-0">
                <p className="text-sm font-medium text-gray-700 mb-1.5">Relationship goals</p>
                <div className="flex flex-wrap gap-2">
                  {RELATIONSHIP_GOALS.map((goal) => (
                    <Chip
                      key={goal.value}
                      active={form.relationship_goals.includes(goal.value)}
                      onClick={() => toggleInList("relationship_goals", goal.value)}
                    >
                      {goal.label}
                    </Chip>
                  ))}
                </div>
              </div>
            </div>
          </Section>

          {/* Interests */}
          <Section
            id="sec-interests"
            icon="sparkles"
            title="Interests"
            hint={`Pick up to ${LIMITS.interests}. ${form.interests.length} selected.`}
          >
            <div id="field-interests" className="scroll-mt-24">
              <div className="flex flex-wrap gap-2">
                {INTEREST_OPTIONS.map((tag) => (
                  <Chip key={tag} active={form.interests.includes(tag)} onClick={() => toggleInterest(tag)}>
                    {tag}
                  </Chip>
                ))}
                {form.interests
                  .filter((tag) => !INTEREST_OPTIONS.includes(tag))
                  .map((tag) => (
                    <Chip key={tag} active removable onClick={() => toggleInList("interests", tag)}>
                      {tag}
                    </Chip>
                  ))}
              </div>
              {!readOnly && (
                <div className="mt-4 flex gap-2 max-w-md">
                  <input
                    value={customInterest}
                    onChange={(e) => setCustomInterest(e.target.value)}
                    onKeyDown={(e) => {
                      if (e.key === "Enter") {
                        e.preventDefault();
                        addCustomInterest();
                      }
                    }}
                    maxLength={40}
                    placeholder="Add your own interest"
                    aria-label="Custom interest"
                    className={`${INPUT} border-gray-200`}
                  />
                  <button
                    type="button"
                    onClick={addCustomInterest}
                    disabled={!customInterest.trim() || form.interests.length >= LIMITS.interests}
                    className="h-11 px-4 rounded-xl border border-gray-200 bg-white text-sm font-medium text-gray-700 hover:bg-gray-50 transition flex items-center gap-1.5 shrink-0 disabled:opacity-50 disabled:cursor-not-allowed"
                  >
                    <Icon name="plus" />
                    Add
                  </button>
                </div>
              )}
              {showError("interests") && (
                <p className="mt-2 text-xs font-medium text-red-600">{showError("interests")}</p>
              )}
            </div>
          </Section>

          {/* Photos */}
          <Section
            id="sec-photos"
            icon="photo"
            title="Photos"
            hint="JPG, PNG or WebP, up to 5 MB each."
          >
            <div className="space-y-6">
              <PhotoGroup
                fieldId="image_url"
                label="Main photo (required)"
                hint="Shown on the profile card and in search."
                photos={form.image_url ? [form.image_url] : []}
                pending={uploading.main}
                max={1}
                multiple={false}
                tall
                readOnly={readOnly}
                onAdd={(files) => addPhotos("main", files.slice(0, 1))}
                onRemove={(url) => removePhoto("main", url)}
                error={photoErrors.main || showError("image_url")}
              />
              <div className="h-px bg-gray-100" />
              <PhotoGroup
                fieldId="photos"
                label="Gallery"
                hint="Public photos members can browse."
                photos={form.photos}
                pending={uploading.gallery}
                max={LIMITS.gallery}
                readOnly={readOnly}
                onAdd={(files) => addPhotos("gallery", files)}
                onRemove={(url) => removePhoto("gallery", url)}
                error={photoErrors.gallery || showError("photos")}
              />
              <div className="h-px bg-gray-100" />
              <PhotoGroup
                fieldId="private_photos"
                label="Private photos"
                hint="Not shown on the profile. Operators can send these in chats."
                photos={privatePhotos}
                pending={uploading.private}
                max={LIMITS.private}
                readOnly={readOnly}
                onAdd={(files) => addPhotos("private", files)}
                onRemove={(url) => removePhoto("private", url)}
                error={photoErrors.private || showError("private_photos")}
              />
            </div>
          </Section>
        </fieldset>

        {/* Live preview (wide screens) */}
        <aside className="hidden xl:block xl:col-span-4 sticky top-20 space-y-4 min-w-0">
          <p className="text-xs font-semibold uppercase tracking-[0.15em] text-gray-500 flex items-center gap-1.5">
            <Icon name="eye" className="w-3.5 h-3.5" />
            Preview
          </p>
          <ProfilePreview form={form} galleryCount={form.photos.length} />
          {!readOnly && <Checklist errors={errors} />}
        </aside>
      </div>

      {/* Submit bar */}
      {!readOnly && (
        <div className="sticky bottom-0 z-20 mt-6 -mx-4 sm:mx-0 px-4 sm:px-0 pb-4 pt-2 bg-gradient-to-t from-[#f7f3f5] via-[#f7f3f5] to-transparent">
          <div className={`${CARD} p-4 flex flex-col sm:flex-row sm:items-center gap-3`}>
            <div className="flex-1 min-w-0 text-sm">
              {serverError ? (
                <p className="text-red-600 font-medium flex items-start gap-1.5">
                  <Icon name="alert" className="w-4 h-4 shrink-0 mt-0.5" />
                  <span className="break-words">{serverError}</span>
                </p>
              ) : isUploading ? (
                <p className="text-gray-500 flex items-center gap-2">
                  <Spinner className="w-4 h-4 text-primary" />
                  Waiting for photos to finish uploading...
                </p>
              ) : (
                <p className="text-gray-500">
                  {countryLabel(form.country)}
                  {form.city ? ` · ${form.city}` : ""}
                  {" · "}
                  {form.photos.length + (form.image_url ? 1 : 0)} public,{" "}
                  {privatePhotos.length} private photos
                </p>
              )}
            </div>
            <div className="flex gap-2 shrink-0">
              {onCancel && (
                <button
                  type="button"
                  onClick={onCancel}
                  disabled={saving}
                  className="h-11 px-4 rounded-xl border border-gray-200 bg-white text-sm font-medium text-gray-700 hover:bg-gray-50 transition disabled:opacity-50"
                >
                  Cancel
                </button>
              )}
              <button
                type="submit"
                disabled={busy}
                className="h-11 px-5 rounded-xl bg-primary text-white text-sm font-semibold hover:bg-primary-600 transition flex items-center justify-center gap-2 disabled:opacity-60 disabled:cursor-not-allowed flex-1 sm:flex-none"
              >
                {saving ? <Spinner className="w-4 h-4" /> : <Icon name="send" />}
                {saving ? "Saving..." : draftId ? "Resubmit for review" : "Submit for review"}
              </button>
            </div>
          </div>
        </div>
      )}
    </form>
  );
}
