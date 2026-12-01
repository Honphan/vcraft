/**
 * Lớp trừu tượng lưu file. Bản hiện tại: LocalStorageProvider (ghi ra đĩa).
 * Muốn chuyển sang Cloudinary/S3: viết class mới implements StorageProvider
 * rồi đổi useClass trong storage.module.ts — các module khác không phải sửa.
 */
export interface StoredFile {
  /** Khóa duy nhất của file (lưu vào cột cloudinary_public_id) */
  key: string;
  /** URL công khai để frontend hiển thị */
  url: string;
}

export interface StorageProvider {
  put(key: string, data: Buffer, contentType: string): Promise<StoredFile>;
  delete(key: string): Promise<void>;
  publicUrl(key: string): string;
}

export const STORAGE_PROVIDER = Symbol('STORAGE_PROVIDER');
