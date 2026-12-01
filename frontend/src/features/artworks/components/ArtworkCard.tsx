import { Link } from 'react-router-dom'
import { formatVnd, imageVariant } from '@/lib/format'
import type { Artwork } from '@/types/api'

export function ArtworkCard({ artwork }: { artwork: Artwork }) {
  return (
    <Link to={`/artworks/${artwork.slug}`} className="group block">
      <div className="aspect-[3/4] overflow-hidden rounded-lg bg-muted">
        {artwork.coverUrl && (
          <img
            src={imageVariant(artwork.coverUrl, 'medium')}
            alt={artwork.title}
            loading="lazy"
            className="size-full object-cover transition-transform duration-500 group-hover:scale-105"
          />
        )}
      </div>
      <div className="mt-3">
        <h3 className="font-heading text-lg leading-snug group-hover:text-primary">{artwork.title}</h3>
        <p className="text-sm text-muted-foreground">{artwork.workshop?.name}</p>
        <p className="mt-1 text-sm font-medium">{formatVnd(artwork.displayPrice)}</p>
      </div>
    </Link>
  )
}
