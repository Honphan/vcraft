import { slugify } from './slugify.js';

describe('slugify', () => {
  it('bỏ dấu tiếng Việt và chữ đ', () => {
    expect(slugify('Tranh Đám cưới chuột')).toBe('tranh-dam-cuoi-chuot');
  });

  it('gộp ký tự đặc biệt thành một dấu gạch', () => {
    expect(slugify('  Gà   mái -- đàn con!! ')).toBe('ga-mai-dan-con');
  });
});
