// Works out a member's real time zone from their country and state/province,
// so operators see the member's local time (not their own computer's).
// States can be stored as full names ("Texas") or abbreviations ("TX").
// For the few states split across zones, the zone most people live in is used.

// [time zone, [names and abbreviations...]]
const US_STATES = [
  ["America/New_York", [
    "Connecticut", "CT", "Delaware", "DE", "District of Columbia", "Washington DC", "DC",
    "Florida", "FL", "Georgia", "GA", "Maine", "ME", "Maryland", "MD",
    "Massachusetts", "MA", "New Hampshire", "NH", "New Jersey", "NJ",
    "New York", "NY", "North Carolina", "NC", "Ohio", "OH", "Pennsylvania", "PA",
    "Rhode Island", "RI", "South Carolina", "SC", "Vermont", "VT",
    "Virginia", "VA", "West Virginia", "WV",
  ]],
  ["America/Detroit", ["Michigan", "MI"]],
  ["America/Indiana/Indianapolis", ["Indiana", "IN"]],
  ["America/Kentucky/Louisville", ["Kentucky", "KY"]],
  ["America/Chicago", [
    "Alabama", "AL", "Arkansas", "AR", "Illinois", "IL", "Iowa", "IA",
    "Kansas", "KS", "Louisiana", "LA", "Minnesota", "MN", "Mississippi", "MS",
    "Missouri", "MO", "Nebraska", "NE", "North Dakota", "ND", "Oklahoma", "OK",
    "South Dakota", "SD", "Tennessee", "TN", "Texas", "TX", "Wisconsin", "WI",
  ]],
  ["America/Denver", [
    "Colorado", "CO", "Montana", "MT", "New Mexico", "NM", "Utah", "UT",
    "Wyoming", "WY",
  ]],
  ["America/Boise", ["Idaho", "ID"]],
  ["America/Phoenix", ["Arizona", "AZ"]],
  ["America/Los_Angeles", [
    "California", "CA", "Nevada", "NV", "Oregon", "OR", "Washington", "WA",
  ]],
  ["America/Anchorage", ["Alaska", "AK"]],
  ["Pacific/Honolulu", ["Hawaii", "HI"]],
];

const CA_PROVINCES = [
  ["America/Toronto", ["Ontario", "ON", "Quebec", "Québec", "QC"]],
  ["America/Vancouver", ["British Columbia", "BC"]],
  ["America/Edmonton", ["Alberta", "AB"]],
  ["America/Regina", ["Saskatchewan", "SK"]],
  ["America/Winnipeg", ["Manitoba", "MB"]],
  ["America/Halifax", [
    "Nova Scotia", "NS", "New Brunswick", "NB", "Prince Edward Island", "PE", "PEI",
  ]],
  ["America/St_Johns", ["Newfoundland and Labrador", "Newfoundland", "NL"]],
  ["America/Whitehorse", ["Yukon", "YT"]],
  ["America/Yellowknife", ["Northwest Territories", "NT"]],
  ["America/Iqaluit", ["Nunavut", "NU"]],
];

const AU_STATES = [
  ["Australia/Sydney", [
    "New South Wales", "NSW", "Australian Capital Territory", "ACT",
  ]],
  ["Australia/Melbourne", ["Victoria", "VIC"]],
  ["Australia/Hobart", ["Tasmania", "TAS"]],
  ["Australia/Brisbane", ["Queensland", "QLD"]],
  ["Australia/Adelaide", ["South Australia", "SA"]],
  ["Australia/Perth", ["Western Australia", "WA"]],
  ["Australia/Darwin", ["Northern Territory", "NT"]],
];

// Main zone for each country (used when the state isn't recognised)
const COUNTRY_DEFAULT = {
  US: "America/New_York",
  CA: "America/Toronto",
  AU: "Australia/Sydney",
  GB: "Europe/London",
  ZA: "Africa/Johannesburg",
};

const normalize = (value) =>
  String(value || "")
    .normalize("NFD")
    .replace(/[̀-ͯ]/g, "")
    .toLowerCase()
    .replace(/[^a-z ]/g, " ")
    .replace(/\s+/g, " ")
    .trim();

function buildLookup(table) {
  const lookup = new Map();
  for (const [zone, names] of table) {
    for (const name of names) lookup.set(normalize(name), zone);
  }
  return lookup;
}

const LOOKUPS = {
  US: buildLookup(US_STATES),
  CA: buildLookup(CA_PROVINCES),
  AU: buildLookup(AU_STATES),
};

export function getMemberTimeZone(country, state) {
  const code = String(country || "").toUpperCase();
  const lookup = LOOKUPS[code];

  if (lookup && state) {
    const key = normalize(state);
    if (lookup.has(key)) return lookup.get(key);

    // e.g. "New York State" or "Texas, USA": longest full name that appears
    let best = null;
    for (const [name, zone] of lookup) {
      if (name.length > 3 && ` ${key} `.includes(` ${name} `)) {
        if (!best || name.length > best.name.length) best = { name, zone };
      }
    }
    if (best) return best.zone;
  }

  return COUNTRY_DEFAULT[code] || null;
}

// "11:59:03 EST" in the member's zone, or null if we don't know it
export function formatMemberTime(timeZone, date = new Date()) {
  if (!timeZone) return null;
  try {
    // en-AU gives Australian zone names (AEST, AWST) instead of "GMT+10"
    const locale = timeZone.startsWith("Australia/") ? "en-AU" : "en-US";
    const parts = new Intl.DateTimeFormat(locale, {
      timeZone,
      hour: "2-digit",
      minute: "2-digit",
      second: "2-digit",
      hour12: false,
      timeZoneName: "short",
    }).formatToParts(date);
    const get = (type) => parts.find((p) => p.type === type)?.value || "";
    const hour = get("hour") === "24" ? "00" : get("hour");
    return `${hour}:${get("minute")}:${get("second")} ${get("timeZoneName")}`;
  } catch {
    return null;
  }
}
