import type { DetailedHTMLProps, HTMLAttributes } from 'react';

type ModelViewerProps = DetailedHTMLProps<
  HTMLAttributes<HTMLElement> & {
    src?: string;
    alt?: string;
    'camera-controls'?: boolean;
    'auto-rotate'?: boolean;
    'shadow-intensity'?: string;
    'environment-image'?: string;
    exposure?: string;
    'camera-orbit'?: string;
    'min-camera-orbit'?: string;
    'max-camera-orbit'?: string;
    'field-of-view'?: string;
    'disable-zoom'?: boolean;
    'disable-pan'?: boolean;
    'disable-tap'?: boolean;
    'interaction-prompt'?: 'auto' | 'none';
    orientation?: string;
    ar?: boolean;
    poster?: string;
    loading?: 'auto' | 'lazy' | 'eager';
  },
  HTMLElement
>;

declare module 'react' {
  namespace JSX {
    interface IntrinsicElements {
      'model-viewer': ModelViewerProps;
    }
  }
}

declare global {
  namespace JSX {
    interface IntrinsicElements {
      'model-viewer': ModelViewerProps;
    }
  }
}

export {};
