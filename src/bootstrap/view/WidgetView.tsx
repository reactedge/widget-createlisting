import {readPreviewConfig} from "../config/Config.ts";
import {ListingWorkspace} from "../../components/ListingWorkspace.tsx";

export function WidgetView({contract}: {contract: unknown}) {
    return <ListingWorkspace config={readPreviewConfig(contract)} />;
}
