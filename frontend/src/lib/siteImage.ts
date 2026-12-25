const SITE_IMAGES_URL = 'https://res.cloudinary.com/dq5jpjdgu/image/upload/v1/vcraft'

/** URL ảnh tĩnh của website trên Cloudinary (thư mục vcraft/artworks và vcraft/craft), ví dụ siteImage('craft/step-drying.webp'). */
export function siteImage(path: string): string {
  return `${SITE_IMAGES_URL}/${path}`
}
