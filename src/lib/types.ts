export type StoreOffer = {
  store: string;
  price: number;
  originalPrice: number | null;
  quantity: string | null;
  eta: string | null;
  isQuickDelivery: boolean;
};

export type ProductMatch = {
  brand: string;
  title: string;
  image: string | null;
  offers: StoreOffer[];
  cheapestOffer: StoreOffer | null;
};

export type CheapestOverall = {
  productTitle: string;
  store: string;
  price: number;
};

export type SearchResponse = {
  query: string;
  location: string;
  source: string;
  searchedAt: string;
  productCount: number;
  products: ProductMatch[];
  cheapestOverall: CheapestOverall | null;
  notes: string[];
};