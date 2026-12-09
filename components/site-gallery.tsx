"use client";

import { useEffect, useState, useCallback } from "react";

type GalleryItem = {
  src: string;
  title: string;
};

export const SITE_GALLERY: Record<string, GalleryItem[]> = {
  anipm: [
    { src: "/screenshots/anipm/01-home.jpg", title: "Home & Spotlight" },
    { src: "/screenshots/anipm/02-anime.jpg", title: "Anime Catalog" },
    { src: "/screenshots/anipm/03-watch.jpg", title: "Watch Together & Player" },
  ],
  animex: [
    { src: "/screenshots/animex/01-home.jpg", title: "Home & Trending" },
    { src: "/screenshots/animex/02-anime.jpg", title: "Series Detail" },
    { src: "/screenshots/animex/03-watch.jpg", title: "Episode Player" },
  ],
  anilight: [
    { src: "/screenshots/anilight/01-home.jpg", title: "Home Page" },
    { src: "/screenshots/anilight/02-anime.jpg", title: "Catalog View" },
    { src: "/screenshots/anilight/03-watch.jpg", title: "Streaming View" },
  ],
  anikura: [
    { src: "/screenshots/anikura/01-home.jpg", title: "Home & Feed" },
    { src: "/screenshots/anikura/02-anime.jpg", title: "Episode Stream" },
    { src: "/screenshots/anikura/03-watch.jpg", title: "User Portal" },
  ],
  nekomiru: [
    { src: "/screenshots/nekomiru/01-home.jpg", title: "Home & Learning Feed" },
    { src: "/screenshots/nekomiru/02-anime.jpg", title: "Anime & JLPT Vocabulary" },
    { src: "/screenshots/nekomiru/03-watch.jpg", title: "Dual Subtitle Player" },
  ],
  yumezone: [
    { src: "/screenshots/yumezone/01-home.jpg", title: "Home & Showcase" },
    { src: "/screenshots/yumezone/02-anime.jpg", title: "Watchlist & Browse" },
    { src: "/screenshots/yumezone/03-watch.jpg", title: "Library" },
  ],
  nekowatch: [
    { src: "/screenshots/nekowatch/01-home.jpg", title: "Home & Catalog" },
    { src: "/screenshots/nekowatch/02-anime.jpg", title: "Player & Seasons" },
    { src: "/screenshots/nekowatch/03-watch.jpg", title: "Trending Shows" },
  ],
  anigato: [
    { src: "/screenshots/anigato/01-home.jpg", title: "Home & Trending" },
    { src: "/screenshots/anigato/02-anime.jpg", title: "Catalog & Schedule" },
    { src: "/screenshots/anigato/03-watch.jpg", title: "Video Player" },
  ],
};

export function SiteGallery({ slug, name }: { slug: string; name: string }) {
  const [activeIdx, setActiveIdx] = useState<number | null>(null);
  const items = SITE_GALLERY[slug] || [];

  const handleClose = useCallback(() => setActiveIdx(null), []);

  const handlePrev = useCallback(() => {
    setActiveIdx((prev) => (prev !== null ? (prev > 0 ? prev - 1 : items.length - 1) : null));
  }, [items.length]);

  const handleNext = useCallback(() => {
    setActiveIdx((prev) => (prev !== null ? (prev < items.length - 1 ? prev + 1 : 0) : null));
  }, [items.length]);

  useEffect(() => {
    if (activeIdx === null) return;

    const onKeyDown = (e: KeyboardEvent) => {
      if (e.key === "Escape") handleClose();
      if (e.key === "ArrowLeft") handlePrev();
      if (e.key === "ArrowRight") handleNext();
    };

    const prevOverflow = document.body.style.overflow;
    document.body.style.overflow = "hidden";
    window.addEventListener("keydown", onKeyDown);

    return () => {
      document.body.style.overflow = prevOverflow;
      window.removeEventListener("keydown", onKeyDown);
    };
  }, [activeIdx, handleClose, handlePrev, handleNext]);

  if (!items.length) return null;

  return (
    <section className="site-gallery-section" aria-label={`${name} screenshots gallery`}>
      <div className="site-gallery-header font-mono text-[10px] tracking-[0.2em] uppercase">
        <p className="m-0 text-muted">┌─ SCREENSHOTS</p>
        <span className="text-white/30">[{String(items.length).padStart(2, "0")} CAPTURES]</span>
      </div>

      <div className="site-gallery-grid">
        {items.map((item, idx) => (
          <button
            key={item.src}
            type="button"
            className="site-gallery-card group"
            onClick={() => setActiveIdx(idx)}
          >
            <div className="site-gallery-card-thumb">
              <img
                src={item.src}
                alt={`${name} - ${item.title}`}
                loading="lazy"
                className="site-gallery-img"
              />
              <div className="site-gallery-card-hover-scrim" />
              <div className="site-gallery-card-icon" aria-hidden="true">
                [ZOOM]
              </div>
            </div>
            <div className="site-gallery-card-caption">
              <span className="site-gallery-card-title">
                <span className="mr-1.5 text-white/35">{String(idx + 1).padStart(2, "0")}</span>
                {item.title}
              </span>
              <span className="site-gallery-card-action">[VIEW]</span>
            </div>
          </button>
        ))}
      </div>

      {activeIdx !== null && items[activeIdx] ? (
        <div
          className="site-gallery-modal"
          role="dialog"
          aria-modal="true"
          aria-label={items[activeIdx].title}
          onClick={handleClose}
        >
          <div className="site-gallery-modal-content" onClick={(e) => e.stopPropagation()}>
            <div className="site-gallery-modal-bar">
              <div className="flex items-center gap-2 font-mono">
                <span className="site-gallery-modal-title">
                  {String(activeIdx + 1).padStart(2, "0")} // {items[activeIdx].title}
                </span>
                <span className="site-gallery-modal-site">· {name}</span>
              </div>
              <div className="flex items-center gap-3 font-mono">
                <span className="site-gallery-modal-counter">
                  [{activeIdx + 1}/{items.length}]
                </span>
                <button
                  type="button"
                  onClick={handleClose}
                  className="site-gallery-modal-close"
                  aria-label="Close preview"
                >
                  [ESC]
                </button>
              </div>
            </div>

            <div className="site-gallery-modal-viewport">
              <img
                src={items[activeIdx].src}
                alt={`${name} - ${items[activeIdx].title}`}
                className="site-gallery-modal-img"
              />

              {items.length > 1 ? (
                <>
                  <button
                    type="button"
                    onClick={(e) => {
                      e.stopPropagation();
                      handlePrev();
                    }}
                    className="site-gallery-modal-arrow site-gallery-modal-arrow-left"
                    aria-label="Previous screenshot"
                  >
                    [&lt;]
                  </button>
                  <button
                    type="button"
                    onClick={(e) => {
                      e.stopPropagation();
                      handleNext();
                    }}
                    className="site-gallery-modal-arrow site-gallery-modal-arrow-right"
                    aria-label="Next screenshot"
                  >
                    [&gt;]
                  </button>
                </>
              ) : null}
            </div>
          </div>
        </div>
      ) : null}
    </section>
  );
}
