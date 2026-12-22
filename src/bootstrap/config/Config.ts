import {parseConfig, type SchemaWidgetConfig} from "./ConfigSchema.ts";
import type {WidgetActivity} from "@reactedge/framework/activity";
import {parseRuntimeConfig, type SchemaRuntimeConfig} from "./ConfigSchemaRuntime.ts";

export type RuntimeConfig = Readonly<SchemaRuntimeConfig["context"]>;
export type ReactEdgeRuntimeIntegrations = Record<string, never>;
export type ResolvedConfigIntegrations = ReactEdgeRuntimeIntegrations;
export type ReactEdgeRuntimeConfig = Readonly<SchemaRuntimeConfig>;

export type PreviewWidgetConfig = Readonly<SchemaWidgetConfig & {runtime?: never; integrations?: never}>;
export type ResolvedWidgetConfig = Readonly<SchemaWidgetConfig & {
    runtime: RuntimeConfig;
    integrations: ResolvedConfigIntegrations;
}>;
export type WidgetViewConfig = PreviewWidgetConfig | ResolvedWidgetConfig;
export type WidgetConfig = ResolvedWidgetConfig;

export const WIDGET_ID = 'createlisting';

export function readPreviewConfig(contract: unknown): PreviewWidgetConfig {
    return Object.freeze(parseConfig(contract));
}

export function readWidgetConfig(
    contract: unknown,
    runtime: unknown,
    activity?: WidgetActivity
): WidgetConfig {
    try {
        const widget = parseConfig(contract);
        const resolved = resolveConfig(widget, parseRuntimeConfig(runtime));
        activity?.log('bootstrap', 'Config resolved', widget);
        return resolved;
    } catch (error) {
        activity?.log('bootstrap', 'Invalid widget contract or runtime', undefined, 'error');
        throw error;
    }
}

export function resolveConfig(
    widget: SchemaWidgetConfig,
    runtime: SchemaRuntimeConfig
): WidgetConfig {
    return Object.freeze({
        ...widget,
        runtime: runtime.context,
        integrations: runtime.integrations,
    });
}
