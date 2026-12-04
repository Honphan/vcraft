import L from 'leaflet'
import { Link } from 'react-router-dom'
import { MapContainer, Marker, Popup, TileLayer } from 'react-leaflet'
import { imageVariant } from '@/lib/format'
import type { WorkshopPin } from '@/types/api'

/** Làng Đông Hồ, Song Hồ, Thuận Thành, Bắc Ninh */
export const DONG_HO_CENTER: [number, number] = [21.0552, 106.0862]

/** Ghim tự vẽ bằng CSS: khỏi lo lỗi đường dẫn ảnh marker mặc định của Leaflet khi build bằng Vite. */
function pinIcon(open: boolean) {
  return L.divIcon({
    className: '',
    html: `<span style="display:block;width:22px;height:22px;border-radius:50% 50% 50% 0;transform:rotate(-45deg);border:2px solid var(--background);box-shadow:0 1px 4px rgba(0,0,0,.4);background:${open ? 'var(--son)' : 'var(--cham)'}"></span>`,
    iconSize: [22, 22],
    iconAnchor: [11, 22],
    popupAnchor: [0, -22],
  })
}

export function WorkshopMap({ pins }: { pins: WorkshopPin[] }) {
  return (
    <MapContainer center={DONG_HO_CENTER} zoom={16} scrollWheelZoom className="h-[70vh] w-full rounded-lg border">
      <TileLayer
        attribution='&copy; <a href="https://www.openstreetmap.org/copyright">OpenStreetMap</a>'
        url="https://{s}.tile.openstreetmap.org/{z}/{x}/{y}.png"
      />
      {pins.map((p) => (
        <Marker key={p.id} position={[Number(p.latitude), Number(p.longitude)]} icon={pinIcon(p.visitingEnabled)}>
          <Popup>
            <div className="w-48 space-y-1">
              {p.images[0] && (
                <img src={imageVariant(p.images[0].url, 'thumb')} alt="" className="h-24 w-full rounded object-cover" />
              )}
              <p className="font-semibold">{p.name}</p>
              <p className="text-xs">{p.visitingEnabled ? `Đón khách: ${p.visitingHours ?? 'liên hệ'}` : 'Tạm không đón khách'}</p>
              <Link to={`/workshops/${p.slug}`} className="text-xs text-primary">
                Xem xưởng →
              </Link>
            </div>
          </Popup>
        </Marker>
      ))}
    </MapContainer>
  )
}
