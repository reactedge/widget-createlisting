import { renderToString } from "react-dom/server";
import type { ReactEdgeRuntimeConfig } from "../config/Config.ts";
import { WidgetComponent } from "./WidgetComponent.tsx";

export type BootstrapData = Record<string, never>;

export const renderHtml = (config: unknown, runtime: ReactEdgeRuntimeConfig, bootstrap: BootstrapData): string =>
    renderToString(<WidgetComponent contract={config} runtime={runtime} bootstrap={bootstrap} />);

export { buildBootstrap, loadRuntime } from "./bootstrap.ts";
