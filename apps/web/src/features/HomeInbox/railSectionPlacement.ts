interface RailSectionPlacementInput {
  /** The rail is folded away, so the main column carries the sections it owns. */
  inlineRail?: boolean;
  variant: 'default' | 'main' | 'rail';
}

/**
 * Whether this column carries the section the rail owns — news.
 *
 * It lives in the rail while it is open; the main column takes it only once
 * it folds away, which is the difference between "collapsed" and "gone": a
 * folded rail must not take daily reports off the page.
 */
export const ownsRailSections = ({ inlineRail, variant }: RailSectionPlacementInput): boolean =>
  variant !== 'main' || Boolean(inlineRail);
