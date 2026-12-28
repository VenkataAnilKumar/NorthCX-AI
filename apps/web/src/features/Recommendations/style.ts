import { createStaticStyles } from '@lobehub/ui';

export const styles = createStaticStyles(({ css, cssVar }) => ({
  card: css`
    &:hover {
      border-color: ${cssVar.colorBorder} !important;
    }
  `,
  compactRow: css`
    justify-content: flex-start;

    width: calc(100% + 16px);
    height: auto;
    margin-inline: -8px;
    padding-block: 6px;
    padding-inline: 8px;
    border: 0;
    border-radius: ${cssVar.borderRadius};

    text-align: start;

    html[data-density='compact'] & {
      padding-block: 4px;
    }

    transition: background ${cssVar.motionDurationFast};

    /* the selector mirrors base-ui's variantText hover rule so the row tint
       can outrank its brighter fill */
    &:hover:not(:disabled, [aria-disabled='true']) {
      background: ${cssVar.colorFillQuaternary};
    }
  `,
  compactTitle: css`
    min-width: 0;
  `,
  subtitle: css`
    color: ${cssVar.colorTextDescription};
  `,
}));
