import assert from 'node:assert/strict';
import test from 'node:test';
import { isFaqOnly } from '../scripts/pages-features.mjs';

const empty = {
  contact: { phone: '', address: { uk: '', en: '' } },
  leadEndpoint: '', privacy: {}, terms: {}, equipmentPublished: false,
  videos: [], photos: [], partners: [],
};

await test('Pages restores optional sections as soon as content is supplied', () => {
  assert.equal(isFaqOnly(empty), true);
  for (const content of [
    { contact: { ...empty.contact, phone: '123' } },
    { contact: { address: { en: 'Address' } } },
    { leadEndpoint: 'https://example.com' }, { privacy: { uk: 'Policy' } },
    { terms: { en: 'Terms' } }, { equipmentPublished: true },
    { photos: [{}] }, { videos: [{}] }, { partners: [{}] },
  ]) {
    assert.equal(isFaqOnly({ ...empty, ...content }), false);
  }
});
