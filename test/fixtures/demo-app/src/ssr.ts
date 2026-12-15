import { renderToNodeStream, renderToStaticNodeStream } from 'react-dom/server';

export const renderPage = (tree: React.ReactElement) => renderToNodeStream(tree);
export const renderStaticPage = (tree: React.ReactElement) => renderToStaticNodeStream(tree);
