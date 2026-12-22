import { expect, it } from 'vitest';
import { withImageType } from '../../src/utils';

it.each([
  ['alpenglow.WeBp', '', 'image/webp'],
  ['file.test.avif', 'application/octet-stream', 'image/avif'],
  ['scan.JPG', '', 'image/jpeg'],
  ['scan.jpeg', '', 'image/jpeg'],
  ['image.png', '', 'image/png'],
])('fills a missing image type for %s without changing the file data', async (name, type, expected) => {
  const file = new File(['contents'], name, { type, lastModified: 1234 });
  const result = withImageType(file);
  expect(result.type).toBe(expected);
  expect(result.name).toBe(name);
  expect(result.lastModified).toBe(1234);
  expect(await result.text()).toBe('contents');
});

it('preserves known types and leaves unsupported or ambiguous names alone', () => {
  for (const file of [
    new File([], 'image.webp', { type: 'image/jpeg' }),
    new File([], 'notes.png', { type: 'text/plain' }),
    new File([], 'file.webp.txt'),
    new File([], 'jpg'),
    new File([], 'unknown.svg'),
  ]) expect(withImageType(file)).toBe(file);
});
