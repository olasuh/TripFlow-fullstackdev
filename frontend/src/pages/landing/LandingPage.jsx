import { useLanguage, LanguageSwitch } from "../../shared/lib/i18n/language";
import { ArrowRight, CalendarRange, Check, Compass, MapPinned, UsersRound, WalletCards, } from "lucide-react";
import { Link } from "react-router";
import { useRef } from "react";
import { motion, useScroll, useTransform } from "motion/react";
import { useCoastalMotion } from "../../shared/lib/coastalMotion";
import { Brand } from "../../shared/ui/atoms/Brand";
import { buttonStyles } from "../../shared/ui/atoms/Button";
const features = [
    {
        icon: CalendarRange,
        num: "01",
        title: "Rencana perjalanan",
        description: "Satukan tujuan, tanggal, dan detail perjalanan dalam satu tempat yang tertata.",
    },
    {
        icon: MapPinned,
        num: "02",
        title: "Itinerary lebih rapi",
        description: "Rencanakan kegiatan harian agar semua orang tahu apa yang akan dilakukan.",
    },
    {
        icon: WalletCards,
        num: "03",
        title: "Keuangan pribadi",
        description: "Siapkan anggaran dan catat pengeluaran tanpa mencampurkannya dengan biaya kelompok.",
    },
    {
        icon: UsersRound,
        num: "04",
        title: "Biaya bersama",
        description: "Bagi pengeluaran, pantau tagihan, dan konfirmasi pembayaran bersama.",
    },
];
const steps = [
    {
        num: "01",
        title: "Buat perjalanan",
        description: "Mulai dari trip pribadi atau rencana bersama teman.",
    },
    {
        num: "02",
        title: "Susun semuanya",
        description: "Atur aktivitas, anggaran, dan pengeluaran dengan jelas.",
    },
    {
        num: "03",
        title: "Nikmati perjalanannya",
        description: "Bawa rencana yang rapi dan biarkan momen berjalan.",
    },
];
export function LandingPage() {
  const { t: tr, language } = useLanguage();
  const { enter, reveal, reduced } = useCoastalMotion();
  const { scrollY } = useScroll();
  // Scroll-linked image movement stays inside the original photo frame.
  const photoScale = useTransform(scrollY, [0, 650], [1.08, 1.21]);
  const photoY = useTransform(scrollY, [0, 650], [0, 22]);
  // Independent closing photo: zoom during its own entry into the viewport.
  const ctaPhotoRef = useRef(null);
  const { scrollYProgress: ctaProgress } = useScroll({
    target: ctaPhotoRef,
    offset: ["start end", "end end"],
  });
  const ctaScale = useTransform(ctaProgress, [0, 1], [1, 1.25]);
  const heroLine = delay => enter({ duration: .7, distance: 34, delay });
    return (<div className="landing-pearl min-h-screen bg-[var(--canvas)] text-[var(--text)]">
      <a href="#main-content" className="skip-link">{tr("Langsung ke konten")}</a>

      {/* Navigasi publik */}
      <header className="landing-navbar sticky top-0 z-50 border-b border-[var(--border)] bg-[var(--canvas)]/95 backdrop-blur-xl">
        <div className="landing-nav-inner mx-auto flex min-h-[76px] max-w-[1300px] flex-wrap items-center justify-between gap-2 px-4 py-2 sm:px-8 lg:px-12">
          <Brand />

          <nav aria-label={tr("Navigasi situs")} className="hidden items-center gap-9 md:flex">
            <a href="#fitur" className="text-sm font-semibold text-[var(--muted)] transition hover:text-[var(--text)]">{tr("Fitur")}</a>
            <a href="#cara-kerja" className="text-sm font-semibold text-[var(--muted)] transition hover:text-[var(--text)]">{tr("Cara kerja")}</a>
          </nav>

          <div className="landing-nav-actions flex flex-wrap items-center gap-1 sm:gap-3">
            <LanguageSwitch />
            <Link to="/login" className="landing-login-link inline-flex min-h-11 items-center px-1 text-sm font-semibold no-underline hover:no-underline">{tr("Masuk")}</Link>
            <Link to="/register" className={buttonStyles({ size: "sm" })}>
              <span className="sm:hidden">{tr("Daftar")}</span>
              <span className="hidden sm:inline">{tr("Mulai sekarang")}</span>
              <ArrowRight size={15} aria-hidden="true"/>
            </Link>
          </div>
        </div>
      </header>

      <main id="main-content">
        {/* Hero */}
        <section className="landing-hero mx-auto grid max-w-[1300px] items-center gap-7 px-4 pb-12 pt-8 sm:px-8 md:pb-24 md:pt-16 lg:grid-cols-[.91fr_1.09fr] lg:gap-12 lg:px-12 lg:pb-20 lg:pt-12">
          <div className="max-w-[590px]">
            <motion.div {...enter({ duration: .55, distance: 16 })} className="landing-eyebrow mb-5 inline-flex items-center gap-2 rounded-full border border-[var(--border)] bg-[var(--surface)] px-4 py-2 text-xs font-semibold tracking-wide">
              <span className="size-2 rounded-full bg-[var(--text)]"/>{tr("Perjalanan yang lebih terarah")}
            </motion.div>

            <h1 className="text-[clamp(2rem,4.8vw,4.5rem)] font-extrabold leading-[1.12] tracking-[-.055em]"><motion.span className="inline-block" {...heroLine(.08)}>{tr("Pergi lebih jauh.")}</motion.span><br />
              <motion.span className="inline-block font-editorial italic font-normal tracking-[-.055em]" {...heroLine(.19)}>{tr("Rencanakan")}</motion.span>
              <br /><motion.span className="inline-block" {...heroLine(.30)}>{tr("lebih mudah.")}</motion.span></h1>

            <motion.p {...heroLine(.38)} className="landing-hero-copy mt-7 max-w-[480px] text-[15px] leading-8 text-[var(--muted)] sm:text-[16px]">{tr("Dari itinerary hingga urusan biaya bersama, TripFlow membantu setiap perjalanan terasa lebih tertata—supaya waktumu dipakai untuk menikmati momen.")}</motion.p>

            <motion.div {...heroLine(.46)} className="landing-hero-actions mt-7 flex flex-wrap items-center gap-3">
              <Link to="/register" className={buttonStyles({ size: "lg" })}>{tr("Rencanakan perjalanan")}<ArrowRight size={17} aria-hidden="true"/>
              </Link>
              <a href="#fitur" className={buttonStyles({ variant: "ghost", size: "lg" })}>{tr("Lihat fitur")}</a>
            </motion.div>

            <motion.div {...heroLine(.52)} className="landing-checklist mt-12 flex flex-wrap gap-5 border-t border-[var(--border)] pt-6 text-xs text-[var(--muted)]">
              <span className="inline-flex items-center gap-2">
                <Check size={16} aria-hidden="true"/>{tr("Trip pribadi & kelompok")}</span>
              <span className="inline-flex items-center gap-2">
                <Check size={16} aria-hidden="true"/>{tr("Itinerary & anggaran")}</span>
            </motion.div>
          </div>

          <motion.div className="relative min-w-0 lg:pl-1" {...enter({ duration: .85, distance: 32, delay: .16 })}>
            <div role="img" aria-label={language === "en" ? "Sandy beach, green coastal hills and blue sea in Sumba" : "Pantai berpasir, perbukitan pesisir hijau, dan laut biru di Sumba"} className="landing-hero-photo bg-travel-hero relative aspect-[5/4] overflow-hidden rounded-2xl sm:aspect-[5/4] lg:aspect-[4/4.5]">
              <motion.div aria-hidden="true" data-coastal-motion="hero-photo" className="coastal-photo-media" style={reduced ? undefined : { scale: photoScale, y: photoY }}/>
              <div className="landing-photo-label absolute left-6 top-6 inline-flex items-center gap-2 rounded-full border border-white/40 bg-black/50 px-4 py-2 text-[11px] font-semibold text-white backdrop-blur-md">
                <Compass size={15} aria-hidden="true"/>{tr("FIND YOUR WAY")}</div>

              <div className="landing-photo-caption absolute inset-x-6 bottom-7 text-white sm:inset-x-9 sm:bottom-9">
                <p className="mb-2 text-xs font-semibold uppercase tracking-[.22em] text-white/80">Sumba, Indonesia</p>
                <p className="font-editorial text-2xl sm:text-4xl">{tr("Mulai dari sebuah rencana.")}</p>
              </div>
            </div>
          </motion.div>
        </section>

        {/* Fitur utama */}
        <section id="fitur" className="landing-features border-y border-[var(--border)] bg-[var(--surface)] py-20 sm:py-28">
          <div className="mx-auto max-w-[1300px] px-5 sm:px-8 lg:px-12">
            <motion.div {...reveal({ distance: 32 })} className="landing-section-intro mb-12 flex flex-wrap items-end justify-between gap-6">
              <div>
                <p className="mb-4 text-xs font-bold uppercase tracking-[.23em] text-[var(--muted)]">{tr("DIRANCANG UNTUK PERJALANANMU")}</p>
                <h2 className="max-w-[690px] text-3xl font-extrabold leading-tight tracking-[-.05em] sm:text-5xl">{tr("Semua yang kamu butuhkan.")}<br />
                  <span className="font-editorial italic font-normal">{tr("Tanpa yang merepotkan.")}</span>
                </h2>
              </div>
              <p className="max-w-[310px] text-sm leading-7 text-[var(--muted)]">{tr("Satu ruang untuk merancang, mengatur, dan menikmati perjalanan bersama.")}</p>
            </motion.div>

            <div className="grid gap-3 sm:grid-cols-2 lg:grid-cols-4">
              {features.map(({ icon: Icon, num, title, description }, index) => (<motion.article key={num} {...reveal({ delay: index * .12 })} className="landing-feature-card group flex min-w-0 min-h-[220px] flex-col rounded-2xl border border-[var(--border)] bg-[var(--canvas)] p-6 transition-colors hover:border-[var(--muted)]">
                  <div className="landing-feature-meta flex items-start justify-between">
                    <span className="flex size-12 items-center justify-center rounded-xl bg-[var(--surface)]">
                      <Icon size={21} strokeWidth={1.75} aria-hidden="true"/>
                    </span>
                    <span className="text-xs text-[var(--muted)]">{num}</span>
                  </div>
                  <div className="landing-feature-copy mt-5">
                    <h3 className="text-lg font-bold tracking-tight">
                      {tr(title)}
                    </h3>
                    <p className="mt-3 text-sm leading-6 text-[var(--muted)]">
                      {tr(description)}
                    </p>
                  </div>
                </motion.article>))}
            </div>
          </div>
        </section>

        {/* Cara kerja */}
        <section id="cara-kerja" className="landing-steps mx-auto max-w-[1300px] px-5 py-20 sm:px-8 sm:py-28 lg:px-12">
          <div className="landing-steps-grid grid items-start gap-12 lg:grid-cols-[.8fr_1.2fr] lg:gap-24">
            <motion.div {...reveal()}>
              <p className="mb-4 text-xs font-bold uppercase tracking-[.23em] text-[var(--muted)]">{tr("CARA KERJA")}</p>
              <h2 className="text-4xl font-extrabold leading-tight tracking-[-.055em] sm:text-5xl">{tr("Tiga langkah.")}<br />
                <span className="font-editorial italic font-normal">{tr("Banyak cerita.")}</span>
              </h2>
              <p className="mt-5 max-w-sm text-sm leading-7 text-[var(--muted)]">{tr("Rencanakan bersama lebih mudah, dengan ruang untuk setiap detail yang penting.")}</p>
            </motion.div>

            <div className="border-t border-[var(--border)]">
              {steps.map((step, index) => (<motion.div key={step.num} {...reveal({ delay: index * .12 })} className="landing-step grid grid-cols-[48px_minmax(0,1fr)] items-start gap-4 border-b border-[var(--border)] py-7 sm:grid-cols-[70px_minmax(0,1fr)]">
                  <span className="font-editorial text-3xl text-[var(--muted)]">
                    {step.num}
                  </span>
                  <div>
                    <h3 className="text-lg font-bold">{tr(step.title)}</h3>
                    <p className="mt-2 text-sm leading-6 text-[var(--muted)]">
                      {tr(step.description)}
                    </p>
                  </div>
                </motion.div>))}
            </div>
          </div>
        </section>

        {/* Ajakan penutup */}
        <section className="landing-cta-section mx-auto max-w-[1300px] px-5 pb-20 sm:px-8 sm:pb-28 lg:px-12">
          <motion.div {...reveal()} className="landing-cta relative grid overflow-hidden rounded-[26px] bg-[#171719] text-white md:grid-cols-[1fr_.76fr]">
            <div className="landing-cta-copy relative z-10 px-7 py-16 sm:px-12 sm:py-20">
              <p className="landing-cta-label mb-5 text-xs font-bold uppercase tracking-[.22em] text-zinc-400">{tr("BERSIAP UNTUK CERITA BARU?")}</p>
              <h2 className="max-w-xl text-4xl font-extrabold leading-tight tracking-[-.05em] sm:text-5xl">{tr("Perjalanan indah dimulai dari")}{" "}
                <span className="font-editorial italic font-normal">{tr("rencana sederhana.")}</span>
              </h2>
              <p className="landing-cta-description mt-5 max-w-sm text-sm leading-7 text-zinc-300">{tr("Mulai siapkan perjalanan berikutnya dengan TripFlow.")}</p>
              <Link to="/register" className="landing-cta-button mt-8 inline-flex min-h-12 items-center gap-2 rounded-xl bg-white px-6 text-sm font-bold text-zinc-950 transition hover:bg-zinc-200 focus-visible:outline-2 focus-visible:outline-offset-2">{tr("Mulai sekarang")}<ArrowRight size={17}/>
              </Link>
            </div>
            <div ref={ctaPhotoRef} className="landing-cta-photo bg-travel-detail relative overflow-hidden min-h-[260px] md:min-h-full" role="img" aria-label={language === "en" ? "Rocky coast and calm blue sea at Mandorak Beach" : "Tebing karang dan laut biru yang tenang di Pantai Mandorak"}>
              <motion.div aria-hidden="true" data-coastal-motion="cta-photo" className="coastal-photo-media" style={reduced ? undefined : { scale: ctaScale }}/>
            </div>
          </motion.div>
        </section>
      </main>

      {/* Footer */}
      <footer className="border-t border-[var(--border)]">
        <div className="landing-footer-inner mx-auto flex max-w-[1300px] flex-col justify-between gap-6 px-5 py-9 sm:flex-row sm:items-center sm:px-8 lg:px-12">
          <div>
            <Brand />
            <p className="mt-2 text-xs text-[var(--muted)]">{tr("Rencanakan lebih baik, nikmati lebih banyak.")}</p>
          </div>
          <div className="flex flex-wrap items-center gap-5 text-xs font-medium text-[var(--muted)]">
            <a href="#fitur" className="hover:text-[var(--text)]">{tr("Fitur")}</a>
            <a href="#cara-kerja" className="hover:text-[var(--text)]">{tr("Cara kerja")}</a>
          </div>
          <p className="text-xs text-[var(--muted)]">
            © {new Date().getFullYear()} TripFlow
          </p>
        </div>
        <p className="landing-photo-credits mx-auto max-w-[1300px] px-5 pb-5 text-xs leading-6 sm:px-8 lg:px-12">
          {language === "en" ? "Photography: " : "Fotografi: "}
          <a href="https://www.pexels.com/photo/beach-on-sea-shore-23408174/" target="_blank" rel="noopener noreferrer">Maria Clariza Barba / Pexels</a>
          {" ("}<a href="https://www.pexels.com/license/" target="_blank" rel="noopener noreferrer">Pexels License</a>{"); "}
          <a href="https://commons.wikimedia.org/wiki/File:Pantai_Mandorak,_Sumba_Barat_Daya.jpg" target="_blank" rel="noopener noreferrer">Zahrasrtn / Wikimedia Commons</a>
          {" ("}<a href="https://creativecommons.org/licenses/by-sa/4.0/" target="_blank" rel="noopener noreferrer">CC BY-SA 4.0</a>{"). "}
          {language === "en" ? "Resized and converted to WebP; displayed with responsive cropping." : "Ukuran disesuaikan dan dikonversi ke WebP; ditampilkan dengan crop responsif."}
        </p>
      </footer>
    </div>);
}
