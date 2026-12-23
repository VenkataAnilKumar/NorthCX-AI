import { Alert, Empty } from '@lobehub/ui';
import { Section } from '@lobehub/ui/dashboard';
import { Globe, Quote } from 'lucide-react';

import type { CanvasView, CanvasViewContext } from '../element';
import { canvasIcon } from './icon';
import { asArray, FlowSlot, Slot } from './shared';

const actionOf = (context: CanvasViewContext) =>
  context.props['action-label']
    ? { label: context.props['action-label'], onClick: () => context.change('action') }
    : undefined;

const SAFE_URL = /^(https?:|mailto:)/i;

const safeHref = (value: unknown) =>
  typeof value === 'string' && SAFE_URL.test(value.trim()) ? value.trim() : undefined;

const hostOf = (url: string) => {
  try {
    return new URL(url).hostname.replace(/^www\./, '');
  } catch {
    return '';
  }
};

export const contentViews: Record<string, CanvasView> = {
  'northcx-callout': (context) => {
    const Icon = canvasIcon(context.props.icon);
    return (
      <Alert
        action={actionOf(context)}
        description={<Slot slot={context.slot} />}
        icon={Icon}
        title={context.props.title}
        type={context.props.type ?? 'info'}
        variant={context.props.type ? undefined : 'callout'}
      />
    );
  },
  'northcx-empty': (context) => (
    <Empty
      action={actionOf(context)}
      description={context.props.description}
      icon={canvasIcon(context.props.icon)}
      title={context.props.title}
    />
  ),
  'northcx-kbd': ({ props }) => (
    <span data-northcx-canvas-kbd="">
      <span data-northcx-canvas-kbd-keys="">
        {asArray(props.keys).map((key, index) => (
          <kbd key={index}>{String(key)}</kbd>
        ))}
      </span>
      {props.label && <span data-northcx-canvas-muted="">{props.label}</span>}
    </span>
  ),
  'northcx-link-card': ({ props }) => {
    const href = safeHref(props.href);
    if (!href) return null;
    return (
      <a data-northcx-canvas-link-card="" href={href} rel={'noopener noreferrer'} target={'_blank'}>
        <span data-northcx-canvas-link-card-text="">
          <span data-northcx-canvas-link-card-domain="">
            <Globe aria-hidden size="1em" />
            {props.domain ?? hostOf(href)}
          </span>
          <span data-northcx-canvas-link-card-title="">{props.title}</span>
          {props.description && (
            <span data-northcx-canvas-link-card-description="">{props.description}</span>
          )}
        </span>
        {props['image-src'] && <img alt="" src={props['image-src']} />}
      </a>
    );
  },
  'northcx-quote': ({ props, text }) => (
    <figure data-northcx-canvas-quote="">
      <Quote aria-hidden data-northcx-canvas-quote-mark="" />
      <blockquote>{text.trim()}</blockquote>
      {props.author && (
        <figcaption data-northcx-canvas-muted="">
          <span data-northcx-canvas-quote-author="">{props.author}</span>
          {props.role && <span>, {props.role}</span>}
        </figcaption>
      )}
    </figure>
  ),
  'northcx-section': (context) => {
    const Icon = canvasIcon(context.props.icon);
    return (
      <Section
        desc={context.props.description}
        eyebrow={context.props.eyebrow}
        icon={Icon ? <Icon size="1em" /> : undefined}
        title={context.props.title}
      >
        <FlowSlot slot={context.slot} />
      </Section>
    );
  },
};
