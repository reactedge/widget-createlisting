import type { WidgetConfig } from '../bootstrap/config/Config';
import { useListingController } from '../controller/useListingController.ts';
import { useProductController } from '../controller/useProductController.ts';
import { ListingWorkspace } from './ListingWorkspace.tsx';
import { ListingEditor } from './ListingEditor.tsx';
import { ListingFeedback } from './ListingFeedback.tsx';
import { SavedListings } from './SavedListings.tsx';
import { ProductWorkspace } from './product/ProductWorkspace.tsx';

type Props = { config: WidgetConfig };

export const WidgetCreatelisting = ({ config }: Props) => {
    const listingController = useListingController(config.runtime.sellerId);
    const productController = useProductController();

    const chooseListing = (action: Parameters<typeof listingController.begin>[0]) => {
        productController.cancel();
        listingController.begin(action);
    };

    const chooseProduct = (mode: Parameters<typeof productController.begin>[0]) => {
        listingController.cancel();
        productController.begin(mode);
    };

    const productActive = productController.mode !== null;
    const selectedProductCount = listingController.selected
        ? productController.products.filter(product => product.listingId === listingController.selected?.id).length
        : 0;

    return (
        <ListingWorkspace
            config={config}
            listing={{ mode: listingController.mode, disabled: listingController.disabled, onChoose: chooseListing }}
            product={{
                mode: productController.mode,
                disabled: listingController.disabled || productController.disabled,
                onChoose: chooseProduct,
            }}
        >
            {productActive ? (
                <ProductWorkspace listings={listingController.listings} controller={productController} />
            ) : (
                <>
                    <ListingEditor controller={listingController} selectedProductCount={selectedProductCount} />
                    <ListingFeedback loading={listingController.loading} mode={listingController.mode}
                        message={listingController.message} error={listingController.error} />
                </>
            )}
            <SavedListings listings={listingController.listings} products={productController.products} />
        </ListingWorkspace>
    );
};
