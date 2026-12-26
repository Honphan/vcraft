import L from 'leaflet'
import { Link } from 'react-router-dom'
import { MapContainer, Marker, Popup, TileLayer } from 'react-leaflet'
import { imageVariant } from '@/lib/format'
import type { WorkshopPin } from '@/types/api'
import { DONG_HO_CENTER } from '../constants'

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
    <div role="region" aria-label="Bản đồ vị trí các xưởng tranh Đông Hồ">
      <MapContainer
        center={DONG_HO_CENTER}
        zoom={15}
        scrollWheelZoom
        className="h-[52vh] min-h-[340px] w-full rounded-xl border border-frame-border shadow-sm sm:h-[60vh] lg:h-[65vh] lg:min-h-[460px]"
      >
        <TileLayer
          attribution='&copy; <a href="https://www.openstreetmap.org/copyright">OpenStreetMap</a>'
          url="https://{s}.tile.openstreetmap.org/{z}/{x}/{y}.png"
        />
        {pins.map((p) => (
          <Marker key={p.id} position={[Number(p.latitude), Number(p.longitude)]} icon={pinIcon(p.visitingEnabled)}>
            <Popup>
              <div className="w-52 space-y-1.5">
                {p.images[0] && (
                  <img src={imageVariant(p.images[0].url, 'thumb')} alt={p.name} className="h-24 w-full rounded object-cover" />
                )}
                <p className="font-semibold text-foreground">{p.name}</p>
                <p className="text-xs text-muted-foreground">
                  {p.visitingEnabled ? `Đón khách: ${p.visitingHours || 'xem hồ sơ xưởng'}` : 'Tạm không đón khách'}
                </p>
                <Link to={`/workshops/${p.slug}`} className="inline-block text-xs font-medium text-primary hover:underline">
                  Xem hồ sơ xưởng →
                </Link>
              </div>
            </Popup>
          </Marker>
        ))}
      </MapContainer>
    </div>
  )
}
