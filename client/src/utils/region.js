// Best guess at the visitor's country, for "Where to Watch". The time zone comes first
// because many people in India run their browser in US English.
export const getRegion = () => {
  const zone = Intl.DateTimeFormat().resolvedOptions().timeZone;
  if (zone === 'Asia/Kolkata' || zone === 'Asia/Calcutta') return 'IN';
  return /-([A-Z]{2})$/.exec(navigator.language)?.[1] || 'US';
};

export const getRegionName = (region) => new Intl.DisplayNames(['en'], { type: 'region' }).of(region);
