import type { ReactElement } from "react";

export interface PreviewProps {
    contract: unknown;
    runtime?: unknown;
    bootstrap?: Record<string, never>;
}

export declare function WidgetComponent(props: PreviewProps): ReactElement;
