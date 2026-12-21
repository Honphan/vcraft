import { zodResolver } from '@hookform/resolvers/zod'
import { useForm } from 'react-hook-form'
import { toast } from 'sonner'
import { FormField } from '@/components/common/FormField'
import { Button } from '@/components/ui/button'
import { Input } from '@/components/ui/input'
import { getErrorMessage } from '@/lib/api-client'
import type { Artwork } from '@/types/api'
import { useAdjustArtworkInventory, useUpdateArtworkSales } from '../hooks'
import {
  artworkSalesSchema,
  inventorySchema,
  type ArtworkSalesFormValues,
  type ArtworkSalesInput,
  type InventoryFormValues,
  type InventoryInput,
} from '../schemas'

export function ArtworkSalesPanel({ artwork }: { artwork: Artwork }) {
  const updateSales = useUpdateArtworkSales(artwork.id)
  const adjustInventory = useAdjustArtworkInventory(artwork.id)
  const salesForm = useForm<ArtworkSalesFormValues, unknown, ArtworkSalesInput>({
    resolver: zodResolver(artworkSalesSchema),
    defaultValues: {
      displayPrice: artwork.displayPrice ?? '',
      saleEnabled: artwork.saleEnabled,
    },
  })
  const inventoryForm = useForm<InventoryFormValues, unknown, InventoryInput>({
    resolver: zodResolver(inventorySchema),
    defaultValues: { delta: '' },
  })

  const saveSales = salesForm.handleSubmit(async (values) => {
    try {
      await updateSales.mutateAsync(values)
      toast.success('Đã lưu giá và trạng thái bán')
    } catch (err) {
      toast.error(getErrorMessage(err))
    }
  })
  const saveInventory = inventoryForm.handleSubmit(async (values) => {
    try {
      await adjustInventory.mutateAsync(values)
      inventoryForm.reset({ delta: '' })
      toast.success('Đã điều chỉnh tồn kho')
    } catch (err) {
      toast.error(getErrorMessage(err))
    }
  })

  return (
    <div className="grid gap-6 border-t border-border/70 bg-muted/30 p-4 md:grid-cols-2">
      <form onSubmit={saveSales} className="grid content-start gap-3" noValidate>
        <h3 className="text-sm font-semibold">Giá và trạng thái bán</h3>
        <FormField
          id={`price-${artwork.id}`}
          label="Giá trưng bày / bán trực tiếp (VND)"
          error={salesForm.formState.errors.displayPrice?.message}
          hint="Để trống nếu chưa có giá và đã tắt bán trực tiếp."
        >
          <Input
            id={`price-${artwork.id}`}
            type="number"
            inputMode="decimal"
            min={0}
            step="0.01"
            {...salesForm.register('displayPrice')}
          />
        </FormField>
        <label className="flex items-center gap-2 text-sm">
          <input
            type="checkbox"
            {...salesForm.register('saleEnabled')}
            className="accent-primary"
          />
          Bật bán trực tiếp
        </label>
        <p className="text-xs text-muted-foreground">
          Tranh chỉ có thể mua khi đã trưng bày, còn hàng và xưởng đã được duyệt.
        </p>
        <Button
          type="submit"
          size="sm"
          disabled={updateSales.isPending}
          className="justify-self-start"
        >
          Lưu giá và trạng thái bán
        </Button>
      </form>

      <form onSubmit={saveInventory} className="grid content-start gap-3" noValidate>
        <h3 className="text-sm font-semibold">Điều chỉnh tồn kho</h3>
        <p className="text-sm">
          Tồn kho hiện tại: <strong>{artwork.stockQuantity} tranh</strong>
        </p>
        <FormField
          id={`inventory-${artwork.id}`}
          label="Số lượng tăng / giảm"
          error={inventoryForm.formState.errors.delta?.message}
          hint="Ví dụ: 10 để nhập thêm 10 tranh, -3 để giảm 3 tranh."
        >
          <Input
            id={`inventory-${artwork.id}`}
            type="number"
            step={1}
            {...inventoryForm.register('delta')}
          />
        </FormField>
        <Button
          type="submit"
          size="sm"
          variant="outline"
          disabled={adjustInventory.isPending}
          className="justify-self-start"
        >
          Áp dụng điều chỉnh kho
        </Button>
      </form>
    </div>
  )
}
