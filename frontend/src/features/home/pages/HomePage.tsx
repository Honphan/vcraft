import * as React from 'react'
import { SHOWCASE_ARTWORKS, SHOWCASE_NEWS, SHOWCASE_WORKSHOPS } from '@/data/dongHoShowcase'
import { useArtworks } from '@/features/artworks/hooks'
import { CraftProcessSection } from '@/features/home/components/CraftProcessSection'
import { FeaturedCollectionSection } from '@/features/home/components/FeaturedCollectionSection'
import { HeroSection } from '@/features/home/components/HeroSection'
import { NewsAndRfqSection } from '@/features/home/components/NewsAndRfqSection'
import { NguSacSection } from '@/features/home/components/NguSacSection'
import { VillageStorySection } from '@/features/home/components/VillageStorySection'
import { WorkshopsSection } from '@/features/home/components/WorkshopsSection'
import { useNewsList } from '@/features/news/hooks'
import { useWorkshops } from '@/features/workshops/hooks'

export default function HomePage() {
  const artworksQuery = useArtworks({ limit: 12 })
  const workshopsQuery = useWorkshops({ limit: 8 })
  const newsQuery = useNewsList({ limit: 6 })

  const allArtworks = React.useMemo(() => {
    const live = artworksQuery.data?.items
    return live && live.length > 0 ? live : SHOWCASE_ARTWORKS
  }, [artworksQuery.data])

  const allWorkshops = React.useMemo(() => {
    const live = workshopsQuery.data?.items
    return live && live.length > 0 ? live : SHOWCASE_WORKSHOPS
  }, [workshopsQuery.data])

  const allNews = React.useMemo(() => {
    const live = newsQuery.data?.items
    return live && live.length > 0 ? live : SHOWCASE_NEWS
  }, [newsQuery.data])

  const heroArtwork =
    allArtworks.find((a) => a.slug === 'ga-dai-cat') ?? allArtworks[0] ?? SHOWCASE_ARTWORKS[2]
  const heroWorkshop =
    allWorkshops.find((w) => w.id === heroArtwork.workshopId) ??
    allWorkshops[0] ??
    SHOWCASE_WORKSHOPS[1]
  const totalArtworksCount = artworksQuery.data?.meta.total ?? allArtworks.length

  return (
    <div>
      <HeroSection heroArtwork={heroArtwork} heroWorkshop={heroWorkshop} />
      <VillageStorySection />
      <FeaturedCollectionSection artworks={allArtworks} totalCount={totalArtworksCount} />
      <CraftProcessSection />
      <NguSacSection />
      <section id="lien-he" className="border-t border-border bg-muted py-20 lg:py-28">
        <div className="mx-auto max-w-[1400px] px-5 sm:px-10">
          <WorkshopsSection workshops={allWorkshops} />
          <NewsAndRfqSection news={allNews} />
        </div>
      </section>
    </div>
  )
}
