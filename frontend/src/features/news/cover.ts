import { NEWS_EXTRA_BY_SLUG } from '@/data/editorial'
import { imageVariant } from '@/lib/format'
import type { NewsPost } from '@/types/api'

/** Ảnh bìa ban quản lý tải lên, không có thì lấy ảnh biên soạn sẵn theo slug. */
export function newsCoverUrl(post: NewsPost, variant: 'thumb' | 'medium' | 'large'): string | undefined {
  return imageVariant(post.coverUrl, variant) ?? NEWS_EXTRA_BY_SLUG[post.slug]?.coverUrl
}
