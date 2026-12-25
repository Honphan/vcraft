import L from 'leaflet'
import { LocateFixed, MapPin } from 'lucide-react'
import { useEffect, useState } from 'react'
import { MapContainer, Marker, TileLayer, useMap, useMapEvents } from 'react-leaflet'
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

/** Đồng bộ tâm bản đồ khi tọa độ thay đổi sau khi khởi tạo (ví dụ khi hồ sơ xưởng vừa tải xong). */
function MapViewSync({
  latitude,
  longitude,
  recenterNonce,
}: {
  latitude: number | null
  longitude: number | null
  recenterNonce: number
}) {
  const map = useMap()

  useEffect(() => {
    if (latitude === null || longitude === null) return
    const current = map.getCenter()
    if (Math.abs(current.lat - latitude) < 1e-6 && Math.abs(current.lng - longitude) < 1e-6) {
      return
    }
    map.setView([latitude, longitude], map.getZoom(), { animate: true })
  }, [map, latitude, longitude, recenterNonce])

  return null
}

/** Bản đồ Leaflet cho phép nghệ nhân bấm chọn trực tiếp tọa độ xưởng. */
export function LocationPickerMap({ latitude, longitude, onSelect }: LocationPickerMapProps) {
  const [recenterNonce, setRecenterNonce] = useState(0)

  const hasCoords =
    typeof latitude === 'number' &&
    Number.isFinite(latitude) &&
    latitude >= -90 &&
    latitude <= 90 &&
    typeof longitude === 'number' &&
    Number.isFinite(longitude) &&
    longitude >= -180 &&
    longitude <= 180

  const validLat = hasCoords ? latitude : null
  const validLng = hasCoords ? longitude : null
  const initialCenter: [number, number] =
    validLat !== null && validLng !== null ? [validLat, validLng] : DONG_HO_CENTER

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
          onClick={() => {
            onSelect(DONG_HO_CENTER[0], DONG_HO_CENTER[1])
            setRecenterNonce((n) => n + 1)
          }}
        >
          <LocateFixed className="size-3.5" aria-hidden="true" />
          Lấy tọa độ trung tâm làng Đông Hồ
        </Button>
      </div>

      <MapContainer
        center={initialCenter}
        zoom={15}
        scrollWheelZoom={false}
        className="h-64 w-full rounded-md border border-border"
      >
        <TileLayer
          attribution='&copy; <a href="https://www.openstreetmap.org/copyright">OpenStreetMap</a>'
          url="https://{s}.tile.openstreetmap.org/{z}/{x}/{y}.png"
        />
        <MapClickHandler onSelect={onSelect} />
        <MapViewSync latitude={validLat} longitude={validLng} recenterNonce={recenterNonce} />
        {validLat !== null && validLng !== null && (
          <Marker position={[validLat, validLng]} icon={pickerPin} />
        )}
      </MapContainer>
    </div>
  )
}
