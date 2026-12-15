export function isFaqOnly(config) {
  const { address, ...contactFields } = config.contact;
  return ![
    ...Object.values(contactFields), ...Object.values(address), config.leadEndpoint,
    ...Object.values(config.privacy), ...Object.values(config.terms),
    config.photos.length, config.videos.length, config.partners.length, config.equipmentPublished,
  ].some(Boolean);
}
