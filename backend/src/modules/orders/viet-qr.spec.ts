import { crc16, vietQrPayload } from './viet-qr.js';

it('tính CRC khớp mã mẫu trong tài liệu VietQR của NAPAS', () => {
  const sample =
    '00020101021238570010A00000072701270006970403011300110123456780208QRIBFTTA' +
    '530370454061800005802VN62340107NPS68690819thanh toan don hang6304';
  expect(crc16(sample)).toBe('2E2E');
});

it('tạo đúng cấu trúc VietQR kèm số tiền và nội dung', () => {
  const payload = vietQrPayload({
    bin: '970403',
    accountNumber: '0011012345678',
    amount: '180000',
    content: 'VC261227ABC234',
  });
  const body =
    '00020101021238570010A00000072701270006970403011300110123456780208QRIBFTTA' +
    '530370454061800005802VN62180814VC261227ABC2346304';
  expect(payload).toBe(body + crc16(body));
});
