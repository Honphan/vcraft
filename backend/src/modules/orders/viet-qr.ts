/** Một trường EMVCo: mã, độ dài hai chữ số, giá trị. */
const field = (id: string, value: string) =>
  id + String(value.length).padStart(2, '0') + value;

/** CRC-16/CCITT-FALSE, theo quy định của EMVCo. */
export function crc16(input: string): string {
  let crc = 0xffff;
  for (const byte of Buffer.from(input, 'ascii')) {
    crc ^= byte << 8;
    for (let bit = 0; bit < 8; bit++)
      crc = crc & 0x8000 ? ((crc << 1) ^ 0x1021) & 0xffff : (crc << 1) & 0xffff;
  }
  return crc.toString(16).toUpperCase().padStart(4, '0');
}

/**
 * Nội dung mã VietQR chuyển khoản tới số tài khoản (NAPAS247).
 * Tạo ngay tại server, không gửi số tài khoản cho dịch vụ bên ngoài.
 */
export function vietQrPayload(transfer: {
  bin: string;
  accountNumber: string;
  /** Số tiền VND nguyên */
  amount: string;
  content: string;
}): string {
  const receiver =
    field('00', transfer.bin) + field('01', transfer.accountNumber);
  const body =
    field('00', '01') +
    field('01', '12') +
    field(
      '38',
      field('00', 'A000000727') +
        field('01', receiver) +
        field('02', 'QRIBFTTA'),
    ) +
    field('53', '704') +
    field('54', transfer.amount) +
    field('58', 'VN') +
    field('62', field('08', transfer.content)) +
    '6304';
  return body + crc16(body);
}
