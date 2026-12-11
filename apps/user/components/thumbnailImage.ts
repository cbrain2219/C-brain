// Card thumbnails are at most ~510 CSS px wide. Sources more than ~2x the
// rendered size get downscaled poorly by browsers (small text in print
// mockups turns jagged), and a zoom-in leaves the larger source in place
// after zooming back out. 828 is a configured device size and covers 2x
// for the common ~350-400px cards.
export const THUMBNAIL_MAX_SOURCE_WIDTH = 828;
