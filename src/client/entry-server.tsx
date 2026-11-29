import { renderToString } from 'react-dom/server';
import { StaticRouter } from 'react-router';
import { Root } from './routes';

/** Renders a public route to HTML at build time. */
export function render(url: string): string {
  return renderToString(
    <StaticRouter location={url}>
      <Root />
    </StaticRouter>,
  );
}

export { META } from './meta';
export { SITE } from './site';
