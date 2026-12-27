import { useArtwork, useArtworks } from '@/features/artworks/hooks'
import { CraftProcessSection } from '@/features/home/components/CraftProcessSection'
import { FeaturedCollectionSection } from '@/features/home/components/FeaturedCollectionSection'
import { HeroSection } from '@/features/home/components/HeroSection'
import { NewsAndRfqSection } from '@/features/home/components/NewsAndRfqSection'
import { NguSacSection } from '@/features/home/components/NguSacSection'
import { VillageStorySection } from '@/features/home/components/VillageStorySection'
import { WorkshopsSection } from '@/features/home/components/WorkshopsSection'
import { useNewsList } from '@/features/news/hooks'
import { useWorkshops } from '@/features/workshops/hooks'
import { usePageTitle } from '@/hooks/usePageTitle'

/** Bức tranh ưu tiên cho khung lớn đầu trang; gọi trực tiếp theo slug để luôn hiện đúng Gà Đại Cát. */
const HERO_SLUG = 'ga-dai-cat'

export default function HomePage() {
  usePageTitle()
  const artworks = useArtworks({ limit: 12 })
  const heroQuery = useArtwork(HERO_SLUG)
  const workshops = useWorkshops({ limit: 4 })
  const news = useNewsList({ limit: 3 })
  const items = artworks.data?.items
  const heroArtwork = heroQuery.data ?? items?.find((a) => a.slug === HERO_SLUG)

  return (
    <div>
      <HeroSection artwork={heroArtwork} />
      <VillageStorySection />
      <FeaturedCollectionSection totalCount={artworks.data?.meta.total} />
      <CraftProcessSection />
      <NguSacSection />
      <section id="lien-he" className="border-t border-border bg-muted py-20 lg:py-28">
        <div className="mx-auto max-w-[1400px] px-5 sm:px-10">
          <WorkshopsSection query={workshops} />
          <NewsAndRfqSection query={news} />
        </div>
      </section>
    </div>
  )
}
