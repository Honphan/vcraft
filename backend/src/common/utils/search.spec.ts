import { foldVietnamese } from './search.js';

it.each([
  ['Đám cưới CHUỘT', 'dam cuoi chuot'],
  ['  Lợn đàn ', 'lon dan'],
  ['Ỷ Thiên 2026', 'y thien 2026'],
])('bỏ dấu "%s"', (input, expected) => {
  expect(foldVietnamese(input)).toBe(expected);
});
