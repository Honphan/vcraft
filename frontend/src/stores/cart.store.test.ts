import { migratePersistedCart, useCartStore } from './cart.store'

describe('cart.store', () => {
  beforeEach(() => {
    useCartStore.getState().clear()
    useCartStore.getState().closeCart()
    localStorage.clear()
  })

  it('chỉ lưu artworkId và quantity, cộng dồn và giới hạn 1..99', () => {
    const store = useCartStore.getState()
    store.addItem('art-01', 2)
    store.addItem('art-01', 3)
    store.addItem('art-02', 120)

    const { items } = useCartStore.getState()
    expect(items).toEqual([
      { artworkId: 'art-01', quantity: 5 },
      { artworkId: 'art-02', quantity: 99 },
    ])

    const persistedRaw = localStorage.getItem('vcraft-cart')
    expect(persistedRaw).toBeTruthy()
    const parsed = JSON.parse(persistedRaw!)
    expect(parsed.state).toEqual({
      items: [
        { artworkId: 'art-01', quantity: 5 },
        { artworkId: 'art-02', quantity: 99 },
      ],
    })
  })

  it('cập nhật số lượng, xóa khi <= 0 và xóa hàng loạt', () => {
    const store = useCartStore.getState()
    store.addItem('a1', 3)
    store.addItem('a2', 2)
    store.addItem('a3', 4)

    store.updateQuantity('a1', 10)
    expect(useCartStore.getState().items.find((i) => i.artworkId === 'a1')?.quantity).toBe(10)

    store.updateQuantity('a2', 0)
    expect(useCartStore.getState().items.some((i) => i.artworkId === 'a2')).toBe(false)

    store.removeItems(['a1', 'a3'])
    expect(useCartStore.getState().items).toEqual([])
  })

  it('migrate dữ liệu localStorage cũ ({ artwork: { id } }) sang định dạng mới', () => {
    const migrated = migratePersistedCart({
      items: [
        { artwork: { id: 'legacy-1', title: 'Old Title', displayPrice: '100000' }, quantity: 2 },
        { artwork: { id: 'legacy-1' }, quantity: 4 },
        { artworkId: 'modern-2', quantity: 3 },
        { quantity: 1 },
      ],
    })

    expect(migrated.items).toEqual([
      { artworkId: 'legacy-1', quantity: 6 },
      { artworkId: 'modern-2', quantity: 3 },
    ])
  })
})
