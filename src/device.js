import { Monitor, Smartphone, Tablet } from 'lucide-react'

export const DEVICES = [
  { id: 'desktop', label: 'Desktop', icon: Monitor, width: null },
  { id: 'ipad', label: 'iPad', icon: Tablet, width: 'max-w-[768px]' },
  { id: 'phone', label: 'Teléfono', icon: Smartphone, width: 'max-w-[390px]' },
]

export function initialDevice() {
  const stored = typeof window !== 'undefined' ? window.localStorage.getItem('cv-device') : null
  return stored === 'ipad' || stored === 'phone' ? stored : 'desktop'
}

export function activeDeviceFor(device) {
  return DEVICES.find((d) => d.id === device) || DEVICES[0]
}