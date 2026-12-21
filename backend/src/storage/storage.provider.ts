/** Khóa nội bộ và URL của một file đã lưu. */
export interface StoredFile {
  /** Khóa nội bộ của file */
  key: string;
  publicId?: string;
  /** URL công khai của ảnh trong album. */
  url: string;
}

export interface StorageProvider {
  putPrivate?(
    key: string,
    data: Buffer,
  ): Promise<Pick<StoredFile, 'key' | 'publicId'>>;
  readPrivate?(key: string): Promise<import('node:stream').Readable>;
  put(key: string, data: Buffer, contentType: string): Promise<StoredFile>;
  delete(key: string, authenticated?: boolean): Promise<void>;
  publicUrl(key: string): string;
}

export const STORAGE_PROVIDER = Symbol('STORAGE_PROVIDER');
