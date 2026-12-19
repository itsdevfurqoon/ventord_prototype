import { useOutletContext } from 'react-router-dom'
import type { Product } from '../../lib/api'

export type ProductRoutesContext = {
  products: Product[]
  saveProduct: (product: Product) => void
  removeProduct: (id: string) => void
  duplicateProduct: (product: Product) => Promise<Product>
  toggleActive: (product: Product, active: boolean) => Promise<Product>
}

export function useProductRoutes() {
  return useOutletContext<ProductRoutesContext>()
}
