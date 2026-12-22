import { renderToString } from "react-dom/server";
import type { ReactEdgeRuntimeConfig } from "../config/Config.ts";
import { WidgetComponent } from "./WidgetComponent.tsx";

export type BootstrapData = Record<string, never>;

type RenderHtml = (config: unknown, runtime?: ReactEdgeRuntimeConfig, bootstrap?: BootstrapData) => string;

export const renderHtml: RenderHtml = config =>
    renderToString(<WidgetComponent contract={config} />);

export { buildBootstrap, loadRuntime } from "./bootstrap.ts";
