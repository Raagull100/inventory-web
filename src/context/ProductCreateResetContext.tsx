'use client';

import { createContext, useCallback, useContext, useMemo, useState } from 'react';

interface ProductCreateResetValue {
  readonly entryId: number;
  readonly startNewProductEntry: () => void;
}

interface ProductCreateResetProviderProps {
  readonly children: React.ReactNode;
}

const ProductCreateResetContext = createContext<ProductCreateResetValue | undefined>(undefined);

export function ProductCreateResetProvider({ children }: Readonly<ProductCreateResetProviderProps>) {
  const [entryId, setEntryId] = useState(0);
  const startNewProductEntry = useCallback(() => setEntryId((current) => current + 1), []);
  const value = useMemo(
    () => ({ entryId, startNewProductEntry }),
    [entryId, startNewProductEntry]
  );

  return (
    <ProductCreateResetContext.Provider value={value}>
      {children}
    </ProductCreateResetContext.Provider>
  );
}

export function useProductCreateReset(): ProductCreateResetValue {
  const context = useContext(ProductCreateResetContext);
  if (!context) {
    throw new Error('useProductCreateReset must be used within ProductCreateResetProvider');
  }
  return context;
}
