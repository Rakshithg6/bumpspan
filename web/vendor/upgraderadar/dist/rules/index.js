import { findDomNode, legacyHydrate, legacyRender, unmountComponentAtNode, } from "./react/legacy-render.js";
import { fcImplicitChildren, functionDefaultProps, legacyReactTypes, } from "./react/types-changes.js";
import { automaticBatching, effectMissingCleanup, onScrollBubbling, } from "./react/behavior.js";
import { renderToNodeStream, renderToStaticNodeStream } from "./react/server.js";
import { actFromTestUtils } from "./react/testing.js";
import { projectRules } from "./compat.js";
export const fileRules = [
    legacyRender,
    legacyHydrate,
    unmountComponentAtNode,
    findDomNode,
    renderToNodeStream,
    renderToStaticNodeStream,
    actFromTestUtils,
    legacyReactTypes,
    fcImplicitChildren,
    functionDefaultProps,
    onScrollBubbling,
    effectMissingCleanup,
    automaticBatching,
];
export { projectRules };
export const ruleCount = fileRules.length + projectRules.length;
//# sourceMappingURL=index.js.map