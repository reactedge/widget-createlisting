import type { ComponentProps, ReactNode } from 'react';
import type { WidgetViewConfig } from '../bootstrap/config/Config.ts';
import { ListingCapabilities } from './ListingCapabilities.tsx';
import { ProductCapabilities } from './product/ProductCapabilities.tsx';

type Props = {
    config: WidgetViewConfig;
    listing?: ComponentProps<typeof ListingCapabilities>;
    product?: ComponentProps<typeof ProductCapabilities>;
    children?: ReactNode;
};

const disabledControls = { mode: null, disabled: true, onChoose: () => undefined };

export function ListingWorkspace({ config, listing = disabledControls, product = disabledControls, children }: Props) {
    return (
        <section className="word-editor listing-workspace" aria-labelledby="createlisting-title">
            <header className="word-editor__header">
                <h2 id="createlisting-title" data-createlisting-title className="word-editor__title" style={{ color: config.settings.colour }}>
                    {config.data.title}
                </h2>
                <p className="word-editor__subtitle">Listing capabilities</p>
            </header>
            <section className="word-editor__workspace" aria-label="Listing workspace">
                <ListingCapabilities {...listing}>
                    <ProductCapabilities {...product} />
                </ListingCapabilities>
                {children && (
                    <section className="word-editor__document-area" aria-label="Listing editor">
                        <article className="word-editor__document listing-workspace__content">
                            {children}
                        </article>
                    </section>
                )}
            </section>
        </section>
    );
}
