import * as SeparatorPrimitive from '@radix-ui/react-separator'
import { cn } from '../../lib/utils'

export default function Separator({ className, orientation = 'horizontal', ...props }) {
  return (
    <SeparatorPrimitive.Root
      className={cn(
        'shrink-0 bg-line dark:bg-line-dark',
        orientation === 'horizontal' ? 'h-px w-full' : 'h-full w-px',
        className
      )}
      orientation={orientation}
      {...props}
    />
  )
}