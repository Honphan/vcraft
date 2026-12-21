import L from 'leaflet'
import { LocateFixed, MapPin } from 'lucide-react'
import { MapContainer, Marker, TileLayer, useMapEvents } from 'react-leaflet'
import { Button } from '@/components/ui/button'
import { DONG_HO_CENTER } from '../constants'

interface LocationPickerMapProps {
  latitude?: number | null
  longitude?: number | null
  onSelect: (lat: number, lng: number) => void
}

const pickerPin = L.divIcon({
  className: '',
  html: '<span style="display:block;width:24px;height:24px;border-radius:50% 50% 50% 0;transform:rotate(-45deg);border:2px solid var(--background);box-shadow:0 2px 6px rgba(0,0,0,.45);background:var(--son)"></span>',
  iconSize: [24, 24],
  iconAnchor: [12, 24],
})

function MapClickHandler({ onSelect }: { onSelect: (lat: number, lng: number) => void }) {
  useMapEvents({
    click(event) {
      onSelect(Number(event.latlng.lat.toFixed(6)), Number(event.latlng.lng.toFixed(6)))
    },
  })
  return null
}

/** Bản đồ Leaflet cho phép nghệ nhân bấm chọn trực tiếp tọa độ xưởng. */
export function LocationPickerMap({ latitude, longitude, onSelect }: LocationPickerMapProps) {
  const hasCoords =
    typeof latitude === 'number' &&
    Number.isFinite(latitude) &&
    typeof longitude === 'number' &&
    Number.isFinite(longitude)

  const center: [number, number] = hasCoords ? [latitude, longitude] : DONG_HO_CENTER

  return (
    <div className="space-y-2 rounded-lg border border-border bg-card p-3">
      <div className="flex flex-wrap items-center justify-between gap-2 text-xs text-muted-foreground">
        <span className="flex items-center gap-1.5">
          <MapPin className="size-3.5 text-primary" aria-hidden="true" />
          Bấm vào một điểm trên bản đồ để ghim vị trí xưởng
        </span>
        <Button
          type="button"
          variant="outline"
          size="sm"
          className="h-7 text-xs"
          onClick={() => onSelect(DONG_HO_CENTER[0], DONG_HO_CENTER[1])}
        >
          <LocateFixed className="size-3.5" aria-hidden="true" />
          Lấy tọa độ trung tâm làng Đông Hồ
        </Button>
      </div>

      <MapContainer
        center={center}
        zoom={15}
        scrollWheelZoom={false}
        className="h-64 w-full rounded-md border border-border"
      >
        <TileLayer
          attribution='&copy; <a href="https://www.openstreetmap.org/copyright">OpenStreetMap</a>'
          url="https://{s}.tile.openstreetmap.org/{z}/{x}/{y}.png"
        />
        <MapClickHandler onSelect={onSelect} />
        {hasCoords && <Marker position={[latitude, longitude]} icon={pickerPin} />}
      </MapContainer>
    </div>
  )
}
