import { VILLAGE_TIMELINE } from '@/features/home/data/homeContent'
import { siteImage } from '@/lib/siteImage'

export function VillageStorySection() {
  return (
    <section id="lang-nghe" className="bg-background py-20 lg:py-28">
      <div className="mx-auto grid max-w-[1400px] items-start gap-12 px-5 sm:px-10 lg:grid-cols-12 lg:gap-16">
        <div className="lg:col-span-5">
          <div className="relative pb-16 sm:pb-20">
            <div className="overflow-hidden rounded-2xl border border-border bg-card p-2 shadow-[0_20px_45px_rgba(27,23,22,0.09)]">
              <img
                src={siteImage('craft/workshop-courtyard.webp')}
                alt="Sân gạch mái ngói xưởng làm tranh dân gian Đông Hồ tại Song Hồ"
                width={800}
                height={600}
                loading="lazy"
                className="aspect-[4/5] w-full rounded-xl object-cover"
              />
            </div>
            <div className="absolute right-0 bottom-0 w-3/5 overflow-hidden rounded-xl border-4 border-background bg-card shadow-[0_18px_36px_rgba(27,23,22,0.16)]">
              <img
                src={siteImage('craft/step-diep-paper.webp')}
                alt="Nghệ nhân chải lớp bột điệp óng ánh lên nền giấy dó"
                width={480}
                height={360}
                loading="lazy"
                className="aspect-[4/3] w-full object-cover"
              />
            </div>
          </div>
          <p className="mt-4 font-serif text-sm italic text-muted-foreground">
            Sân gạch mái ngói ven đê sông Đuống — nơi những thế hệ nghệ nhân Song Hồ gìn giữ nghề chải giấy điệp và in mộc bản thủ công.
          </p>
        </div>

        <div className="lg:col-span-7 lg:pl-6">
          <p className="editorial-eyebrow text-primary">Giới thiệu làng nghề</p>
          <h2 className="mt-3 max-w-xl font-serif text-3xl font-semibold leading-[1.22] text-balance sm:text-4xl lg:text-[2.75rem]">
            Bên bờ sông Đuống, <span className="whitespace-nowrap">một nghề</span> chưa bao giờ ngủ
          </h2>
          <p className="mt-5 max-w-[62ch] font-sans text-[17px] leading-[1.6] text-foreground/80">
            Tranh Đông Hồ không đơn thuần để treo trang trí; mỗi bức tranh là một câu chuyện kể về nếp sống, ước vọng no đủ và tiếng cười hóm hỉnh của người Việt vùng đồng bằng Bắc Bộ suốt hơn năm thế kỷ.
          </p>

          <ol className="mt-10 divide-y divide-border border-y border-border">
            {VILLAGE_TIMELINE.map((item) => (
              <li key={item.era} className="grid gap-3 py-6 sm:grid-cols-12 sm:gap-6">
                <span className="text-xs font-semibold tracking-[0.03em] text-primary sm:col-span-4 sm:pt-1">
                  {item.era}
                </span>
                <div className="sm:col-span-8">
                  <h3 className="font-serif text-xl font-semibold text-foreground">{item.title}</h3>
                  <p className="mt-1.5 font-sans text-base leading-[1.65] text-foreground/80">
                    {item.desc}
                  </p>
                </div>
              </li>
            ))}
          </ol>
        </div>
      </div>
    </section>
  )
}
