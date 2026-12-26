import { Toaster as Sonner, type ToasterProps } from "sonner"
import { CheckIcon, InfoIcon, Loader2Icon, TriangleAlertIcon, XIcon } from "lucide-react"

/** Màu sắc và khung của popup nằm ở phần "Popup thông báo" trong index.css. */
const Toaster = (props: ToasterProps) => (
  <Sonner
    // Giao diện chỉ có nền giấy điệp, không theo chế độ tối của máy
    theme="light"
    className="toaster group"
    icons={{
      success: <CheckIcon className="size-3.5" strokeWidth={2.25} />,
      info: <InfoIcon className="size-3.5" />,
      warning: <TriangleAlertIcon className="size-3.5" />,
      error: <TriangleAlertIcon className="size-3.5" />,
      loading: <Loader2Icon className="size-3.5 animate-spin" />,
      close: <XIcon className="size-3.5" strokeWidth={1.75} />,
    }}
    {...props}
  />
)

export { Toaster }
